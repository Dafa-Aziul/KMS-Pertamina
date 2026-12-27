"""KMS 10-Section Snapshot -> SDD & UAT .docx Orchestrator Service.

Orkestrator tipis yang menghubungkan:
1. `kms_asset_service` (materialisasi aset KMS, 0-LLM Direct Export, & render fallback).
2. `kms_llm_service` (1x LLM Call AI-Enriched dengan strict ground truth).
3. `compiler_service` (kompilasi Pandoc template PREMCO + logo Pertamina).
"""

from __future__ import annotations

import json
import logging
from typing import Any, Callable, Optional

from app.services.compiler_service import generate_docx
from app.services.kms_asset_service import (
    build_direct_export_content,
    materialize_kms_assets,
    merge_custom_flows_into_activities,
    render_missing_fallback_diagrams_b64,
)
from app.services.kms_llm_service import KMS_GROUND_TRUTH_SYSTEM_PROMPT, KmsLLMService

logger = logging.getLogger(__name__)

__all__ = [
    "KMS_GROUND_TRUTH_SYSTEM_PROMPT",
    "KmsLLMService",
    "generate_from_kms_snapshot",
]


def generate_from_kms_snapshot(
    job_id: str,
    payload: dict[str, Any],
    logo_bytes: Optional[bytes] = None,
    on_progress: Callable[[str], None] = lambda _: None,
    llm_service: Optional[KmsLLMService] = None,
) -> dict[str, Any]:
    """Orchestrate 10-Section KMS Snapshot -> SDD / UAT .docx generation."""
    project_name = str(payload.get("project_name") or "Aplikasi KMS")
    application_type = str(payload.get("application_type") or "WEB_APPLICATION")
    doc_type = str(payload.get("document_type") or "BOTH").upper()
    mode = str(payload.get("mode") or "AI_ENRICHED").upper()
    template_id = str(payload.get("template_id") or "premco")
    meta_dict = payload.get("document_metadata") or None
    sections = payload.get("sections") or {}

    on_progress("Menyiapkan aset gambar & diagram asli dari 10 Section KMS...")
    assets = materialize_kms_assets(job_id, sections, application_type)

    if mode == "DIRECT_EXPORT":
        on_progress("Menyusun struktur dokumen PREMCO secara deterministik (0-LLM)...")
        document_content = build_direct_export_content(project_name, sections, assets)
    else:
        on_progress("Menyusun narasi PREMCO & skenario UAT dari 10 Section KMS via AI...")
        llm = llm_service or KmsLLMService()
        document_content = llm.generate_from_kms(project_name, sections, assets, doc_type)
        merge_custom_flows_into_activities(document_content, assets.get("custom_flows") or [])

    on_progress("Mengompilasi dokumen .docx dengan aset & logo Pertamina...")
    if doc_type == "BOTH":
        sdd_path = generate_docx(
            "SDD",
            document_content,
            project_name=project_name,
            document_metadata=meta_dict,
            logo_bytes=logo_bytes,
            template_id=template_id,
            custom_assets=assets,
        )
        uat_path = generate_docx(
            "UAT",
            document_content,
            project_name=project_name,
            document_metadata=meta_dict,
            logo_bytes=logo_bytes,
            template_id=template_id,
            custom_assets=assets,
        )
        fallback_diagrams = (
            render_missing_fallback_diagrams_b64(document_content, assets)
            if mode == "AI_ENRICHED"
            else None
        )
        return {
            "primary_docx_path": sdd_path,
            "uat_docx_path": uat_path,
            "content_json": json.dumps({
                "contract_b": document_content,
                "rendered_diagrams": fallback_diagrams,
                "mode": mode,
            }),
        }

    primary_path = generate_docx(
        doc_type,
        document_content,
        project_name=project_name,
        document_metadata=meta_dict,
        logo_bytes=logo_bytes,
        template_id=template_id,
        custom_assets=assets,
    )
    fallback_diagrams = (
        render_missing_fallback_diagrams_b64(document_content, assets)
        if mode == "AI_ENRICHED" and doc_type == "SDD"
        else None
    )
    return {
        "primary_docx_path": primary_path,
        "uat_docx_path": None,
        "content_json": json.dumps({
            "contract_b": document_content,
            "rendered_diagrams": fallback_diagrams,
            "mode": mode,
        }),
    }
