"""LLM Service untuk memetakan isi dokumen SolDes (.docx / .pdf / scan) ke 10 Section KMS.

Meniru arsitektur `app/services/llm_service.py`:
- Mendukung Dual Provider (Google Gemini & Anthropic Claude).
- Mendukung Multimodal PDF native fallback untuk PDF hasil scan.
- Memiliki guard `DocumentTruncatedError` (max_tokens / respons kosong) dan
  `ContextWindowExceededError`, serta logging pemakaian token.
"""

from __future__ import annotations

import base64
import json
import logging
from typing import Any, Literal, Optional

import anthropic
from pydantic import BaseModel, Field, ValidationError

from app.core import config
from app.domain.exceptions import ContextWindowExceededError, DocumentTruncatedError

logger = logging.getLogger(__name__)

MAX_TEXT_CHARS_FOR_LLM = 180_000
MAX_SOLDES_OUTPUT_TOKENS = 64_000
IMAGE_CLASS_BATCH_SIZE = 75
_CONTEXT_WINDOW_CACHE: dict[str, Optional[int]] = {}


class ParsedAboutOut(BaseModel):
    overview: str = Field(default="", description="Ringkasan umum & latar belakang aplikasi.")
    objective: str = Field(default="", description="Tujuan bisnis & ruang lingkup sistem.")
    target_user: str = Field(default="", description="Target pengguna / sasaran aplikasi.")


class ParsedInformationOut(BaseModel):
    status: Optional[str] = Field(default=None, description="Status operasional aplikasi (mis. Active, In Development).")
    developer: Optional[str] = Field(default=None, description="Nama vendor atau tim pengembang.")
    total_users: Optional[str] = Field(default=None, description="Proyeksi/jumlah pengguna (teks ringkas).")
    solution_design_no: Optional[str] = None
    rfc_number: Optional[str] = None
    work_order_number: Optional[str] = None
    document_classification: Optional[str] = None
    dev_system_type: Optional[str] = Field(default=None, description="ERP atau NON ERP.")
    business_relationship_no: Optional[str] = None
    business_it_solution_no: Optional[str] = None
    value_chain: Optional[str] = None
    application_landscape: Optional[str] = None
    business_requestor: Optional[str] = None
    business_user: Optional[str] = None
    value_rp: Optional[str] = None
    coverage_area: Optional[str] = None
    access_internal: Optional[str] = Field(default=None, description="YES atau NO.")
    access_internal_remark: Optional[str] = None
    access_published_internet: Optional[str] = Field(default=None, description="YES atau NO.")
    access_published_internet_remark: Optional[str] = None
    security_penetration_test: Optional[str] = None
    security_secure_coding: Optional[str] = None
    security_reverse_proxy: Optional[str] = None


class ParsedLinkOut(BaseModel):
    link_type: Literal["REPOSITORY", "STAGING", "PRODUCTION", "DOCUMENTATION", "OTHER"] = "OTHER"
    label: str = Field(description="Label singkat tautan (maks 100 karakter).")
    url: str = Field(description="URL valid http/https.")


class ParsedRoleOut(BaseModel):
    role_name: str
    access_level: str = Field(default="Standard User Access")
    description: str = Field(default="")


class ParsedFeatureOut(BaseModel):
    feature_name: str
    description: str = Field(default="")
    role_names: list[str] = Field(default_factory=list, description="Nama role/aktor yang mengakses fitur ini.")


class ParsedArchLayerOut(BaseModel):
    layer_order: int = 1
    layer_name: str
    layer_type: Literal["FRONTEND", "BACKEND", "DATABASE", "INFRASTRUCTURE", "DEVOPS"] = "BACKEND"
    description: str = Field(default="")


class ParsedTechStackOut(BaseModel):
    category: Literal["FRONTEND", "BACKEND", "DATABASE", "DEVOPS", "INFRASTRUCTURE"] = "BACKEND"
    technology_name: str
    value: Optional[str] = Field(default=None, description="Versi atau keterangan singkat teknologi.")


class ParsedHistoryOut(BaseModel):
    history_date: Optional[str] = Field(default=None, description="Tanggal format YYYY-MM-DD jika tersedia.")
    title: str
    description: str = Field(default="")


class ParsedTeamMemberOut(BaseModel):
    name: str
    role: str = Field(
        description="Gunakan 7 role standar PREMCO bila cocok: Application Requestor, Business Process Owner, PIC, Lead Coordinator, IT Solution Analyst, Developer, Design UI/UX."
    )
    contact: Optional[str] = None


class ParsedImageClassOut(BaseModel):
    image_id: str
    category: Literal[
        "ROLE_USE_CASE",
        "FEATURE_FLOW",
        "FEATURE_SCREEN",
        "ARCH_SYSTEM",
        "ARCH_ERD",
        "ARCH_COMPONENT",
        "SKIP",
    ]
    title: str = Field(default="Diagram")
    description: str = Field(default="")
    matched_feature_name: Optional[str] = Field(
        default=None,
        description="Khusus FEATURE_FLOW atau FEATURE_SCREEN: isi dengan salah satu feature_name di section_5_features yang paling cocok.",
    )


class ParsedSoldesSectionsOnly(BaseModel):
    section_1_about: ParsedAboutOut = Field(default_factory=ParsedAboutOut)
    section_2_information: ParsedInformationOut = Field(default_factory=ParsedInformationOut)
    section_3_links: list[ParsedLinkOut] = Field(default_factory=list)
    section_4_roles: list[ParsedRoleOut] = Field(default_factory=list)
    section_5_features: list[ParsedFeatureOut] = Field(default_factory=list)
    section_6_architecture_layers: list[ParsedArchLayerOut] = Field(default_factory=list)
    section_7_tech_stack: list[ParsedTechStackOut] = Field(default_factory=list)
    section_8_history: list[ParsedHistoryOut] = Field(default_factory=list)
    section_9_team: list[ParsedTeamMemberOut] = Field(default_factory=list)


class ParsedImageClassBatchOut(BaseModel):
    image_classifications: list[ParsedImageClassOut] = Field(default_factory=list)


class ParsedSoldesOutput(BaseModel):
    section_1_about: ParsedAboutOut = Field(default_factory=ParsedAboutOut)
    section_2_information: ParsedInformationOut = Field(default_factory=ParsedInformationOut)
    section_3_links: list[ParsedLinkOut] = Field(default_factory=list)
    section_4_roles: list[ParsedRoleOut] = Field(default_factory=list)
    section_5_features: list[ParsedFeatureOut] = Field(default_factory=list)
    section_6_architecture_layers: list[ParsedArchLayerOut] = Field(default_factory=list)
    section_7_tech_stack: list[ParsedTechStackOut] = Field(default_factory=list)
    section_8_history: list[ParsedHistoryOut] = Field(default_factory=list)
    section_9_team: list[ParsedTeamMemberOut] = Field(default_factory=list)
    image_classifications: list[ParsedImageClassOut] = Field(default_factory=list)


SOLDES_MAPPING_SYSTEM_PROMPT = """
Anda adalah Enterprise Solution Architect senior untuk Knowledge Management System (KMS)
PT Pertamina Patra Niaga. Tugas Anda adalah mengekstrak dan memetakan seluruh isi dokumen
Solution Design Document (SolDes) — baik template PREMCO Pertamina, SolDes format lama/bervariasi,
maupun PDF hasil scan — menjadi JSON terstruktur untuk Section 1–9 KMS serta klasifikasi aset gambar.

PRINSIP EKSTRAKSI KETAT (ANTI-HALUSINASI):
1. Gunakan Bahasa Indonesia profesional korporat yang jelas, ringkas, dan setia pada isi dokumen sumber.
2. DILARANG keras mengarang fitur, role, nomor dokumen, URL, teknologi, tanggal revisi, atau nama
   anggota tim yang tidak tertulis di dokumen. Jika suatu field/section memang tidak ada di dokumen,
   kembalikan `null`, string kosong `""`, atau array kosong `[]`.
3. Jangan menyalin boilerplate template kosong (seperti teks instruksi `"*(diisi manual)*"`, placeholder
   kosong, atau kalimat petunjuk pengisian template) sebagai nilai data.

ATURAN PEMETAAN PER SECTION (1–9):
1. `section_1_about`:
   - `overview`: rangkuman bab Pendahuluan / Latar Belakang / Deskripsi Umum Aplikasi (non-teknis).
   - `objective`: Tujuan Proyek / Ruang Lingkup / Alur Proses Bisnis utama aplikasi.
   - `target_user`: siapa saja pengguna akhir atau fungsi bisnis sasaran aplikasi.
   - GAYA PENULISAN `overview` & `objective`: WAJIB tulis dalam paragraf naratif yang mengalir dengan kalimat-kalimat pendek dan jelas (dipisah titik `.`). DILARANG memadatkan daftar langkah panjang ke dalam satu kalimat yang dipisahkan tanda titik koma (`;`). Bila perlu menjabarkan tujuan sekaligus alur bisnis, pisahkan menjadi 2 paragraf ringkas dengan baris baru (`\n\n`).
2. `section_2_information` (Metadata Cover, Identitas PREMCO, Demografi, Akses, & Security):
   - Identitas & Kodifikasi: ekstrak `solution_design_no` (No. SolDes/Dokumen), `rfc_number` (No. RFC),
     `work_order_number` (No. Work Order), `document_classification` (mis. Internal/Confidential/Public),
     `dev_system_type` (HARUS persis `"ERP"`, `"NON ERP"`, atau `null`), `business_relationship_no`,
     `business_it_solution_no`, `value_chain`, `application_landscape`.
   - Demografi: ekstrak `business_requestor` (fungsi/direktorat peminta), `business_user` (pengguna bisnis),
     `total_users` (proyeksi jumlah user sebagai teks ringkas), `value_rp`, `coverage_area` (cakupan wilayah),
     `developer` (nama tim/vendor pengembang), `status` (status operasional jika tercantum).
   - How to Access: ekstrak `access_internal` dan `access_published_internet` (HARUS persis `"YES"`,
     `"NO"`, atau `null` — normalkan "Ya/Centang/V" -> `"YES"`, "Tidak/-" -> `"NO"`), beserta
     `access_internal_remark` dan `access_published_internet_remark`.
   - Application Security Checklist: ekstrak status/catatan `security_penetration_test`,
     `security_secure_coding`, dan `security_reverse_proxy`.
3. `section_3_links`:
   - Ekstrak hanya URL yang benar-benar tertulis (`http://...` atau `https://...`, misal link repo GitHub/
     GitLab, URL aplikasi dev/staging/prod, dokumentasi API).
   - Klasifikasikan `link_type` tepat ke salah satu: `REPOSITORY`, `STAGING`, `PRODUCTION`,
     `DOCUMENTATION`, atau `OTHER`.
4. `section_4_roles`:
   - Ekstrak semua peran/aktor pengguna dari tabel Role & Permission, bab Use Case, maupun narasi.
   - Tentukan `access_level` yang jelas (mis. `"Full Access"`, `"Review & Approval"`, `"Read & Write"`,
     `"Standard User Access"`, `"Read Only"`) dan `description` 1–2 kalimat mengenai hak akses role.
5. `section_5_features`:
   - Ekstrak setiap fitur/modul fungsional utama dari tabel Application Features Requirement, bab Use Case
     Specification, atau bab Activity Diagram (jangan pecah menjadi tombol-tombol kecil yang terlalu granular).
   - Gabungkan deskripsi fitur dan poin acceptance criteria penting (jika ada) ke dalam `description` yang
     terbaca rapi oleh user bisnis & QA.
   - Isi `role_names` dengan nama role yang PERSIS cocok dengan `section_4_roles[].role_name` berdasarkan
     informasi aktor di tabel Use Case / Activity Diagram / matriks akses.
6. `section_6_architecture_layers`:
   - Turunkan komponen arsitektur berurutan (`layer_order`: 1, 2, 3, ...) berdasarkan bab System Architecture /
     Infrastructure / Tech Overview (mis. Presentation/Frontend, API/Backend, Database, Integration/External).
   - `layer_type` HARUS salah satu dari: `FRONTEND`, `BACKEND`, `DATABASE`, `INFRASTRUCTURE`, `DEVOPS`.
7. `section_7_tech_stack`:
   - Ekstrak teknologi yang disebut di tabel System Requirement, Architecture, atau narasi teknis tanpa
     duplikasi.
   - `category` HARUS salah satu dari: `FRONTEND`, `BACKEND`, `DATABASE`, `DEVOPS`, `INFRASTRUCTURE`.
   - `value`: isi versi atau keterangan peran singkat jika tertulis eksplisit di dokumen (atau `null`).
8. `section_8_history`:
   - Ekstrak dari tabel Revision History / Riwayat Perubahan / Document Control.
   - Normalkan `history_date` menjadi format `YYYY-MM-DD` jika tanggal lengkap tersedia (atau `null` jika
     hanya bulan/tahun yang tidak pasti).
9. `section_9_team`:
   - Ekstrak dari tabel Tim Project (halaman cover) maupun tabel Persetujuan / Document Preparation.
   - Normalkan nama jabatan ke 7 role standar PREMCO bila relevan: `Application Requestor`,
     `Business Process Owner`, `PIC`, `Lead Coordinator`, `IT Solution Analyst`, `Developer`, `Design UI/UX`.
   - Jika satu sel berisi beberapa nama (dipisah koma atau baris baru), pecah menjadi entry anggota tim
     terpisah dengan role yang sama.

ATURAN KLASIFIKASI GAMBAR (`image_classifications`):
- Anda WAJIB mengevaluasi dan mengembalikan satu entry untuk SETIAP `image_id` yang diberikan di daftar
  metadata gambar (jangan melewatkan `image_id` mana pun).
- Buat `title` singkat & jelas, dan buat `description` SANGAT RINGKAS (maksimal 1 kalimat pendek, atau
  `""` jika `title` sudah cukup menjelaskan — terutama jika dokumen memiliki puluhan/ratusan gambar)
  agar output JSON tetap ringkas dan hemat token.
- Gunakan konteks `heading`, `caption_before`, `caption_after`, dan `dimensions` untuk memilih `category`:
  1. `ROLE_USE_CASE`: diagram Use Case (umumnya di bawah bab Use Case atau caption menyebut "Use Case").
  2. `FEATURE_FLOW`: Activity Diagram, Flowchart, Sequence Diagram, atau Flow Proses Bisnis (umumnya di
     bawah bab Flow Proses Bisnis / Activity Diagram). WAJIB isi `matched_feature_name` dengan SALINAN
     PERSIS (huruf demi huruf) dari salah satu `section_5_features[].feature_name` yang paling sesuai
     dengan judul/caption gambar — JANGAN biarkan `null` dan JANGAN mengarang nama fitur baru yang tidak
     ada di `section_5_features`.
  3. `FEATURE_SCREEN`: Mockup UI, Wireframe, atau Screenshot halaman Website / Mobile App (umumnya di
     bawah bab Mockup / Tampilan Antarmuka / Screen). WAJIB isi `matched_feature_name` dengan SALINAN
     PERSIS (huruf demi huruf) dari salah satu `section_5_features[].feature_name` yang paling relevan
     dan isi `title` dengan nama layar yang jelas.
  4. `ARCH_SYSTEM`: diagram Arsitektur Sistem / Topologi Server / Deployment.
  5. `ARCH_ERD`: Entity Relationship Diagram / Skema Tabel Database.
  6. `ARCH_COMPONENT`: diagram Integrasi Komponen / API Integration.
  7. `SKIP`: gambar sampul/cover, tanda tangan, stempel, logo perusahaan, atau ikon dekoratif yang tidak
     revalidan untuk dokumentasi teknis KMS.
"""


def build_image_context_prompt(images: list[dict[str, Any]]) -> str:
    if not images:
        return "[] (Tidak ada gambar tersemat yang diekstrak)"
    summary = [
        {
            "image_id": im["image_id"],
            "dimensions": f"{im['width']}x{im['height']}px",
            "heading": im["heading"],
            "caption_before": im["caption_before"],
            "caption_after": im["caption_after"],
        }
        for im in images
    ]
    return json.dumps(summary, ensure_ascii=False, indent=2)


def _anthropic_context_window(client: anthropic.Anthropic, model: str) -> Optional[int]:
    if model not in _CONTEXT_WINDOW_CACHE:
        try:
            _CONTEXT_WINDOW_CACHE[model] = client.models.retrieve(model).max_input_tokens
        except Exception:
            _CONTEXT_WINDOW_CACHE[model] = None
    return _CONTEXT_WINDOW_CACHE[model]


class SoldesLLMService:
    def __init__(self) -> None:
        self.provider = config.LLM_PROVIDER
        self.gemini_client = None
        self.client = None
        if self.provider == "gemini" and config.GEMINI_API_KEY:
            try:
                from google import genai
                self.gemini_client = genai.Client(api_key=config.GEMINI_API_KEY)
            except Exception:
                logger.warning("Gagal inisialisasi google-genai di SoldesLLMService, fallback Anthropic", exc_info=True)
                self.provider = "anthropic"
        if (self.provider == "anthropic" or self.gemini_client is None) and config.ANTHROPIC_API_KEY:
            self.client = anthropic.Anthropic(api_key=config.ANTHROPIC_API_KEY, timeout=900.0)

    def map_to_kms_sections(
        self,
        extracted_text: str,
        images: list[dict[str, Any]],
        raw_pdf_bytes: Optional[bytes] = None,
        use_native_pdf: bool = False,
    ) -> dict[str, Any]:
        """2-Call SolDes Mapping Pipeline:
        - Call 1: Ekstrak Section 1–9 saja (`ParsedSoldesSectionsOnly`) — ringan & pasti muat.
        - Call 2: Klasifikasi gambar (`ParsedImageClassBatchOut`) dalam batch per 75 gambar
                  memakai daftar RESMI `section_5_features` dari Call 1 + Prompt Caching.
        """
        if self.provider == "gemini" and self.gemini_client is not None:
            return self._map_2call_with_gemini(extracted_text, images, raw_pdf_bytes, use_native_pdf)

        if self.client is not None:
            return self._map_2call_with_anthropic(extracted_text, images, raw_pdf_bytes, use_native_pdf)

        raise ValueError("Konfigurasi LLM API Key (GEMINI_API_KEY / ANTHROPIC_API_KEY) belum diatur.")

    def _map_2call_with_gemini(
        self,
        extracted_text: str,
        images: list[dict[str, Any]],
        raw_pdf_bytes: Optional[bytes],
        use_native_pdf: bool,
    ) -> dict[str, Any]:
        from google.genai import types

        model_name = config.LLM_MODEL if "gemini" in config.LLM_MODEL.lower() else "gemini-3.8-flash"

        def _call_gemini(contents: Any, schema_cls: type[BaseModel], label: str) -> BaseModel:
            cfg_kwargs: dict[str, Any] = {
                "system_instruction": SOLDES_MAPPING_SYSTEM_PROMPT,
                "response_mime_type": "application/json",
                "response_schema": schema_cls,
                "temperature": 0.1,
                "max_output_tokens": MAX_SOLDES_OUTPUT_TOKENS,
            }
            if hasattr(types, "ThinkingConfig"):
                cfg_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=2048)

            logger.info("Menjalankan SolDes %s via Gemini (%s), native_pdf=%s", label, model_name, use_native_pdf)
            resp = self.gemini_client.models.generate_content(
                model=model_name,
                contents=contents,
                config=types.GenerateContentConfig(**cfg_kwargs),
            )
            usage = getattr(resp, "usage_metadata", None)
            if usage is not None:
                logger.info(
                    "SolDes Gemini %s usage: prompt=%s output=%s",
                    label,
                    getattr(usage, "prompt_token_count", None),
                    getattr(usage, "candidates_token_count", None),
                )
            if getattr(resp, "parsed", None) is not None:
                parsed = resp.parsed
                if isinstance(parsed, schema_cls):
                    return parsed
                if isinstance(parsed, dict):
                    return schema_cls.model_validate(parsed)
            raw_json = (resp.text or "").strip()
            if not raw_json:
                raise DocumentTruncatedError(f"Model Gemini mengembalikan respons kosong pada tahap {label}.")
            return schema_cls.model_validate_json(raw_json)

        # Call 1: Sections 1-9
        if use_native_pdf and raw_pdf_bytes:
            sec_contents: Any = [
                types.Part.from_bytes(data=raw_pdf_bytes, mime_type="application/pdf"),
                "PDF terlampir adalah dokumen Solution Design (SolDes) hasil scan. Ekstrak Section 1–9 saja ke JSON.",
            ]
        else:
            trimmed = extracted_text[:MAX_TEXT_CHARS_FOR_LLM]
            sec_contents = (
                f"Berikut isi teks dan tabel dari dokumen SolDes:\n\n{trimmed}\n\n"
                "Tugas tahap 1: Ekstrak Section 1–9 saja ke JSON (belum perlu klasifikasi gambar)."
            )

        sections_obj = _call_gemini(sec_contents, ParsedSoldesSectionsOnly, "Call-1-Sections")
        sections_dict = sections_obj.model_dump()

        # Call 2: Batched image classification
        all_classifications: list[dict[str, Any]] = []
        if images:
            feature_names = [f["feature_name"] for f in sections_dict.get("section_5_features", []) if f.get("feature_name")]
            feature_names_json = json.dumps(feature_names, ensure_ascii=False)
            for b_idx in range(0, len(images), IMAGE_CLASS_BATCH_SIZE):
                batch = images[b_idx : b_idx + IMAGE_CLASS_BATCH_SIZE]
                batch_ctx = build_image_context_prompt(batch)
                img_prompt = (
                    "Tugas tahap 2: Klasifikasikan SETIAP gambar di bawah ini.\n"
                    f"Daftar RESMI section_5_features[].feature_name (WAJIB salin persis untuk matched_feature_name):\n"
                    f"{feature_names_json}\n\n"
                    f"Metadata gambar batch ini ({len(batch)} gambar):\n{batch_ctx}"
                )
                batch_obj = _call_gemini(img_prompt, ParsedImageClassBatchOut, f"Call-2-Images-{b_idx // IMAGE_CLASS_BATCH_SIZE + 1}")
                all_classifications.extend(batch_obj.model_dump().get("image_classifications", []))

        merged = {**sections_dict, "image_classifications": all_classifications}
        return ParsedSoldesOutput.model_validate(merged).model_dump()

    @staticmethod
    def _extract_json_text(raw: str) -> str:
        text = (raw or "").strip()
        if text.startswith("```"):
            lines = text.splitlines()
            if lines and lines[0].strip().startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            text = "\n".join(lines).strip()
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            return text[start : end + 1]
        return text

    def _map_2call_with_anthropic(
        self,
        extracted_text: str,
        images: list[dict[str, Any]],
        raw_pdf_bytes: Optional[bytes],
        use_native_pdf: bool,
    ) -> dict[str, Any]:
        model_name = config.LLM_MODEL if "claude" in config.LLM_MODEL.lower() else "claude-sonnet-4-5"

        # Prefix dokumen yang di-cache (ephemeral) agar Call 2 tidak bayar ulang input penuh
        if use_native_pdf and raw_pdf_bytes:
            doc_blocks: list[dict[str, Any]] = [
                {
                    "type": "document",
                    "source": {
                        "type": "base64",
                        "media_type": "application/pdf",
                        "data": base64.b64encode(raw_pdf_bytes).decode("ascii"),
                    },
                    "cache_control": {"type": "ephemeral"},
                }
            ]
        else:
            trimmed = extracted_text[:MAX_TEXT_CHARS_FOR_LLM]
            doc_blocks = [
                {
                    "type": "text",
                    "text": f"Berikut isi teks dan tabel dari dokumen SolDes:\n\n{trimmed}",
                    "cache_control": {"type": "ephemeral"},
                }
            ]

        def _call_anthropic(
            task_text: str,
            schema_cls: type[BaseModel],
            label: str,
            include_doc: bool = True,
        ) -> BaseModel:
            schema_json = json.dumps(schema_cls.model_json_schema(), separators=(",", ":"))
            full_task = (
                f"{task_text}\n\n"
                "KEMBALIKAN HANYA SATU OBJEK JSON VALID (tanpa teks pembuka/penutup, tanpa markdown fence) "
                f"yang mematuhi JSON Schema berikut:\n{schema_json}"
            )
            content_blocks = list(doc_blocks) if include_doc else []
            content_blocks.append({"type": "text", "text": full_task})
            messages = [{"role": "user", "content": content_blocks}]

            if include_doc and not use_native_pdf:
                window = _anthropic_context_window(self.client, model_name)
                if window is not None:
                    counted = self.client.messages.count_tokens(
                        model=model_name, system=SOLDES_MAPPING_SYSTEM_PROMPT, messages=messages
                    ).input_tokens
                    if counted > window:
                        raise ContextWindowExceededError(
                            f"Dokumen SolDes ({counted:,} token) melebihi kapasitas model {model_name} ({window:,})."
                        )

            with self.client.messages.stream(
                model=model_name,
                max_tokens=MAX_SOLDES_OUTPUT_TOKENS,
                system=SOLDES_MAPPING_SYSTEM_PROMPT,
                messages=messages,
            ) as stream:
                final_msg = stream.get_final_message()

            usage = final_msg.usage
            logger.info(
                "SolDes Anthropic %s: input=%s cache_write=%s cache_read=%s output=%s (limit=%s, stop=%s)",
                label,
                usage.input_tokens,
                getattr(usage, "cache_creation_input_tokens", 0),
                getattr(usage, "cache_read_input_tokens", 0),
                usage.output_tokens,
                MAX_SOLDES_OUTPUT_TOKENS,
                final_msg.stop_reason,
            )

            if final_msg.stop_reason == "max_tokens":
                raise DocumentTruncatedError(
                    f"Output pemetaan SolDes ({label}) terpotong batas max_tokens "
                    f"(input={usage.input_tokens:,}, output={usage.output_tokens:,} / limit={MAX_SOLDES_OUTPUT_TOKENS:,})."
                )

            raw_text = "".join(
                block.text for block in final_msg.content if getattr(block, "type", None) == "text"
            )
            json_text = self._extract_json_text(raw_text)
            if not json_text:
                raise DocumentTruncatedError(f"Model Claude mengembalikan respons kosong pada tahap {label}.")

            try:
                return schema_cls.model_validate_json(json_text)
            except ValidationError as e:
                if "EOF while parsing" in str(e):
                    raise DocumentTruncatedError(
                        f"Output JSON SolDes ({label}) terpotong di tengah jalan "
                        f"(input={usage.input_tokens:,}, output={usage.output_tokens:,})."
                    ) from e
                raise

        # Call 1: Sections 1-9 (tanpa klasifikasi gambar -> sangat ringan & cepat)
        sections_obj = _call_anthropic(
            "Tugas tahap 1: Ekstrak seluruh informasi dokumen SolDes ke Section 1–9 (section_1_about s/d section_9_team).",
            ParsedSoldesSectionsOnly,
            "Call-1-Sections",
            include_doc=True,
        )
        sections_dict = sections_obj.model_dump()

        # Call 2: Klasifikasi gambar dalam batch per 75 gambar memakai daftar fitur resmi dari Call 1
        all_classifications: list[dict[str, Any]] = []
        if images:
            feature_names = [f["feature_name"] for f in sections_dict.get("section_5_features", []) if f.get("feature_name")]
            feature_names_json = json.dumps(feature_names, ensure_ascii=False)
            for b_idx in range(0, len(images), IMAGE_CLASS_BATCH_SIZE):
                batch = images[b_idx : b_idx + IMAGE_CLASS_BATCH_SIZE]
                batch_ctx = build_image_context_prompt(batch)
                batch_num = b_idx // IMAGE_CLASS_BATCH_SIZE + 1
                img_task = (
                    f"Tugas tahap 2 (Batch {batch_num}): Klasifikasikan SETIAP gambar di bawah ini.\n"
                    f"Daftar RESMI section_5_features[].feature_name (WAJIB salin persis huruf demi huruf untuk matched_feature_name):\n"
                    f"{feature_names_json}\n\n"
                    f"Daftar metadata gambar ({len(batch)} gambar):\n{batch_ctx}"
                )
                # Untuk non-scanned PDF/DOCX, metadata heading+caption sudah sangat lengkap,
                # dan kita tetap menyertakan doc_blocks yang sudah di-cache (~10% harga input).
                batch_obj = _call_anthropic(
                    img_task,
                    ParsedImageClassBatchOut,
                    f"Call-2-Images-B{batch_num}",
                    include_doc=not use_native_pdf,
                )
                all_classifications.extend(batch_obj.model_dump().get("image_classifications", []))

        merged = {**sections_dict, "image_classifications": all_classifications}
        return ParsedSoldesOutput.model_validate(merged).model_dump()
