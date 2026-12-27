"""SolDes Parser Orchestrator (.docx / .pdf -> KMS 10 Sections + Classified Images).

Mengorkestrasi pipeline 3 tahap:
1. Ekstraksi deterministik $0 (`soldes_extractor_service`).
2. Pemetaan struktur & klasifikasi gambar via AI (`soldes_llm_service`).
3. Penyimpanan staging persisten di SQLite + disk (`soldes_job_store`).
"""

from __future__ import annotations

import io
import logging
from pathlib import Path
from typing import Any, Optional

from PIL import Image

from app.domain.exceptions import ContextWindowExceededError, DocumentTruncatedError
from app.services import soldes_job_store
from app.services.soldes_extractor_service import (
    MAX_SOLDES_BYTES,
    extract_docx_content,
    extract_docx_document,
    extract_pdf_content,
    extract_pdf_document,
)
from app.services.soldes_llm_service import (
    ParsedSoldesOutput,
    SOLDES_MAPPING_SYSTEM_PROMPT,
    SoldesLLMService,
)

logger = logging.getLogger(__name__)

__all__ = [
    "MAX_SOLDES_BYTES",
    "ParsedSoldesOutput",
    "SOLDES_MAPPING_SYSTEM_PROMPT",
    "SoldesLLMService",
    "extract_docx_content",
    "extract_pdf_content",
    "parse_soldes_bytes",
    "run_soldes_parse_job",
]


def _flatten_transparent_png(raw_bytes: bytes) -> bytes:
    """Flatten PNG dengan alpha/transparansi ke background putih solid (#FFFFFF)
    supaya diagram hitam-putih (seperti Activity Diagram) selalu terbaca jelas."""
    try:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            has_alpha = im.mode in ("RGBA", "LA") or (
                im.mode == "P" and "transparency" in im.info
            )
            if not has_alpha:
                return raw_bytes
            rgba = im.convert("RGBA")
            white_bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
            composited = Image.alpha_composite(white_bg, rgba).convert("RGB")
            buf = io.BytesIO()
            composited.save(buf, format="PNG")
            return buf.getvalue()
    except Exception:
        return raw_bytes


def parse_soldes_bytes(
    job_id: str,
    filename: str,
    file_bytes: bytes,
    llm_service: Optional[SoldesLLMService] = None,
) -> dict[str, Any]:
    """Pure pipeline: extract -> persist staging images -> LLM map -> merge classifications."""
    ext = Path(filename).suffix.lower()
    if ext == ".docx":
        extracted = extract_docx_document(file_bytes)
    elif ext == ".pdf":
        extracted = extract_pdf_document(file_bytes)
    else:
        raise ValueError("Format berkas tidak didukung. Harap unggah .docx atau .pdf.")

    stage_dir = soldes_job_store.staging_dir_for(job_id)
    stage_dir.mkdir(parents=True, exist_ok=True)
    image_paths: dict[str, str] = {}
    for im in extracted.images:
        img_path = stage_dir / im["filename"]
        img_path.write_bytes(_flatten_transparent_png(im["png_bytes"]))
        image_paths[im["image_id"]] = str(img_path)

    llm = llm_service or SoldesLLMService()
    mapped = llm.map_to_kms_sections(
        extracted_text=extracted.raw_text,
        images=extracted.images,
        raw_pdf_bytes=file_bytes if ext == ".pdf" else None,
        use_native_pdf=extracted.is_scanned_pdf,
    )

    class_by_id = {c["image_id"]: c for c in mapped.get("image_classifications", [])}
    preview_images: list[dict[str, Any]] = []
    for im in extracted.images:
        cls = class_by_id.get(im["image_id"], {})
        preview_images.append({
            "image_id": im["image_id"],
            "filename": im["filename"],
            "width": im["width"],
            "height": im["height"],
            "heading": im["heading"],
            "caption_before": im["caption_before"],
            "caption_after": im["caption_after"],
            "thumbnail_base64": im["thumbnail_base64"],
            "suggested_category": cls.get("category") or "SKIP",
            "suggested_title": cls.get("title") or im["caption_after"] or im["heading"] or im["filename"],
            "suggested_description": cls.get("description") or im["caption_after"] or "",
            "suggested_feature_name": cls.get("matched_feature_name") or None,
        })

    return {
        "is_scanned_pdf": extracted.is_scanned_pdf,
        "parsed_data": mapped,
        "extracted_images": preview_images,
        "image_paths": image_paths,
        "images_count": len(extracted.images),
        "table_count": extracted.table_count,
    }


def run_soldes_parse_job(
    job_id: str,
    filename: str,
    file_bytes: bytes,
    llm_service: Optional[SoldesLLMService] = None,
) -> None:
    """Background task wrapper updating persistent SQLite `soldes_job_store`."""
    soldes_job_store.mark_running(job_id)
    try:
        soldes_job_store.set_progress(
            job_id,
            "Mengekstrak teks, tabel, dan gambar dari berkas SolDes...",
        )
        ext = Path(filename).suffix.lower()
        if ext == ".docx":
            extracted = extract_docx_document(file_bytes)
        elif ext == ".pdf":
            extracted = extract_pdf_document(file_bytes)
        else:
            raise ValueError("Format berkas tidak didukung. Harap unggah .docx atau .pdf.")

        stage_dir = soldes_job_store.staging_dir_for(job_id)
        stage_dir.mkdir(parents=True, exist_ok=True)
        image_paths: dict[str, str] = {}
        for im in extracted.images:
            img_path = stage_dir / im["filename"]
            img_path.write_bytes(_flatten_transparent_png(im["png_bytes"]))
            image_paths[im["image_id"]] = str(img_path)

        if extracted.is_scanned_pdf:
            soldes_job_store.set_progress(
                job_id,
                "PDF hasil scan terdeteksi — membaca halaman PDF dengan Multimodal Vision AI...",
            )
        else:
            soldes_job_store.set_progress(
                job_id,
                f"Memetakan dokumen ({extracted.table_count} tabel, {len(extracted.images)} gambar) ke 10 Section KMS...",
            )

        llm = llm_service or SoldesLLMService()
        mapped = llm.map_to_kms_sections(
            extracted_text=extracted.raw_text,
            images=extracted.images,
            raw_pdf_bytes=file_bytes if ext == ".pdf" else None,
            use_native_pdf=extracted.is_scanned_pdf,
        )

        class_by_id = {c["image_id"]: c for c in mapped.get("image_classifications", [])}
        preview_images: list[dict[str, Any]] = []
        for im in extracted.images:
            cls = class_by_id.get(im["image_id"], {})
            preview_images.append({
                "image_id": im["image_id"],
                "filename": im["filename"],
                "width": im["width"],
                "height": im["height"],
                "heading": im["heading"],
                "caption_before": im["caption_before"],
                "caption_after": im["caption_after"],
                "thumbnail_base64": im["thumbnail_base64"],
                "suggested_category": cls.get("category") or "SKIP",
                "suggested_title": cls.get("title") or im["caption_after"] or im["heading"] or im["filename"],
                "suggested_description": cls.get("description") or im["caption_after"] or "",
                "suggested_feature_name": cls.get("matched_feature_name") or None,
            })

        soldes_job_store.mark_done(
            job_id,
            is_scanned_pdf=extracted.is_scanned_pdf,
            parsed_data=mapped,
            extracted_images=preview_images,
            image_paths=image_paths,
        )
    except ValueError as e:
        soldes_job_store.mark_failed(job_id, str(e), 422)
    except ContextWindowExceededError as e:
        soldes_job_store.mark_failed(job_id, str(e), 413)
    except DocumentTruncatedError as e:
        soldes_job_store.mark_failed(job_id, str(e), 500)
    except Exception as e:
        logger.exception("Gagal mem-parse berkas SolDes job %s", job_id)
        soldes_job_store.mark_failed(job_id, f"Gagal mengekstrak dokumen SolDes: {e}", 502)
