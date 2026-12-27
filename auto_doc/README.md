# Auto-Document Generator Sidecar (`auto_doc/`)

Service sidecar **Python FastAPI** di dalam monorepo **KMS Pertamina** yang bertugas membaca source code, mengekstrak dokumen SolDes (`.pdf`/`.docx`), merender diagram UML/BPMN 2.0 secara lokal, dan mengompilasi dokumen **Solution Design Document (SDD)** serta **User Acceptance Test (UAT)** berformat `.docx` sesuai standar **PREMCO**.

> **Catatan Dokumentasi:** Dokumen ini fokus pada setup dan operasional sidecar. Detail arsitektur internal, kontrak JSON (`Contract A`, `Contract B`, `DocumentMetadata`), strategi dual-LLM, dan renderer diagram tersedia di [`ARCHITECTURE.md`](ARCHITECTURE.md) serta runbook integrasi KMS di [`../.agents/skills/kms-auto-doc-generator/SKILL.md`](../.agents/skills/kms-auto-doc-generator/SKILL.md).

---

## Peran dalam Ekosistem KMS

```text
KMS Frontend (Nuxt / Vue 3)
        │
        ▼
KMS Backend (Node.js / Express + Prisma MySQL)
        │  AUTO_DOC_SERVICE_URL="http://127.0.0.1:8000"
        ▼
auto_doc/ (Python FastAPI Sidecar — Port 8000)
```

Sidecar ini **tidak** memiliki UI frontend sendiri di dalam monorepo KMS dan dijalankan sebagai service terpisah pada port `8000`.

---

## 3 Pipeline Utama

```text
1. Source Code -> SDD / UAT / BOTH + Contract B + .drawio.zip
   GitHub / ZIP ─► Tree-sitter (0 LLM) ─► Contract A ─► LLM (Claude/Gemini)
                ─► Contract B ─► PlantUML / BPMN 2.0 + Pandoc ─► .docx + .drawio.zip

2. SolDes Import -> Preview 10 Section KMS + Ekstraksi Gambar
   .pdf / .docx ─► pymupdf / pdfplumber / python-docx (0 LLM)
                ─► 2-Call LLM Mapping + Image Classification ─► SQLite Staging

3. KMS 10 Sections -> Pure PREMCO SDD / UAT .docx Export
   Snapshot KMS ─► Asset Materialization (termasuk mockup screens)
                ─► AI_ENRICHED (1x LLM) atau DIRECT_EXPORT (0 LLM, SDD only)
                ─► Pandoc + Logo Pertamina ─► .docx
```

---

## Struktur Folder

```text
auto_doc/
├── app/
│   ├── main.py                      # Entrypoint FastAPI (register routers, init SQLite, reaper, TTL purge)
│   ├── api/                         # Endpoint HTTP & skema request Pydantic
│   │   ├── deps.py                  # Dependency auth (mode dev anonymous / opsional Supabase JWT)
│   │   ├── routes_document.py       # Pipeline Source-to-Doc (SDD, UAT, BOTH, jobs, download, diagrams)
│   │   ├── routes_soldes.py         # Pipeline SolDes Import & KMS 10-Section Export
│   │   ├── routes_ingestion.py      # Endpoint ingest GitHub/ZIP
│   │   ├── routes_template.py       # Upload & manajemen custom template (V2)
│   │   ├── routes_auth.py           # OAuth GitHub (opsional / legacy standalone)
│   │   ├── schemas.py
│   │   ├── schemas_document.py
│   │   └── schemas_soldes.py
│   ├── core/
│   │   └── config.py                # Pembacaan .env & pemilihan provider LLM default
│   ├── diagram/
│   │   ├── activity_render.py       # Renderer BPMN 2.0 vertical swimlane (PNG + .drawio)
│   │   ├── ir/                      # Intermediate Representation (activity, architecture, component, usecase)
│   │   └── renderer/plantuml/       # Konverter IR -> PlantUML
│   ├── domain/                      # Model murni, port (SourceProvider), dan exception domain
│   ├── ingestion/                   # Filter file, manifest, provider GitHub tarball & ZIP
│   ├── services/                    # Inti logika bisnis & orkestrasi pipeline
│   │   ├── ingestion_service.py     # Tahap 1: Ingest source code -> Workspace
│   │   ├── parser_service.py        # Tahap 1: Tree-sitter -> Contract A
│   │   ├── llm_service.py           # Tahap 2: Contract A -> Contract B (Claude / Gemini)
│   │   ├── compiler_service.py      # Tahap 3: Contract B -> diagram PNG + Pandoc .docx
│   │   ├── job_store.py             # SQLite job store untuk dokumen & .drawio.zip
│   │   ├── soldes_extractor_service.py  # Ekstraksi deterministik .pdf/.docx (0 LLM)
│   │   ├── soldes_llm_service.py    # 2-call LLM mapping + klasifikasi gambar SolDes
│   │   ├── soldes_parser_service.py # Orkestrator pipeline SolDes Import
│   │   ├── soldes_job_store.py      # SQLite staging store untuk hasil parse SolDes (TTL 1 jam)
│   │   ├── kms_asset_service.py     # Materialisasi aset gambar/diagram dari 10 Section KMS
│   │   ├── kms_llm_service.py       # Ground-truth LLM enrichment dari snapshot KMS
│   │   ├── kms_to_doc_service.py    # Orkestrator KMS 10-Section Export
│   │   ├── reference_synthesis_service.py  # Generator reference.docx Pandoc
│   │   ├── template_*_service.py    # Adaptasi & kompilasi custom template .docx (V2)
│   │   ├── llm_mapping_service.py   # Pemetaan bab template custom via LLM
│   │   ├── auth_service.py          # Verifikasi principal / JWT opsional
│   │   └── github_oauth_service.py  # OAuth GitHub opsional
│   └── templates/                   # Template Jinja2 (*.md) & kerangka tampilan reference.docx
│       ├── reference.docx           # WAJIB ikut repo (pengecualian di .gitignore)
│       ├── sdd_premco_template.md
│       ├── sdd_template.md
│       ├── uat_premco_template.md
│       └── uat_template.md
├── tools/
│   └── plantuml.jar                 # Binary lokal PlantUML (~27 MB, di-gitignore)
├── data/                            # Dibuat otomatis saat runtime: jobs.db & staging (di-gitignore)
├── requirements.txt                 # Daftar dependency Python
├── .env.example                     # Template konfigurasi environment
├── .gitignore
├── README.md                        # Panduan setup & daftar endpoint (dokumen ini)
└── ARCHITECTURE.md                  # Kontrak data, dual-LLM, renderer, & batasan teknis
```

---

## Prasyarat Sistem

| Komponen | Kebutuhan | Keterangan |
|---|---|---|
| **Python** | `3.11+` | Runtime FastAPI & parser Tree-sitter |
| **Java (JRE)** | `17+` di `PATH` | Wajib untuk menjalankan `tools/plantuml.jar` secara lokal |
| **Pandoc** | Terbaru (di `PATH` atau via `pypandoc`) | Wajib untuk kompilasi Markdown → `.docx` |
| **API Key LLM** | Anthropic **atau** Google Gemini | Minimal salah satu terisi di `.env` |

---

## Setup Lokal

Jalankan perintah berikut dari folder `auto_doc/`:

```powershell
cd auto_doc

# 1. Buat & aktifkan virtual environment
python -m venv venv
.\venv\Scripts\activate
# macOS/Linux: source venv/bin/activate

# 2. Install dependency Python
pip install -r requirements.txt

# 3. Pastikan Pandoc tersedia (lewati jika sudah terpasang di sistem)
python -c "import pypandoc; pypandoc.download_pandoc()"

# 4. Pastikan tools/plantuml.jar tersedia
# Unduh jika belum ada: https://github.com/plantuml/plantuml/releases
# Simpan sebagai auto_doc/tools/plantuml.jar

# 5. Siapkan konfigurasi environment
copy .env.example .env
# Isi minimal ANTHROPIC_API_KEY atau GEMINI_API_KEY di .env
```

---

## Konfigurasi Dual-Provider LLM (`.env`)

| Variabel | Default | Keterangan |
|---|---|---|
| `LLM_PROVIDER` | Auto-detect / `anthropic` | Pilihan: `anthropic` atau `gemini` |
| `ANTHROPIC_API_KEY` | *(kosong)* | API key Anthropic Claude |
| `GEMINI_API_KEY` | *(kosong)* | API key Google Gemini |
| `LLM_MODEL` | `claude-sonnet-5` (Anthropic) / `gemini-3.8-flash` (Gemini) | Override nama model jika diperlukan |
| `GITHUB_TOKEN` | *(kosong)* | Opsional, diperlukan hanya untuk repo GitHub privat |
| `DATABASE_PATH` | `data/jobs.db` | Lokasi file SQLite status job |
| `TEMPLATES_STORE_PATH` | `data/templates` | Direktori penyimpanan custom template V2 |
| `PLANTUML_JAR` | `tools/plantuml.jar` | Path ke binary PlantUML lokal |

> Variabel OAuth GitHub (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_OAUTH_REDIRECT_URI`) dan Supabase (`SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `SUPABASE_JWT_AUD`) bersifat opsional dan tidak dibutuhkan dalam mode KMS Sidecar.

---

## Menjalankan Server

```powershell
cd auto_doc
.\venv\Scripts\activate
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- **Health Check:** `http://127.0.0.1:8000/health`
- **Swagger UI:** `http://127.0.0.1:8000/docs`

### Koneksi ke KMS Backend

Pastikan variabel berikut ada di `backend/.env`:

```env
AUTO_DOC_SERVICE_URL="http://127.0.0.1:8000"
```

---

## Daftar Endpoint FastAPI

| Group | Method | Path | Fungsi |
|---|---|---|---|
| **Health** | `GET` | `/health` | Cek status sidecar (`{"status": "ok"}`) |
| **Documents** | `POST` | `/documents/generate` | Pipeline async Source Code → `SDD`, `UAT`, atau `BOTH` (`202` + `job_id`) |
| **Documents** | `GET` | `/documents/jobs/{job_id}` | Polling status job (`queued` / `running` / `done` / `failed`) |
| **Documents** | `GET` | `/documents/jobs/{job_id}/download` | Unduh `.docx` hasil generate |
| **Documents** | `GET` | `/documents/jobs/{job_id}/content` | Ambil `Contract B` & diagram PNG base64 untuk auto-fill KMS |
| **Documents** | `GET` | `/documents/jobs/{job_id}/diagrams` | Unduh bundel `.drawio.zip` editable activity diagrams |
| **Documents** | `POST` | `/documents/sdd` | Render langsung `Contract B` → SDD `.docx` (tanpa ingest/LLM) |
| **Documents** | `POST` | `/documents/uat` | Render langsung `Contract B` → UAT `.docx` (tanpa ingest/LLM) |
| **SolDes & KMS** | `POST` | `/documents/parse-soldes` | Upload `.docx`/`.pdf` SolDes untuk ekstraksi ke 10 Section KMS (`202`) |
| **SolDes & KMS** | `GET` | `/documents/parse-soldes/{job_id}` | Polling status & preview hasil parsing SolDes + thumbnail gambar |
| **SolDes & KMS** | `GET` | `/documents/parse-soldes/{job_id}/images/{image_id}` | Unduh gambar hasil ekstraksi SolDes (PNG background putih) |
| **SolDes & KMS** | `POST` | `/documents/generate-from-kms` | Generate SDD/UAT `.docx` dari snapshot 10 Section KMS (`AI_ENRICHED` / `DIRECT_EXPORT`) |
| **Ingest** | `POST` | `/ingest/github` | Ingest repository GitHub → `Workspace` |
| **Ingest** | `POST` | `/ingest/zip` | Ingest arsip ZIP → `Workspace` |
| **Templates** | `GET` | `/templates` | Daftar gaya template (`premco`, `default`, dan custom V2) |
| **Templates** | `POST` | `/templates` | Upload & daftarkan template `.docx` custom (V2) |
| **Templates** | `GET` | `/templates/bindings` | Daftar binding template ke tipe dokumen |
| **Templates** | `GET` | `/templates/{template_id}` | Detail metadata template |
| **Templates** | `PUT` | `/templates/{template_id}/mappings/{doc_type}` | Perbarui pemetaan bab template custom |
| **Auth** *(opsional)* | `GET` | `/auth/github/login` | Memulai OAuth GitHub (standalone) |
| **Auth** *(opsional)* | `GET` | `/auth/github/callback` | Callback OAuth GitHub (standalone) |

---

## Catatan Operasional Produksi

- **Persistensi Lokal:** Folder `data/` (`jobs.db` dan `soldes_staging/`) dibuat otomatis saat aplikasi dijalankan. Pada startup, `app/main.py` otomatis menjalankan `init_db()`, `reap_stale_jobs()`, dan pembersihan job/dokumen kedaluwarsa (`purge_expired_documents()` / `purge_expired_jobs()`).
- **Eksekusi Background:** Pipeline async memakai FastAPI `BackgroundTasks` (in-process threadpool). Untuk skala multi-instance, diperlukan antrean worker eksternal (seperti Redis + RQ/Celery) dan migrasi store SQLite ke PostgreSQL/MySQL.
- **Privasi Diagram:** Rendering PlantUML dan BPMN 2.0 berjalan 100% lokal (offline via Java/Pillow) sehingga struktur kode/diagram tidak dikirim ke layanan rendering eksternal.
