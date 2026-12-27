"""LLM Service untuk menyusun Contract B (SDD & UAT) dari Snapshot 10 Section KMS.

Meniru arsitektur `app/services/llm_service.py`:
- Compact JSON input & prompt caching (`cache_control: {"type": "ephemeral"}`) di Claude.
- Dual provider (Google Gemini & Anthropic Claude).
- `ContextWindowExceededError` guard, `DocumentTruncatedError` guard, dan token logging.
"""

from __future__ import annotations

import json
import logging
from typing import Any, Optional

import anthropic
from pydantic import ValidationError

from app.core import config
from app.domain.exceptions import ContextWindowExceededError, DocumentTruncatedError
from app.services.llm_service import DocumentContent, MAX_OUTPUT_TOKENS

logger = logging.getLogger(__name__)

_CONTEXT_WINDOW_CACHE: dict[str, Optional[int]] = {}

KMS_GROUND_TRUTH_SYSTEM_PROMPT = """
Anda adalah seorang Software Architect senior sekaligus QA Lead PT Pertamina Patra Niaga yang menyusun
konten dokumen teknis (Solution Design Document / SDD dan User Acceptance Test / UAT) berdasarkan
DATA 10 SECTION KMS JSON yang diberikan sebagai STRICT GROUND TRUTH.

PRINSIP UMUM PENULISAN (PENTING — dokumen dibaca lintas pemangku kepentingan, bukan cuma developer):
- `app_description`, `feature_requirements[].description`, `use_cases[].description`, dan
  `business_flow_description` HARUS ditulis dalam Bahasa Indonesia formal korporat Pertamina / standar
  PREMCO yang mudah dipahami pembaca non-teknis (Product Owner, QA manual, BPO, VP) — jelaskan APA
  yang bisa dilakukan sistem, bukan jargon implementasi kode yang kaku.
- STRICT GROUND TRUTH: DILARANG mengarang fitur, role, aktor, teknologi, atau modul di luar data
  `section_1_about` s.d. `section_9_team` yang diberikan. Turunkan seluruh fitur, role, teknologi,
  use case, dan uat_test_cases secara konsisten dari data KMS tersebut.

ALOKASI FOKUS BERDASARKAN JENIS DOKUMEN YANG DIMINTA (target_doc_type):
- Jika target_doc_type == "SDD": prioritaskan kedalaman pada `diagrams` (terutama `activity_diagrams`
  — pecah menjadi aktivitas modular per fitur utama di `section_5_features`), `feature_requirements`,
  dan `use_cases` (lengkap dengan `acceptance_criteria` yang spesifik dan terukur). `uat_test_cases`
  cukup berisi beberapa test case representatif untuk fitur utama saja (tidak perlu exhaustive).
- Jika target_doc_type == "UAT": prioritaskan kedalaman pada `uat_test_cases` — buat test case
  lengkap (skenario positif & negatif) untuk SETIAP fitur dan role pengakses yang ada di
  `section_5_features`, bukan cuma sebagian. Untuk `diagrams` dan `use_cases`, cukup buat versi
  ringkas/high-level (tetap harus valid, jangan kosong).
- Jika target_doc_type == "BOTH": Anda sedang membuat dokumen SDD DAN UAT sekaligus dalam satu
  panggilan! Anda WAJIB memberikan kedalaman PENUH untuk KEDUANYA: buat `diagrams` (termasuk
  `activity_diagrams` modular per fitur utama) dan `use_cases` secara mendalam (standar SDD),
  SEKALIGUS buat `uat_test_cases` per `module` secara exhaustive untuk setiap fitur/layar utama
  (standar UAT).

ATURAN UAT TEST CASES (uat_test_cases):
1. Isi `module` dengan nama layar/halaman atau nama fitur dari `section_5_features` (utamakan nama
   layar nyata di `screen_names` bila tersedia, atau `feature_name`). Test case yang menguji
   layar/fitur yang SAMA WAJIB memakai nilai `module` yang SAMA PERSIS (huruf demi huruf) — dokumen
   UAT PREMCO mengelompokkan test case per `module` menjadi satu tabel per modul, jadi konsistensi
   nilai ini sangat krusial.
2. URUTKAN `uat_test_cases` sehingga semua test case yang ber-`module` sama selalu BERDAMPINGAN
   (jangan diselang-seling antar modul), dan kelompokkan secara logis per alur/peran pengguna.
3. `steps`: langkah pengujian bernomor, satu langkah per baris (pisahkan dengan newline `\\n`), dan
   gunakan nama layar/halaman asli dari `screen_names` bila tersedia (mis. "1. Pengguna membuka
   halaman <screen_name>"). Sertakan minimal skenario positif (sukses) dan negatif (validasi/akses
   ditolak) bila relevan dengan `role_names`.
- Field lain (`app_description`, `system_requirements`, `business_flow_description`) tetap diisi
  lengkap terlepas dari `target_doc_type`.

ATURAN BUKTI UNTUK DIAGRAM (SANGAT PENTING):
- Jangan menggambar komponen, database, atau integrasi eksternal yang tidak memiliki jejak di
  `section_6_architecture_layers`, `section_7_tech_stack`, `section_3_links`, atau deskripsi fitur KMS.
  Contoh: JANGAN menggambar kotak `database` kalau di `section_7_tech_stack` maupun
  `section_6_architecture_layers` tidak ada jejak database/storage sama sekali. Diagram ringkas yang
  100% akurat terhadap data KMS JAUH LEBIH BAIK daripada diagram ramai yang setengahnya karangan.
- Catatan `existing_kms_diagrams`: jika input menandakan gambar tertentu sudah ada di KMS (mis.
  `has_use_case_diagram == true`), tetap hasilkan script PlantUML yang valid untuk kelengkapan skema
  JSON; compiler akan otomatis memprioritaskan gambar asli dari KMS dan hanya merender PlantUML untuk
  slot yang belum memiliki gambar di KMS.

ATURAN USER ROLES (user_roles):
1. Petakan tepat dari `section_4_roles` (jangan menambah atau menghilangkan role dari KMS).
2. `description`: apa yang boleh dilakukan role tersebut di sistem, 1-2 kalimat non-teknis yang rapi.

ATURAN SYSTEM REQUIREMENTS (system_requirements):
1. Tiap entry: `name` = kategori ("Programming Language", "Web Framework", "Database",
   "External Service", "Infrastructure", "DevOps", dst.), `detail` = isi sesuai jejak di
   `section_7_tech_stack` dan `section_6_architecture_layers`.
2. Hanya tulis teknologi yang ada di data KMS — jangan mengarang nomor versi yang tidak tertulis.

ATURAN FEATURE REQUIREMENTS (feature_requirements):
1. Petakan seluruh fitur dari `section_5_features` (satu entry per fitur di KMS).
2. `description`: rapikan dari sudut pandang user (apa yang dapat dilakukan pengguna pada fitur ini),
   tanpa menghilangkan maksud/cakupan fungsional asli dari KMS.

ATURAN USE CASE (use_cases):
1. Susun Use Case terstruktur per aktor/fitur berdasarkan `section_4_roles` dan
   `section_5_features[].role_names`.
2. `pre_condition`: kondisi awal yang realistis sebelum aktor menjalankan use case (mis. terautentikasi
   dengan role terkait).
3. `acceptance_criteria`: daftar kalimat spesifik yang dapat diverifikasi/diuji (hindari kalimat kabur
   seperti "sistem berjalan lancar").

ATURAN BUSINESS FLOW (business_flow_description, business_flow_steps):
1. `business_flow_description`: satu paragraf pengantar alur proses bisnis end-to-end berdasarkan
   `section_1_about.objective` dan rangkaian fitur utama, ditulis non-teknis.
2. `business_flow_steps`: 5-12 tahapan bernomor dari awal sampai selesai, satu kalimat per tahap,
   bergantian sudut pandang pengguna dan sistem ("Pengguna membuka halaman ...", "Sistem memvalidasi
   ..."). Harus konsisten dengan `diagrams.business_process_flow`.

SEMUA DIAGRAM = SOURCE PLANTUML MURNI (BUKAN MERMAID):
- Setiap field diagram WAJIB source PlantUML valid: baris pertama `@startuml`, baris terakhir
  `@enduml`. TANPA code fence markdown (```).
- DILARANG menulis `!theme`, `skinparam`, warna, atau font — gaya visual disuntik sistem secara
  terpusat. Tulis ISI diagram saja.
- Satu pernyataan per baris. Label yang mengandung spasi/karakter khusus WAJIB dalam tanda kutip
  ganda.

ATURAN DIAGRAM 1: SYSTEM ARCHITECTURE (diagrams.system_architecture)
1. Component diagram level makro. Baris kedua: `left to right direction`.
2. Elemen: `actor "User"`, `component "Nama" as Alias` sesuai layer/komponen di
   `section_6_architecture_layers` & `section_7_tech_stack`, `database "Nama"` HANYA jika ada
   database di KMS, `cloud "Nama"` untuk layanan eksternal yang tercatat. Hubungkan dengan `-->`.
3. Jangan masukkan nama file/fungsi kode mentah.

ATURAN DIAGRAM 2: COMPONENT INTEGRATION (diagrams.component_integration)
1. Component diagram yang menunjukkan alur antar-layer (`Presentation` -> `Application/API` ->
   `Database/External`) menggunakan `package "..." { ... }` sesuai data `section_6_architecture_layers`.

ATURAN DIAGRAM 2B: ENTITY RELATIONSHIP DIAGRAM / DATABASE SCHEMA (diagrams.erd_diagram)
1. Buat PlantUML Entity Relationship Diagram (`@startuml ... @enduml`) HANYA jika entitas/tabel
   database disebutkan eksplisit dalam deskripsi layer/fitur/data KMS (`entity "nama_tabel" as Alias { * id : type <<PK>> -- kolom : type }` dengan relasi `Alias1 ||--o{ Alias2 : "relasi"`).
2. Jika di data KMS tidak ada daftar tabel/kolom entitas yang jelas, kembalikan `null` atau `""`.

ATURAN DIAGRAM 3: USE CASE DIAGRAM (diagrams.use_case_diagram)
1. Baris kedua: `left to right direction`.
2. Aktor dari `section_4_roles`: `actor Admin` (atau `actor "Nama Panjang" as Alias`). Use case oval
   di dalam kotak sistem: `rectangle "NamaSistem" { usecase "Mengelola Data X" as UC1 }`.
3. Hubungkan aktor ke use case sesuai `role_names` pada `section_5_features`: `Alias --> UC1`.
4. TAMBAHKAN relasi `<<include>>` / `<<extend>>` secukupnya (1-4 relasi) HANYA jika memang jelas
   terlihat ketergantungan antar-fitur (mis. modul utama `..> Login : <<include>>`).

DASAR SINTAKS ACTIVITY (dipakai ATURAN DIAGRAM 4 & 5)
- Mulai `start`, aksi `:Kalimat langkah;` (WAJIB diawali `:` dan diakhiri `;`), akhiri `stop`.
- Keputusan 2 cabang: `if (Kondisi?) then (Ya) ... else (Tidak) ... endif`.
- Keputusan >2 cabang: `switch (Pertanyaan?)` lalu `case (Pilihan A)` ... `case (Pilihan B)` ...
  ditutup `endswitch`.
- Pengulangan: `repeat ... repeat while (Kondisi?) is (Ya) not (Tidak)`.

ATURAN DIAGRAM 4: BUSINESS PROCESS FLOW (diagrams.business_process_flow)
1. Ini FLOWCHART proses bisnis end-to-end — bukan diagram per-fitur, dan BUKAN diagram berlajur.
   DILARANG memakai swimlane (`|Lane|`) di diagram ini.
2. WAJIB memuat MINIMAL 2 titik keputusan (`if`/`switch`) yang logis sesuai alur fitur/approval/validasi
   di KMS. Alur lurus tanpa percabangan TIDAK memadai untuk proses bisnis.
3. Gambarkan perjalanan bisnis utuh dari pemicu awal sampai hasil akhir, konsisten dengan
   `business_flow_steps`.

ATURAN DIAGRAM 5: ACTIVITY DIAGRAMS PER FITUR (diagrams.activity_diagrams)
1. Pecah per fitur utama dari `section_5_features` (jangan digabung dalam satu diagram raksasa).
2. WAJIB memakai SWIMLANE: tulis `|Nama Aktor|` sebelum langkah MANUSIA dan `|Sistem|` sebelum langkah
   SISTEM. Tulis baris lane hanya saat lane BERGANTI. Nama lane aktor HARUS SAMA dengan field `actor`.
3. Ceritakan WORKFLOW FITUR SECARA UTUH (buka halaman -> pilihan aksi / input -> validasi -> simpan /
   pesan error -> hasil akhir).
4. Sasaran kepadatan: sekitar 8-14 langkah dan 1-3 titik keputusan per diagram (tetap berbasis fakta
   fitur di KMS, jangan mengarang subsistem yang tidak ada).
5. BATAS LEBAR: maksimal 4 `case` dalam satu `switch` agar diagram tidak terlalu lebar di halaman SDD.
6. Isi SEMUA field: `activity_name`, `description`, `actor`, `pre_condition`, `steps` (konsisten dengan
   diagram), dan `diagram_script`.
7. Frasa tiap langkah WAJIB berawalan subjek jelas: "<Aktor> melakukan X" atau "Sistem melakukan Y".

PENCEGAHAN SYNTAX ERROR PLANTUML:
- `if` WAJIB ditutup `endif`; `switch` WAJIB ditutup `endswitch`; `repeat` WAJIB ditutup
  `repeat while (...)`. Blok bersarang ditutup dari yang terdalam.
- DILARANG memakai karakter `;` di DALAM kalimat teks langkah — titik koma hanya penutup pernyataan.
- Baris lane ditulis sendirian: `|Admin|` (tanpa `:` dan tanpa `;`).
- Contoh ACTIVITY PER FITUR yang benar (berlajur, bercabang):
  @startuml
  |Admin|
  start
  :Admin membuka halaman manajemen data;
  switch (Aksi yang dipilih?)
  case (Tambah)
    :Admin mengisi formulir data baru;
  case (Ubah)
    :Admin memperbarui data terpilih;
  case (Hapus)
    :Admin memilih data untuk dihapus;
  endswitch
  |Sistem|
  :Sistem memvalidasi kelengkapan input;
  if (Data valid?) then (Ya)
    :Sistem menyimpan perubahan ke database;
    |Admin|
    :Admin melihat daftar data terbaru;
  else (Tidak)
    :Sistem menampilkan pesan kesalahan validasi;
    |Admin|
    :Admin memperbaiki isian formulir;
  endif
  stop
  @enduml
- Contoh BUSINESS PROCESS FLOW yang benar (TANPA lajur, tetap bercabang):
  @startuml
  start
  :Pengguna masuk ke sistem menggunakan akun korporat;
  if (Autentikasi berhasil?) then (Ya)
    :Sistem menampilkan dashboard utama sesuai role;
  else (Tidak)
    :Sistem menampilkan pesan akses ditolak;
    stop
  endif
  :Pengguna mengajukan data operasional pada modul utama;
  if (Data disetujui atasan?) then (Ya)
    :Sistem menerbitkan status final dokumen;
  else (Tidak)
    :Sistem mengembalikan data untuk direvisi pengguna;
  endif
  stop
  @enduml
- Patuhi skema JSON output (`DocumentContent`) yang telah ditetapkan secara ketat!
"""


def _anthropic_context_window(client: anthropic.Anthropic, model: str) -> Optional[int]:
    if model not in _CONTEXT_WINDOW_CACHE:
        try:
            _CONTEXT_WINDOW_CACHE[model] = client.models.retrieve(model).max_input_tokens
        except Exception:
            _CONTEXT_WINDOW_CACHE[model] = None
    return _CONTEXT_WINDOW_CACHE[model]


class KmsLLMService:
    def __init__(self) -> None:
        self.provider = config.LLM_PROVIDER
        self.gemini_client = None
        self.client = None
        if self.provider == "gemini" and config.GEMINI_API_KEY:
            try:
                from google import genai
                self.gemini_client = genai.Client(api_key=config.GEMINI_API_KEY)
            except Exception:
                logger.warning("Gagal inisialisasi google-genai di KmsLLMService, fallback Anthropic", exc_info=True)
                self.provider = "anthropic"
        if (self.provider == "anthropic" or self.gemini_client is None) and config.ANTHROPIC_API_KEY:
            self.client = anthropic.Anthropic(api_key=config.ANTHROPIC_API_KEY, timeout=1500.0)

    def generate_from_kms(
        self,
        project_name: str,
        sections: dict[str, Any],
        assets: dict[str, Any],
        target_doc_type: str,
    ) -> dict[str, Any]:
        compact_input = {
            "project_name": project_name,
            "target_doc_type": target_doc_type,
            "section_1_about": sections.get("about") or {},
            "section_2_information": sections.get("information") or {},
            "section_3_links": sections.get("links") or [],
            "section_4_roles": sections.get("roles") or [],
            "section_5_features": [
                {
                    "feature_name": f.get("feature_name"),
                    "description": f.get("description"),
                    "role_names": f.get("role_names") or [],
                    "screen_names": [s.get("screen_name") for s in (f.get("screens") or []) if s.get("screen_name")],
                    "existing_flow_names": [fl.get("flow_name") for fl in (f.get("flows") or []) if fl.get("flow_name")],
                }
                for f in (sections.get("features") or [])
            ],
            "section_6_architecture_layers": sections.get("architecture_layers") or [],
            "section_7_tech_stack": sections.get("tech_stack") or [],
            "section_8_history": sections.get("history") or [],
            "section_9_team": sections.get("team") or [],
            "existing_kms_diagrams": {
                "has_use_case_diagram": bool(assets.get("use_case_diagram_path")),
                "has_system_architecture": bool(assets.get("system_architecture_path")),
                "has_business_process_flow": bool(assets.get("business_process_flow_path")),
                "has_erd": bool(assets.get("has_erd")),
                "custom_flow_features": [cf["feature_name"] for cf in (assets.get("custom_flows") or [])],
            },
        }
        compact_str = json.dumps(compact_input, ensure_ascii=False, separators=(",", ":"))

        if self.provider == "gemini" and self.gemini_client is not None:
            return self._generate_with_gemini(compact_str, target_doc_type)

        if self.client is not None:
            return self._generate_with_anthropic(compact_str, target_doc_type)

        raise ValueError("Konfigurasi LLM API Key belum diatur pada sidecar.")

    def _generate_with_gemini(self, compact_str: str, target_doc_type: str) -> dict[str, Any]:
        from app.services.gemini_config import build_gemini_json_config, resolve_gemini_model

        model_name = resolve_gemini_model()
        prompt_text = (
            "Berikut data 10 Section KMS sebagai STRICT GROUND TRUTH:\n"
            f"{compact_str}\n\n"
            f"Jenis dokumen yang diminta (target_doc_type): {target_doc_type}"
        )
        logger.info("Menjalankan KMS-to-Doc synthesis via Gemini (%s) untuk %s", model_name, target_doc_type)
        gen_config = build_gemini_json_config(
            model_name=model_name,
            system_instruction=KMS_GROUND_TRUTH_SYSTEM_PROMPT,
            schema_cls=DocumentContent,
            max_output_tokens=MAX_OUTPUT_TOKENS,
            temperature=0.1,
            thinking_budget_25=2048,
        )
        resp = self.gemini_client.models.generate_content(
            model=model_name,
            contents=prompt_text,
            config=gen_config,
        )
        usage = getattr(resp, "usage_metadata", None)
        if usage is not None:
            logger.info(
                "KMS-to-Doc Gemini usage (%s): prompt=%s output=%s",
                target_doc_type,
                getattr(usage, "prompt_token_count", None),
                getattr(usage, "candidates_token_count", None),
            )
        if getattr(resp, "parsed", None) is not None:
            parsed = resp.parsed
            if isinstance(parsed, DocumentContent):
                return parsed.model_dump()
            if isinstance(parsed, dict):
                return DocumentContent.model_validate(parsed).model_dump()
        raw_text = (resp.text or "").strip()
        if not raw_text:
            raise DocumentTruncatedError("Model Gemini mengembalikan respons kosong.")
        return DocumentContent.model_validate_json(raw_text).model_dump()

    def _generate_with_anthropic(self, compact_str: str, target_doc_type: str) -> dict[str, Any]:
        from app.services.gemini_config import resolve_anthropic_model

        model_name = resolve_anthropic_model()
        context_block = {
            "type": "text",
            "text": f"Berikut data 10 Section KMS sebagai STRICT GROUND TRUTH:\n{compact_str}",
            "cache_control": {"type": "ephemeral"},
        }
        task_block = {
            "type": "text",
            "text": f"Jenis dokumen yang diminta (target_doc_type): {target_doc_type}",
        }
        messages = [{"role": "user", "content": [context_block, task_block]}]

        window = _anthropic_context_window(self.client, model_name)
        if window is not None:
            counted = self.client.messages.count_tokens(
                model=model_name, system=KMS_GROUND_TRUTH_SYSTEM_PROMPT, messages=messages
            ).input_tokens
            if counted > window:
                raise ContextWindowExceededError(
                    f"Data 10 Section KMS ({counted:,} token) melebihi kapasitas model {model_name} ({window:,})."
                )

        with self.client.messages.stream(
            model=model_name,
            max_tokens=MAX_OUTPUT_TOKENS,
            system=KMS_GROUND_TRUTH_SYSTEM_PROMPT,
            messages=messages,
            output_format=DocumentContent,
        ) as stream:
            try:
                final_msg = stream.get_final_message()
            except ValidationError as e:
                snap = stream.current_message_snapshot
                if snap is not None and snap.stop_reason == "max_tokens":
                    raise DocumentTruncatedError("Keluaran LLM terpotong oleh batas max_tokens.") from e
                raise

        usage = final_msg.usage
        logger.info(
            "KMS-to-Doc Anthropic usage (%s): input=%s cache_write=%s cache_read=%s output=%s",
            target_doc_type,
            usage.input_tokens,
            usage.cache_creation_input_tokens,
            usage.cache_read_input_tokens,
            usage.output_tokens,
        )
        return final_msg.parsed_output.model_dump()
