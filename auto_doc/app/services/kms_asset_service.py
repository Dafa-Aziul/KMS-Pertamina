"""KMS Asset Materializer, 0-LLM Direct Mapper, & Fallback Diagram Renderer.

Dipisahkan dari orkestrator `kms_to_doc_service.py` agar logika deterministik
(materialisasi gambar base64 KMS ke disk, konversi 0-LLM ke Contract B,
penggabungan custom `feature_flows`, dan render diagram fallback) berdiri
bersih tanpa mencampur pemanggilan LLM.
"""

from __future__ import annotations

import base64
import logging
import tempfile
from pathlib import Path
from typing import Any, Optional

from app.services import compiler_service
from app.services.compiler_service import save_base64_image_as_png

logger = logging.getLogger(__name__)

KMS_ASSETS_DIR = Path(tempfile.gettempdir()) / "auto_document_generator" / "kms_assets"


def materialize_mockup_screens(
    job_id: str,
    screens: list[dict[str, Any]],
    application_type: str = "WEB_APPLICATION",
    prefix_base: str = "screen",
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Save base64 mockup screenshots to disk and split into (website_screens, mobile_app_screens)."""
    job_dir = KMS_ASSETS_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    is_mobile_app = str(application_type or "").upper() == "MOBILE_APPLICATION"

    mockup_website_screens: list[dict[str, Any]] = []
    mockup_app_screens: list[dict[str, Any]] = []

    for idx, scr in enumerate(screens or [], start=1):
        b64 = scr.get("image_base64")
        if not b64:
            continue
        saved = save_base64_image_as_png(b64, job_dir, f"{prefix_base}_{idx}")
        if not saved:
            continue
        scr_name = str(scr.get("screen_name") or f"Tampilan {idx}").strip()
        scr_desc = str(scr.get("description") or "").strip()
        entry = {
            "screen_name": scr_name,
            "description": scr_desc,
            "image_path": saved,
        }
        lower_scr = f"{scr_name} {scr_desc}".lower()
        if is_mobile_app or any(tok in lower_scr for tok in ("mobile", "android", "ios", "apk")):
            mockup_app_screens.append(entry)
        else:
            mockup_website_screens.append(entry)

    return mockup_website_screens, mockup_app_screens


def materialize_kms_assets(
    job_id: str,
    sections: dict[str, Any],
    application_type: str,
) -> dict[str, Any]:
    """Save incoming base64 KMS images as PNGs on disk for Pandoc compilation."""
    job_dir = KMS_ASSETS_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    use_case_path: Optional[str] = None
    for idx, att in enumerate(sections.get("role_attachments") or [], start=1):
        b64 = att.get("image_base64")
        if b64 and not use_case_path:
            use_case_path = save_base64_image_as_png(b64, job_dir, f"usecase_{idx}")

    arch_path: Optional[str] = None
    comp_path: Optional[str] = None
    has_erd = False
    for idx, diag in enumerate(sections.get("architecture_diagrams") or [], start=1):
        dtype = str(diag.get("diagram_type") or "").upper()
        b64 = diag.get("image_base64")
        if dtype == "ERD":
            has_erd = True
            continue
        if not b64:
            continue
        if dtype == "SYSTEM_ARCHITECTURE" and not arch_path:
            arch_path = save_base64_image_as_png(b64, job_dir, f"arch_{idx}")
        elif dtype == "COMPONENT_INTEGRATION" and not comp_path:
            comp_path = save_base64_image_as_png(b64, job_dir, f"comp_{idx}")

    business_flow_path: Optional[str] = None
    custom_flows: list[dict[str, Any]] = []
    raw_screens_to_materialize: list[dict[str, Any]] = []

    for f_idx, feat in enumerate(sections.get("features") or [], start=1):
        feat_name = str(feat.get("feature_name") or f"Fitur {f_idx}").strip()
        role_names = [str(r).strip() for r in (feat.get("role_names") or []) if str(r).strip()]
        actor_label = ", ".join(role_names) if role_names else "User"

        for fl_idx, flow in enumerate(feat.get("flows") or [], start=1):
            b64 = flow.get("image_base64")
            if not b64:
                continue
            saved = save_base64_image_as_png(b64, job_dir, f"flow_{f_idx}_{fl_idx}")
            if not saved:
                continue
            flow_name = str(flow.get("flow_name") or feat_name).strip()
            lower_name = flow_name.lower()
            if not business_flow_path and ("proses bisnis" in lower_name or "business process" in lower_name):
                business_flow_path = saved
            else:
                custom_flows.append({
                    "feature_name": feat_name,
                    "flow_name": flow_name,
                    "actor": actor_label,
                    "description": str(flow.get("description") or feat.get("description") or "").strip(),
                    "image_path": saved,
                })

        for scr in feat.get("screens") or []:
            if scr.get("image_base64"):
                raw_screens_to_materialize.append({
                    "screen_name": str(scr.get("screen_name") or feat_name).strip(),
                    "description": str(scr.get("description") or "").strip(),
                    "image_base64": scr.get("image_base64"),
                })

    mockup_website_screens, mockup_app_screens = materialize_mockup_screens(
        job_id, raw_screens_to_materialize, application_type=application_type
    )

    return {
        "use_case_diagram_path": use_case_path,
        "system_architecture_path": arch_path,
        "component_integration_path": comp_path,
        "business_process_flow_path": business_flow_path,
        "has_erd": has_erd,
        "custom_flows": custom_flows,
        "mockup_website_screens": mockup_website_screens,
        "mockup_app_screens": mockup_app_screens,
    }


def build_direct_export_content(
    project_name: str,
    sections: dict[str, Any],
    assets: dict[str, Any],
) -> dict[str, Any]:
    """Deterministic 0-LLM conversion from KMS 10 Sections to Contract B for SDD."""
    about = sections.get("about") or {}
    roles = sections.get("roles") or []
    features = sections.get("features") or []
    arch_layers = sections.get("architecture_layers") or []
    tech_stack = sections.get("tech_stack") or []

    app_desc = (about.get("overview") or f"Aplikasi {project_name}").strip()
    biz_desc = (about.get("objective") or app_desc).strip()

    raw_steps = [s.strip() for s in biz_desc.replace("\n", ". ").split(".") if len(s.strip()) > 8]
    biz_steps = raw_steps[:8] if raw_steps else [
        f"Pengguna mengakses aplikasi {project_name} dan melakukan autentikasi.",
        *[f"Pengguna menjalankan fitur {f.get('feature_name', 'utama')}." for f in features[:6]],
    ]

    user_roles = [
        {
            "role_name": r.get("role_name") or "User",
            "description": r.get("description") or r.get("access_level") or "Pengguna aplikasi",
        }
        for r in roles
    ]

    sys_reqs = [
        {
            "name": t.get("category") or "Technology",
            "detail": f"{t.get('technology_name', '')}{(' — ' + t['value']) if t.get('value') else ''}".strip(),
        }
        for t in tech_stack
    ]
    if not sys_reqs:
        sys_reqs = [
            {"name": l.get("layer_name") or "Layer", "detail": l.get("description") or l.get("layer_type") or "-"}
            for l in arch_layers
        ]

    feature_reqs = [
        {
            "feature_name": f.get("feature_name") or "Fitur",
            "description": f.get("description") or "Fitur operasional aplikasi.",
        }
        for f in features
    ]

    use_cases: list[dict[str, Any]] = []
    for idx, f in enumerate(features, start=1):
        r_names = [str(r).strip() for r in (f.get("role_names") or []) if str(r).strip()]
        actor = ", ".join(r_names) if r_names else (user_roles[0]["role_name"] if user_roles else "User")
        fname = f.get("feature_name") or f"Fitur {idx}"
        use_cases.append({
            "use_case_id": f"UC-{idx:02d}",
            "actor": actor,
            "pre_condition": f"Aktor {actor} sudah terautentikasi dan memiliki hak akses.",
            "description": f.get("description") or f"Menjalankan proses pada fitur {fname}.",
            "acceptance_criteria": [f"Fitur {fname} dapat diakses dan berjalan sesuai ketentuan."],
        })

    layer_lines = "\n".join(
        f'component "{str(l.get("layer_name") or "Layer").replace(chr(34), "")}" as L{i}'
        for i, l in enumerate(arch_layers[:6], start=1)
    ) or 'component "Application Server" as L1'
    sys_arch_puml = f"@startuml\nleft to right direction\nactor User\n{layer_lines}\nUser --> L1\n@enduml"

    uc_actors = "\n".join(
        f'actor "{str(r["role_name"]).replace(chr(34), "")}" as R{i}'
        for i, r in enumerate(user_roles[:5], start=1)
    ) or 'actor "User" as R1'
    uc_cases = "\n".join(
        f'usecase "{str(f["feature_name"]).replace(chr(34), "")}" as U{i}'
        for i, f in enumerate(feature_reqs[:8], start=1)
    ) or 'usecase "Mengakses Sistem" as U1'
    uc_links = "\n".join(f"R1 --> U{i}" for i in range(1, min(len(feature_reqs), 8) + 1)) or "R1 --> U1"
    use_case_puml = (
        f'@startuml\nleft to right direction\n{uc_actors}\n'
        f'rectangle "{project_name}" {{\n{uc_cases}\n}}\n{uc_links}\n@enduml'
    )

    biz_flow_puml = (
        "@startuml\nstart\n:Pengguna membuka aplikasi;\n"
        "if (Terautentikasi?) then (Ya)\n  :Menjalankan modul utama;\n"
        "else (Tidak)\n  :Arahkan ke halaman login;\nendif\nstop\n@enduml"
    )

    activity_diagrams = []
    for cf in assets.get("custom_flows") or []:
        steps_list = [ln.strip() for ln in cf["description"].splitlines() if ln.strip()] or [
            f"{cf['actor']} membuka modul {cf['feature_name']}.",
            "Sistem memproses dan menyimpan data.",
        ]
        activity_diagrams.append({
            "activity_name": cf["flow_name"],
            "description": cf["description"] or f"Alur aktivitas untuk fitur {cf['feature_name']}.",
            "actor": cf["actor"],
            "pre_condition": f"Aktor {cf['actor']} telah login ke sistem.",
            "steps": steps_list,
            "diagram_script": "@startuml\nstart\n:Jalankan proses;\nstop\n@enduml",
            "custom_image_path": cf["image_path"],
        })

    return {
        "document_type": "SDD",
        "app_description": app_desc,
        "user_roles": user_roles,
        "system_requirements": sys_reqs,
        "feature_requirements": feature_reqs,
        "use_cases": use_cases,
        "business_flow_description": biz_desc,
        "business_flow_steps": biz_steps,
        "uat_test_cases": [],
        "diagrams": {
            "system_architecture": sys_arch_puml,
            "component_integration": sys_arch_puml,
            "erd_diagram": None,
            "business_process_flow": biz_flow_puml,
            "use_case_diagram": use_case_puml,
            "activity_diagrams": activity_diagrams,
        },
    }


def merge_custom_flows_into_activities(
    document_content: dict[str, Any],
    custom_flows: list[dict[str, Any]],
) -> None:
    """Bind existing KMS feature_flows PNGs onto matching LLM activity_diagrams."""
    if not custom_flows:
        return
    diagrams = document_content.setdefault("diagrams", {})
    activities: list[dict[str, Any]] = diagrams.setdefault("activity_diagrams", [])
    used_indices: set[int] = set()

    for act in activities:
        act_text = f"{act.get('activity_name', '')} {act.get('description', '')}".lower()
        for idx, cf in enumerate(custom_flows):
            if idx in used_indices:
                continue
            words = [w for w in cf["feature_name"].lower().split() if len(w) > 3]
            if cf["feature_name"].lower() in act_text or any(w in act_text for w in words):
                act["custom_image_path"] = cf["image_path"]
                used_indices.add(idx)
                break

    for idx, cf in enumerate(custom_flows):
        if idx not in used_indices:
            activities.append({
                "activity_name": cf["flow_name"],
                "description": cf["description"] or f"Alur aktivitas {cf['feature_name']}.",
                "actor": cf["actor"],
                "pre_condition": f"Aktor {cf['actor']} terautentikasi.",
                "steps": [ln.strip() for ln in cf["description"].splitlines() if ln.strip()] or [cf["flow_name"]],
                "diagram_script": "@startuml\nstart\n:Jalankan proses;\nstop\n@enduml",
                "custom_image_path": cf["image_path"],
            })


def render_missing_fallback_diagrams_b64(
    document_content: dict[str, Any],
    assets: dict[str, Any],
) -> dict[str, Any]:
    """Render base64 PNGs ONLY for diagram slots that were missing in KMS."""
    diagrams = document_content.get("diagrams") or {}
    out: dict[str, Any] = {
        "system_architecture_png_base64": None,
        "component_integration_png_base64": None,
        "erd_diagram_png_base64": None,
        "business_process_flow_png_base64": None,
        "use_case_diagram_png_base64": None,
        "activity_diagrams": [],
    }

    def _safe_b64(script: Optional[str], style: tuple[str, ...]) -> Optional[str]:
        if not script or not str(script).strip():
            return None
        try:
            p = compiler_service._render_diagram_to_image(str(script), compiler_service.IMAGES_DIR, style)
            return base64.b64encode(Path(p).read_bytes()).decode("ascii")
        except Exception:
            logger.warning("Gagal merender fallback diagram ke base64", exc_info=True)
            return None

    if not assets.get("system_architecture_path"):
        out["system_architecture_png_base64"] = _safe_b64(
            diagrams.get("system_architecture"), compiler_service._PLANTUML_STYLE_PREAMBLE
        )
    if not assets.get("component_integration_path"):
        out["component_integration_png_base64"] = _safe_b64(
            diagrams.get("component_integration"), compiler_service._PLANTUML_STYLE_PREAMBLE
        )
    if not assets.get("has_erd"):
        out["erd_diagram_png_base64"] = _safe_b64(
            diagrams.get("erd_diagram"), compiler_service._PLANTUML_STYLE_PREAMBLE
        )
    if not assets.get("business_process_flow_path"):
        out["business_process_flow_png_base64"] = _safe_b64(
            diagrams.get("business_process_flow"), compiler_service._PLANTUML_PLAIN_PREAMBLE
        )
    if not assets.get("use_case_diagram_path"):
        out["use_case_diagram_png_base64"] = _safe_b64(
            diagrams.get("use_case_diagram"), compiler_service._PLANTUML_PLAIN_PREAMBLE
        )

    for act in diagrams.get("activity_diagrams") or []:
        if act.get("custom_image_path"):
            continue
        script = act.get("diagram_script")
        b64_png = None
        if script and str(script).strip():
            try:
                p = compiler_service._render_activity_diagram(
                    str(script),
                    compiler_service.IMAGES_DIR,
                    act.get("actor"),
                    act.get("activity_name"),
                )
                b64_png = base64.b64encode(Path(p).read_bytes()).decode("ascii")
            except Exception:
                logger.warning("Gagal merender fallback activity diagram %s", act.get("activity_name"), exc_info=True)
        if b64_png:
            out["activity_diagrams"].append({
                "activity_name": act.get("activity_name") or "Activity Diagram",
                "actor": act.get("actor") or "User",
                "description": act.get("description") or "",
                "steps": act.get("steps") or [],
                "png_base64": b64_png,
            })

    return out
