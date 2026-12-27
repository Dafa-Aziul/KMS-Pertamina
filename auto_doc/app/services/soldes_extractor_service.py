"""Deterministic SolDes Document Extractor ($0 / 0 LLM tokens).

Mengekstrak teks berstruktur, tabel Markdown, dan gambar tersemat (beserta
konteks heading bab & caption sebelum/sesudah gambar) dari berkas `.docx` dan
`.pdf` tanpa memanggil LLM.

Pola mengikuti `parser_service.py` dan `template_spec_service.py`:
- Mendeteksi heading baik dari Word `Heading N` style, penomoran bab, maupun
  paragraf bold singkat yang berdiri sendiri (penting untuk template buatan
  manusia yang tidak konsisten memakai style Heading).
- Menapis gambar sampah: ikon/tanda tangan kecil (< 120 px), garis/divider
  berasio ekstrem (> 12:1), gambar di header/footer, serta logo berulang (> 2x).
"""

from __future__ import annotations

import base64
import hashlib
import io
import logging
import re
from dataclasses import dataclass, field
from typing import Any, Optional

import docx
import pdfplumber
import pymupdf as fitz
from docx.oxml.table import CT_Tbl
from docx.oxml.text.paragraph import CT_P
from docx.table import Table
from docx.text.paragraph import Paragraph
from PIL import Image

logger = logging.getLogger(__name__)

MAX_SOLDES_BYTES: Optional[int] = None  # Tanpa batas ukuran berkas SolDes
MIN_IMAGE_DIM_PX = 120
MAX_ASPECT_RATIO = 12.0


@dataclass
class ExtractedImageCandidate:
    image_id: str
    filename: str
    sha256: str
    png_bytes: bytes
    thumbnail_base64: str
    width: int
    height: int
    heading: str
    caption_before: str
    caption_after: str

    def to_metadata_dict(self) -> dict[str, Any]:
        return {
            "image_id": self.image_id,
            "filename": self.filename,
            "sha256": self.sha256,
            "png_bytes": self.png_bytes,
            "thumbnail_base64": self.thumbnail_base64,
            "width": self.width,
            "height": self.height,
            "heading": self.heading,
            "caption_before": self.caption_before,
            "caption_after": self.caption_after,
        }


@dataclass
class ExtractedSoldesDocument:
    raw_text: str
    images: list[dict[str, Any]] = field(default_factory=list)
    is_scanned_pdf: bool = False
    page_count: int = 0
    table_count: int = 0
    char_count: int = 0


def _normalize_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _is_meaningful_image(raw_bytes: bytes) -> tuple[bool, tuple[int, int], Optional[bytes]]:
    """Validate image bytes, normalize to PNG, and drop icon/divider noise."""
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            w, h = img.size
            if w < MIN_IMAGE_DIM_PX or h < MIN_IMAGE_DIM_PX:
                return False, (w, h), None
            ratio = max(w / max(h, 1), h / max(w, 1))
            if ratio > MAX_ASPECT_RATIO:
                return False, (w, h), None
            has_alpha = img.mode in ("RGBA", "LA") or (
                img.mode == "P" and "transparency" in img.info
            )
            if has_alpha:
                rgba = img.convert("RGBA")
                white_bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
                converted = Image.alpha_composite(white_bg, rgba).convert("RGB")
            elif img.mode not in ("RGB", "L"):
                converted = img.convert("RGB")
            else:
                converted = img
            buf = io.BytesIO()
            converted.save(buf, format="PNG")
            return True, (w, h), buf.getvalue()
    except Exception:
        return False, (0, 0), None


def _make_thumbnail_b64(png_bytes: bytes, max_width: int = 360) -> str:
    with Image.open(io.BytesIO(png_bytes)) as img:
        w, h = img.size
        if w > max_width:
            new_h = max(1, int(h * (max_width / w)))
            img = img.resize((max_width, new_h), Image.Resampling.LANCZOS)
        if img.mode == "RGBA":
            bg = Image.new("RGB", img.size, (255, 255, 255))
            bg.paste(img, mask=img.split()[3])
            img = bg
        elif img.mode != "RGB":
            img = img.convert("RGB")
        out = io.BytesIO()
        img.save(out, format="JPEG", quality=80)
        return base64.b64encode(out.getvalue()).decode("ascii")


def _filter_repeated_images(candidates: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Drop images repeated >2 times across document (corporate watermarks/logos)."""
    counts: dict[str, int] = {}
    for c in candidates:
        counts[c["sha256"]] = counts.get(c["sha256"], 0) + 1
    seen_hashes: set[str] = set()
    kept: list[dict[str, Any]] = []
    for c in candidates:
        h = c["sha256"]
        if counts[h] > 2 or h in seen_hashes:
            continue
        seen_hashes.add(h)
        kept.append(c)
    return kept


def _table_to_markdown(table: Table) -> str:
    rows_text: list[list[str]] = []
    for row in table.rows:
        cells = [_normalize_whitespace(cell.text).replace("|", "\\|") for cell in row.cells]
        if any(cells):
            rows_text.append(cells)
    if not rows_text:
        return ""
    col_count = max(len(r) for r in rows_text)
    normalized_rows = [r + [""] * (col_count - len(r)) for r in rows_text]
    header = "| " + " | ".join(normalized_rows[0]) + " |"
    sep = "| " + " | ".join(["---"] * col_count) + " |"
    body = ["| " + " | ".join(r) + " |" for r in normalized_rows[1:]]
    return "\n".join([header, sep, *body])


def _is_docx_heading_paragraph(para: Paragraph, text: str) -> bool:
    """Detect both styled headings and bold standalone non-standard headings."""
    if not text:
        return False
    style_name = (para.style.name if para.style else "") or ""
    if style_name.lower().startswith("heading"):
        return True
    if len(text) < 110 and re.match(r"^(bab\s+\d+|\d+(\.\d+)*\.?\s+[A-Z])", text, re.I):
        return True
    non_empty_runs = [r for r in para.runs if (r.text or "").strip()]
    if (
        non_empty_runs
        and len(text) < 90
        and not text.endswith((".", ":", ";", ","))
        and all(bool(r.bold) for r in non_empty_runs)
    ):
        return True
    return False


def extract_docx_document(file_bytes: bytes) -> ExtractedSoldesDocument:
    """Extract sequential text/tables and body images + heading/caption context from .docx."""
    doc = docx.Document(io.BytesIO(file_bytes))
    lines: list[str] = []
    raw_images: list[dict[str, Any]] = []
    current_heading = "Dokumen Utama"
    last_paragraph_text = ""
    table_count = 0

    blip_ns = "{http://schemas.openxmlformats.org/drawingml/2006/main}blip"
    embed_attr = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed"

    def _collect_images_from_element(element: Any, context_before: str) -> list[dict[str, Any]]:
        found: list[dict[str, Any]] = []
        for blip in element.iter(blip_ns):
            r_id = blip.get(embed_attr)
            if not r_id or r_id not in doc.part.related_parts:
                continue
            part = doc.part.related_parts[r_id]
            raw = getattr(part, "blob", None)
            if not raw:
                continue
            ok, (w, h), png_bytes = _is_meaningful_image(raw)
            if not ok or png_bytes is None:
                continue
            sha = hashlib.sha256(png_bytes).hexdigest()
            found.append({
                "sha256": sha,
                "png_bytes": png_bytes,
                "width": w,
                "height": h,
                "heading": current_heading,
                "caption_before": context_before,
                "caption_after": "",
            })
        return found

    pending_caption_targets: list[dict[str, Any]] = []

    for child in doc.element.body.iterchildren():
        if isinstance(child, CT_P):
            para = Paragraph(child, doc)
            text = _normalize_whitespace(para.text)

            if pending_caption_targets and text:
                for target in pending_caption_targets:
                    target["caption_after"] = text[:250]
                pending_caption_targets.clear()

            if text:
                if _is_docx_heading_paragraph(para, text):
                    current_heading = text
                    lines.append(f"\n## {text}")
                else:
                    lines.append(text)

            imgs = _collect_images_from_element(child, last_paragraph_text or current_heading)
            for idx, img in enumerate(imgs, start=1):
                lines.append(f"[IMAGE_REF_{len(raw_images) + idx}: heading='{img['heading']}']")
                pending_caption_targets.append(img)
            raw_images.extend(imgs)

            if text:
                last_paragraph_text = text[:250]

        elif isinstance(child, CT_Tbl):
            tbl = Table(child, doc)
            md_tbl = _table_to_markdown(tbl)
            if md_tbl:
                table_count += 1
                lines.append("\n" + md_tbl + "\n")
            imgs = _collect_images_from_element(child, last_paragraph_text or current_heading)
            raw_images.extend(imgs)

    filtered = _filter_repeated_images(raw_images)
    for i, item in enumerate(filtered, start=1):
        item["image_id"] = f"img_{i:02d}"
        item["filename"] = f"img_{i:02d}.png"
        item["thumbnail_base64"] = _make_thumbnail_b64(item["png_bytes"])

    raw_text = "\n".join(lines)
    return ExtractedSoldesDocument(
        raw_text=raw_text,
        images=filtered,
        is_scanned_pdf=False,
        page_count=0,
        table_count=table_count,
        char_count=len(raw_text),
    )


def extract_pdf_document(file_bytes: bytes) -> ExtractedSoldesDocument:
    """Extract text, tables, and embedded images + bounding-box captions from .pdf."""
    pdf_doc = fitz.open(stream=file_bytes, filetype="pdf")
    page_count = len(pdf_doc)
    pages_text: list[str] = []
    raw_images: list[dict[str, Any]] = []
    total_meaningful_chars = 0
    table_count = 0
    current_heading = "Dokumen Utama"

    tables_by_page: dict[int, list[str]] = {}
    try:
        with pdfplumber.open(io.BytesIO(file_bytes)) as plum:
            for p_idx, page in enumerate(plum.pages):
                tbls = page.extract_tables() or []
                md_list: list[str] = []
                for tbl in tbls:
                    cleaned = [
                        [_normalize_whitespace(str(c or "")).replace("|", "\\|") for c in row]
                        for row in tbl
                        if row and any(str(c or "").strip() for c in row)
                    ]
                    if not cleaned:
                        continue
                    cols = max(len(r) for r in cleaned)
                    norm = [r + [""] * (cols - len(r)) for r in cleaned]
                    header = "| " + " | ".join(norm[0]) + " |"
                    sep = "| " + " | ".join(["---"] * cols) + " |"
                    body = ["| " + " | ".join(r) + " |" for r in norm[1:]]
                    md_list.append("\n".join([header, sep, *body]))
                    table_count += 1
                if md_list:
                    tables_by_page[p_idx] = md_list
    except Exception:
        logger.warning("pdfplumber gagal membaca tabel PDF, lanjut dengan teks PyMuPDF", exc_info=True)

    for p_idx in range(page_count):
        page = pdf_doc[p_idx]
        blocks = page.get_text("blocks") or []
        text_blocks: list[tuple[float, float, float, float, str]] = []
        page_lines: list[str] = [f"\n--- Halaman {p_idx + 1} ---"]

        for b in blocks:
            if len(b) < 5:
                continue
            x0, y0, x1, y1, txt = b[0], b[1], b[2], b[3], str(b[4] or "")
            cleaned_txt = _normalize_whitespace(txt)
            if not cleaned_txt:
                continue
            total_meaningful_chars += len(re.sub(r"\s+", "", cleaned_txt))
            text_blocks.append((x0, y0, x1, y1, cleaned_txt))
            first_line = txt.strip().splitlines()[0].strip() if txt.strip() else ""
            if len(first_line) < 95 and re.match(
                r"^(\d+(\.\d+)*\.?\s+[A-Z]|BAB\s+|Use Case|Activity|Mockup|Arsitektur)",
                first_line,
                re.I,
            ):
                current_heading = first_line
            page_lines.append(cleaned_txt)

        if p_idx in tables_by_page:
            page_lines.append("\n[Tabel Halaman Ini]")
            page_lines.extend(tables_by_page[p_idx])

        pages_text.append("\n".join(page_lines))

        for img_info in page.get_images(full=True):
            xref = img_info[0]
            smask = img_info[1] if len(img_info) > 1 else 0
            try:
                raw: Optional[bytes] = None
                if smask and smask > 0:
                    # PDF menyimpan PNG transparan sebagai 2 objek terpisah:
                    # `xref` (RGB dasar dengan piksel transparan berwarna HITAM 0,0,0)
                    # + `smask` (alpha mask). Wajib digabung sebelum flatten ke #FFFFFF!
                    pix_base = fitz.Pixmap(pdf_doc, xref)
                    if pix_base.alpha:
                        pix_base = fitz.Pixmap(pix_base, 0)
                    if pix_base.n - pix_base.alpha > 3:
                        pix_base = fitz.Pixmap(fitz.csRGB, pix_base)
                    pix_mask = fitz.Pixmap(pdf_doc, smask)
                    if pix_mask.n > 1:
                        pix_mask = fitz.Pixmap(fitz.csGRAY, pix_mask)
                    if pix_base.width == pix_mask.width and pix_base.height == pix_mask.height:
                        pix_rgba = fitz.Pixmap(pix_base, pix_mask)
                        raw = pix_rgba.tobytes("png")
                    else:
                        rects_tmp = page.get_image_rects(xref)
                        if rects_tmp:
                            raw = page.get_pixmap(clip=rects_tmp[0], dpi=220, alpha=False).tobytes("png")
                if not raw:
                    base_img = pdf_doc.extract_image(xref)
                    raw = base_img.get("image")
                if not raw:
                    continue
                ok, (w, h), png_bytes = _is_meaningful_image(raw)
                if not ok or png_bytes is None:
                    continue

                rects = page.get_image_rects(xref)
                caption_before = current_heading
                caption_after = ""
                if rects:
                    r = rects[0]
                    above = [tb for tb in text_blocks if tb[3] <= r.y0 + 15 and (r.y0 - tb[3]) < 140]
                    below = [tb for tb in text_blocks if tb[1] >= r.y1 - 15 and (tb[1] - r.y1) < 140]
                    if above:
                        above.sort(key=lambda t: t[3], reverse=True)
                        caption_before = above[0][4][:250]
                    if below:
                        below.sort(key=lambda t: t[1])
                        caption_after = below[0][4][:250]

                raw_images.append({
                    "sha256": hashlib.sha256(png_bytes).hexdigest(),
                    "png_bytes": png_bytes,
                    "width": w,
                    "height": h,
                    "heading": f"Halaman {p_idx + 1} — {current_heading}",
                    "caption_before": caption_before,
                    "caption_after": caption_after,
                })
            except Exception:
                continue

    is_scanned_pdf = total_meaningful_chars < max(180, page_count * 60)
    filtered = _filter_repeated_images(raw_images)
    for i, item in enumerate(filtered, start=1):
        item["image_id"] = f"img_{i:02d}"
        item["filename"] = f"img_{i:02d}.png"
        item["thumbnail_base64"] = _make_thumbnail_b64(item["png_bytes"])

    raw_text = "\n".join(pages_text)
    return ExtractedSoldesDocument(
        raw_text=raw_text,
        images=filtered,
        is_scanned_pdf=is_scanned_pdf,
        page_count=page_count,
        table_count=table_count,
        char_count=len(raw_text),
    )


def extract_docx_content(file_bytes: bytes) -> tuple[str, list[dict[str, Any]]]:
    """Compatibility wrapper returning (raw_text, images)."""
    extracted = extract_docx_document(file_bytes)
    return extracted.raw_text, extracted.images


def extract_pdf_content(file_bytes: bytes) -> tuple[str, list[dict[str, Any]], bool]:
    """Compatibility wrapper returning (raw_text, images, is_scanned_pdf)."""
    extracted = extract_pdf_document(file_bytes)
    return extracted.raw_text, extracted.images, extracted.is_scanned_pdf
