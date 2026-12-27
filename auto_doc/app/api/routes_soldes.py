"""Endpoint SolDes Import (.docx/.pdf -> 10 Section KMS) & KMS 10-Section Export."""

import logging
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.api.deps import get_current_user
from app.api.schemas_soldes import GenerateFromKmsRequest
from app.domain.exceptions import (
    ContextWindowExceededError,
    DiagramRenderError,
    DocumentTruncatedError,
)
from app.services import (
    auth_service,
    job_store,
    kms_to_doc_service,
    soldes_job_store,
    soldes_parser_service,
)
from app.services.auth_service import Principal
from app.services.compiler_service import decode_logo, validate_template

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/documents", tags=["soldes-and-kms"])

_ALLOWED_DOC_TYPES = {"SDD", "UAT", "BOTH"}


@router.post("/parse-soldes", status_code=202)
async def parse_soldes_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    principal: Principal = Depends(get_current_user),
):
    """Upload dokumen SolDes (.docx / .pdf) untuk diekstrak ke 10 Section KMS."""
    filename = file.filename or "soldes.docx"
    ext = Path(filename).suffix.lower()
    if ext not in (".docx", ".pdf"):
        raise HTTPException(
            status_code=422,
            detail="Format berkas SolDes tidak didukung. Harap unggah berkas .docx atau .pdf.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=422, detail="Berkas SolDes kosong.")
    if soldes_parser_service.MAX_SOLDES_BYTES and len(raw_bytes) > soldes_parser_service.MAX_SOLDES_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Ukuran berkas SolDes melebihi batas maksimum yang diizinkan.",
        )

    job_id = soldes_job_store.create_job(filename=filename, owner=principal.id)
    background_tasks.add_task(
        soldes_parser_service.run_soldes_parse_job,
        job_id,
        filename,
        raw_bytes,
    )
    return {
        "job_id": job_id,
        "status": soldes_job_store.STATUS_QUEUED,
        "status_url": f"/documents/parse-soldes/{job_id}",
    }


@router.get("/parse-soldes/{job_id}")
def get_soldes_parse_status(job_id: str, principal: Principal = Depends(get_current_user)):
    soldes_job_store.reap_stale_jobs()
    soldes_job_store.purge_expired_jobs()
    job = soldes_job_store.get_job(job_id)
    if job is None or not auth_service.owns(job.get("owner"), principal):
        raise HTTPException(
            status_code=404,
            detail=f"Parse job {job_id} tidak ditemukan atau sudah kedaluwarsa.",
        )

    payload: dict = {
        "job_id": job["id"],
        "filename": job["filename"],
        "status": job["status"],
        "progress": job["progress"],
        "is_scanned_pdf": job["is_scanned_pdf"],
        "created_at": job["created_at"],
        "updated_at": job["updated_at"],
    }
    if job["status"] == soldes_job_store.STATUS_DONE:
        payload["parsed_data"] = job["parsed_data"]
        payload["extracted_images"] = job["extracted_images"]
    elif job["status"] == soldes_job_store.STATUS_FAILED:
        payload["error"] = job["error"]
        payload["error_status"] = job["error_status"]
    return payload


@router.get("/parse-soldes/{job_id}/images/{image_id}")
def get_soldes_extracted_image(
    job_id: str,
    image_id: str,
    principal: Principal = Depends(get_current_user),
):
    job = soldes_job_store.get_job(job_id)
    if job is None or not auth_service.owns(job.get("owner"), principal):
        raise HTTPException(status_code=404, detail=f"Parse job {job_id} tidak ditemukan.")

    raw_path = (job.get("image_paths") or {}).get(image_id)
    img_path = Path(raw_path) if raw_path else None
    if img_path is None or not img_path.is_file():
        raise HTTPException(status_code=404, detail=f"Gambar {image_id} tidak ditemukan.")
    return FileResponse(img_path, media_type="image/png", filename=f"{image_id}.png")


def _run_kms_generation(
    job_id: str,
    body: GenerateFromKmsRequest,
    logo_bytes: bytes | None = None,
) -> None:
    job_store.mark_running(job_id)
    try:
        gen_result = kms_to_doc_service.generate_from_kms_snapshot(
            job_id=job_id,
            payload=body.model_dump(),
            logo_bytes=logo_bytes,
            on_progress=lambda text: job_store.set_progress(job_id, text),
        )
    except ContextWindowExceededError as e:
        job_store.mark_failed(job_id, str(e), 413)
    except DocumentTruncatedError as e:
        job_store.mark_failed(job_id, str(e), 500)
    except DiagramRenderError as e:
        logger.exception("Gagal merender diagram PlantUML dari snapshot KMS")
        job_store.mark_failed(job_id, f"Gagal merender diagram: {e}", 502)
    except ValueError as e:
        job_store.mark_failed(job_id, str(e), 422)
    except RuntimeError as e:
        job_store.mark_failed(job_id, str(e), 500)
    except Exception:
        logger.exception("KMS export job %s gagal karena sebab tak dikenal", job_id)
        job_store.mark_failed(job_id, "Gagal menghasilkan dokumen dari 10 Section KMS.", 502)
    else:
        job_store.mark_done(
            job_id,
            gen_result["primary_docx_path"],
            uat_docx_path=gen_result.get("uat_docx_path"),
            content_json=gen_result.get("content_json"),
        )


@router.post("/generate-from-kms", status_code=202)
def generate_document_from_kms(
    body: GenerateFromKmsRequest,
    background_tasks: BackgroundTasks,
    principal: Principal = Depends(get_current_user),
):
    """Generate SDD & UAT .docx dari data 10 Section KMS (AI_ENRICHED atau DIRECT_EXPORT)."""
    doc_type = body.document_type.upper()
    if doc_type not in _ALLOWED_DOC_TYPES:
        raise HTTPException(status_code=422, detail="document_type harus 'SDD', 'UAT', atau 'BOTH'.")

    mode = body.mode.upper()
    if mode not in ("AI_ENRICHED", "DIRECT_EXPORT"):
        raise HTTPException(status_code=422, detail="mode harus 'AI_ENRICHED' atau 'DIRECT_EXPORT'.")
    if mode == "DIRECT_EXPORT" and doc_type != "SDD":
        raise HTTPException(
            status_code=422,
            detail="Mode DIRECT_EXPORT (0-LLM) hanya mendukung document_type 'SDD'.",
        )

    try:
        validate_template(body.template_id, doc_type)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e

    logo_bytes = None
    if body.logo_base64:
        try:
            logo_bytes = decode_logo(body.logo_base64)
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e)) from e

    job_id = job_store.create_job(
        document_type=doc_type,
        project_name=body.project_name,
        template_id=body.template_id,
        owner=principal.id,
    )
    background_tasks.add_task(_run_kms_generation, job_id, body, logo_bytes)
    return {
        "job_id": job_id,
        "status": job_store.STATUS_QUEUED,
        "status_url": f"/documents/jobs/{job_id}",
    }
