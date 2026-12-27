# Arsitektur Teknis — `auto_doc` (KMS Auto-Document Generator Sidecar)

Dokumen ini merangkum arsitektur permanen, kontrak data JSON, alur LLM dual-provider, mekanisme rendering diagram lokal, dan batasan teknis dari service `auto_doc/` setelah integrasi ke dalam monorepo **KMS Pertamina**.

Disarikan dan diperbarui dari dokumentasi teknis sebelumnya dengan seluruh pembaruan KMS terkini (dual-provider LLM, mode `BOTH`, SolDes Import, KMS-to-Doc Export, dan renderer BPMN 2.0 vertical swimlane).

---

## 1. Prinsip Desain Utama

1. **Jujur Soal Batas (Evidence-Grounded):** Konten yang tidak memiliki jejak di source code atau data KMS tidak boleh dikarang. Field informasi manusia yang kosong jatuh ke penanda `*(diisi manual)*`.
2. **Pemisahan Kontrak JSON:** Setiap tahap pipeline dipisahkan oleh skema kontrak yang jelas (`Contract A`, `Contract B`, `DocumentMetadata`), sehingga parser, LLM provider, dan compiler dokumen dapat berevolusi tanpa saling merusak.
3. **Kemurnian Template PREMCO:** Output `SDD.docx` (`app/templates/sdd_premco_template.md`) menjaga struktur bab, penomoran gambar, penomoran tabel, dan Daftar Isi (20/20 entri) sesuai standar PREMCO Pertamina. Diagram `erd_diagram` tidak disisipkan ke dalam `SDD.docx`, melainkan dikembalikan melalui `Contract B` agar KMS Backend menyimpannya ke galeri **Section 6: Architecture**.
4. **Rendering Lokal 100% Offline:** Diagram UML & BPMN 2.0 dirender secara lokal (`tools/plantuml.jar` dan Pillow) tanpa mengirim metadata kode ke layanan rendering pihak ketiga.

---

## 2. Kontrak Data

### 2.1 `Contract A` — `ParsedRepoContext.json` (Tahap 1 → Tahap 2)

Dihasilkan secara deterministik oleh `app/services/parser_service.py` menggunakan **Tree-sitter** (`$0` / `0` token LLM).

- **Bahasa & Framework yang Didukung Penuh:**
  - **Python:** FastAPI, Flask (deteksi decorator endpoint, class, top-level function, dependency).
  - **TypeScript / JavaScript / TSX:** Express, React, Next.js App Router (`route.ts` named-export).
  - **Java:** Spring MVC annotation.
  - Bahasa lain tetap dicatat sebagai entry minimal (`"type": "other"`).
- **Serialisasi Kompak:** `format_contract_a()` di `app/services/llm_service.py` menserialisasi JSON tanpa whitespace (`separators=(",", ":")`) agar hemat token (~20–30% lebih kecil dibanding `indent=2`) dan deterministik untuk prompt caching.

```json
{
  "project_name": "...",
  "repositories": [
    {
      "repo_tag": "Backend | Frontend Web | ...",
      "files": [
        {
          "file_name": "...",
          "file_path": "...",
          "type": "controller|service|repository|model|ui_component|other",
          "dependencies": ["..."],
          "classes": [
            {
              "class_name": "...",
              "methods": [
                {
                  "method_name": "...",
                  "parameters": ["..."],
                  "return_type": "...",
                  "description": "..."
                }
              ]
            }
          ],
          "functions": [
            {
              "function_name": "...",
              "parameters": ["..."],
              "return_type": "...",
              "description": "..."
            }
          ],
          "api_endpoints": [
            { "method": "GET|POST|PUT|DELETE", "path": "...", "payload": "..." }
          ]
        }
      ]
    }
  ]
}
```

### 2.2 `Contract B` — `DocumentContent.json` (Tahap 2 → Tahap 3 & KMS Auto-Fill)

Dihasilkan oleh `app/services/llm_service.py` menggunakan **structured output** berbasis Pydantic (`DocumentContent`).

```json
{
  "document_type": "SDD | UAT | BOTH",
  "app_description": "...",
  "user_roles": [
    { "role_name": "...", "description": "hak akses & tanggung jawab non-teknis" }
  ],
  "system_requirements": [
    { "name": "Programming Language | Web Framework | Database | ...", "detail": "..." }
  ],
  "feature_requirements": [
    { "feature_name": "...", "description": "..." }
  ],
  "diagrams": {
    "system_architecture": "@startuml ... @enduml",
    "component_integration": "@startuml ... @enduml",
    "erd_diagram": "@startuml ... @enduml (opsional, untuk galeri Section 6 KMS)",
    "business_process_flow": "@startuml ... @enduml",
    "use_case_diagram": "@startuml ... @enduml",
    "activity_diagrams": [
      {
        "activity_name": "...",
        "feature_name": "salinan persis feature_requirements[].feature_name",
        "description": "...",
        "actor": "...",
        "pre_condition": "...",
        "steps": ["langkah 1", "langkah 2"],
        "diagram_script": "@startuml ... @enduml (berlajur |Aktor| & |Sistem|)"
      }
    ]
  },
  "use_cases": [
    {
      "use_case_id": "UC-01",
      "actor": "...",
      "pre_condition": "...",
      "description": "...",
      "acceptance_criteria": ["...", "..."]
    }
  ],
  "business_flow_description": "...",
  "business_flow_steps": ["tahapan bernomor 1", "tahapan 2"],
  "uat_test_cases": [
    {
      "test_id": "UAT-01",
      "role": "...",
      "module": "nama layar/modul untuk grouping tabel UAT PREMCO",
      "activity": "...",
      "steps": "...",
      "expected_result": "..."
    }
  ]
}
```

Catatan skema penting:
- `diagrams.erd_diagram` digunakan oleh KMS Backend untuk mengisi galeri **Section 6: Architecture** (`application_architecture_diagrams`), **bukan** disuntikkan ke dalam file `SDD.docx` PREMCO.
- `activity_diagrams[].feature_name` memetakan setiap activity diagram secara eksplisit ke `feature_requirements[].feature_name` sehingga KMS dapat menautkannya ke tabel `feature_flows` dengan akurat.
- `uat_test_cases[].module` mengelompokkan test case ke dalam satu tabel per layar/modul pada template `premco` UAT.

### 2.3 `DocumentMetadata` (Input Manusia — Terpisah dari `Contract B`)

Didefinisikan di `app/api/schemas_document.py` dan masuk melalui `document_metadata` (37+ field PREMCO yang tidak bisa diturunkan dari source code, seperti No. Solution Design, RFC, Work Order, klasifikasi dokumen, ERP/NON ERP, kodifikasi/katalog, `entitas`, 7 peran cover tim, demografi, how to access, infrastruktur, checklist security, dan riwayat revisi).

- Semua field bersifat `Optional`; string kosong jatuh ke `*(diisi manual)*` melalui `_MetadataDict.__missing__` di `compiler_service.py`.
- **`logo_base64`** sengaja dipisahkan dari `document_metadata` karena data biner logo (diisi logo resmi Pertamina oleh KMS Backend) jatuh ke "tanpa header" bila kosong, bukan placeholder teks.

---

## 3. Dual-Provider LLM & Mode Generasi

Diatur melalui `app/core/config.py`:

- **`LLM_PROVIDER`:** Mendukung `anthropic` (default model `claude-sonnet-5`) dan `gemini` (default model `gemini-3.8-flash`). Bila `LLM_PROVIDER` tidak diisi, sistem otomatis memilih `gemini` apabila `GEMINI_API_KEY` terisi dan `ANTHROPIC_API_KEY` kosong.
- **Output Budget & Safety Guards:**
  - `MAX_OUTPUT_TOKENS = 64_000` untuk menampung thinking tokens + JSON output panjang tanpa terpotong.
  - Dilindungi `ContextWindowExceededError` (HTTP `413`) dan `DocumentTruncatedError` (HTTP `500`).
- **Mode `SDD`, `UAT`, dan `BOTH`:**
  - `SDD`: Fokus penuh pada narasi fitur, use case, diagram arsitektur/activity, dan subset representatif `uat_test_cases`.
  - `UAT`: Fokus penuh pada `uat_test_cases` menyeluruh per modul/endpoint.
  - `BOTH`: Menghasilkan `SDD.docx` dan `UAT.docx` sekaligus dari satu pipeline konten (`Contract B`) termasuk revision history PREMCO, sehingga menghemat biaya dan menjaga konsistensi antara kedua dokumen.

---

## 4. Arsitektur Rendering Diagram

### 4.1 PlantUML Lokal (`tools/plantuml.jar`)
- Dipakai oleh `compiler_service.py` untuk `system_architecture`, `component_integration`, `use_case_diagram`, `erd_diagram`, dan `business_process_flow`.
- Membutuhkan Java 17+ di `PATH`.
- Menggunakan background putih solid (`#FFFFFF`) agar terbaca jelas di dokumen Word maupun preview UI KMS.

### 4.2 BPMN 2.0 Monochrome Vertical Swimlane (`app/diagram/activity_render.py`)
Activity diagram tidak lagi bergantung pada tata letak otomatis PlantUML untuk kasus yang didukung parser internal. Modul ini menghitung layout **satu node per baris** secara deterministik dari subset PlantUML (`|Lane|`, `:Aksi;`, `if/elseif/else/endif`, `switch/case/endswitch`, `repeat/backward/repeat while`):

- **Elemen Visual Core:** Start event (lingkaran tipis), End event (lingkaran tebal), Task (rounded box), Exclusive Gateway (XOR diamond), dan panah orthogonal solid hitam-putih.
- **Validation Retry Loop-Back:** Mendukung panah balik (*loop-back arrows*) untuk konstruksi `repeat` / `backward` / `repeat while`.
- **Single Geometry, Dual Output:** Geometri layout yang sama menghasilkan:
  1. `render_png` (supersampling `_SS = 3`) untuk disisipkan ke `.docx` & KMS gallery.
  2. `to_drawio` untuk bundel `.drawio.zip` yang dapat disunting manual di draw.io.
- **Safe Fallback:** Jika script memuat konstruksi yang belum didukung (`while`, `fork`, `split`, `partition`, `detach`), `supports()` mengembalikan `False` dan sistem otomatis jatuh kembali ke render PlantUML lokal.

---

## 5. Pipeline Dua Arah: SolDes Import & KMS-to-Doc Export

### 5.1 SolDes Import (`.docx` / `.pdf` → 10 Section KMS)
Diorkestrasi oleh `routes_soldes.py` dan `soldes_parser_service.py`:

1. **Ekstraksi Deterministik ($0 / 0 LLM) — `soldes_extractor_service.py`:**
   - Membaca teks berstruktur, tabel Markdown, dan gambar tersemat beserta konteks heading & caption dari `.docx` (`python-docx`) maupun `.pdf` (`pymupdf` + `pdfplumber`).
   - Tanpa batas ukuran file di sisi sidecar (`MAX_SOLDES_BYTES = None`).
   - Menapis noise gambar (ikon/tanda tangan `< 120 px`, divider rasio ekstrem `> 12:1`, header/footer, logo berulang).
   - **SMask White-Background Fix:** PNG transparan/alpha diratakan ke background putih solid (`#FFFFFF`) melalui `_flatten_transparent_png()` supaya diagram monokrom tetap terbaca.
   - Mendeteksi PDF hasil scan (`is_scanned_pdf`).
2. **Pemetaan AI 2-Call — `soldes_llm_service.py`:**
   - Mendukung Dual Provider (`anthropic` / `gemini`) dan Multimodal Vision PDF fallback untuk PDF hasil scan.
   - Memisahkan pemetaan konten 10 Section KMS dan klasifikasi gambar secara *batched* (`IMAGE_CLASS_BATCH_SIZE = 75`) dengan prompt caching.
   - Output limit `MAX_SOLDES_OUTPUT_TOKENS = 64_000` dengan truncation & context-window guard.
3. **Persistent Staging — `soldes_job_store.py`:**
   - Menyimpan hasil parsing dan path gambar di SQLite (`data/jobs.db`) dan direktori staging disk dengan TTL 1 jam (`PARSE_JOB_TTL_SECONDS = 3600`).

### 5.2 KMS-to-Doc Export (10 Section KMS → SDD / UAT `.docx`)
Diorkestrasi oleh `routes_soldes.py` (`POST /documents/generate-from-kms`) dan `kms_to_doc_service.py`:

1. **`kms_asset_service.py`:** Mematerialisasi aset asli KMS (diagram arsitektur, use case, flows, serta `feature_screens` untuk bagian Mockup Website/Aplikasi).
2. **Dua Mode Export:**
   - `DIRECT_EXPORT` (`0` token LLM, khusus `SDD`): Menyusun struktur PREMCO secara deterministik dari snapshot KMS.
   - `AI_ENRICHED` (`1x` LLM call): Memanggil `kms_llm_service.py` dengan ground truth ketat dari 10 Section KMS untuk memperkaya narasi & skenario UAT. Custom flows milik user tetap digabungkan via `merge_custom_flows_into_activities()`.
3. **`compiler_service.py`:** Mengompilasi `.docx` PREMCO menggunakan `reference.docx` dan `logo_base64` resmi Pertamina, serta menghasilkan diagram fallback base64 untuk diagram yang belum tersedia di KMS.

---

## 6. Persistensi SQLite & Siklus Hidup Job

- `app/services/job_store.py` dan `app/services/soldes_job_store.py` menggunakan `sqlite3` bawaan Python (tanpa ORM) dengan **satu koneksi per operasi** agar aman dijalankan oleh threadpool FastAPI `BackgroundTasks`.
- Pada startup (`app/main.py`), tiga fungsi idempoten dijalankan otomatis:
  1. `init_db()` — memastikan tabel SQLite tersedia.
  2. `reap_stale_jobs()` — menandai job yang macet (`running`/`queued` > 30 menit) sebagai `failed` (`503`) akibat restart/crash proses.
  3. `purge_expired_documents()` / `purge_expired_jobs()` — membersihkan file hasil `.docx` dan folder staging gambar yang melewati TTL.

---

## 7. Keterbatasan yang Diketahui

- **Eksekusi In-Process:** `BackgroundTasks` berjalan di dalam proses web FastAPI. Jika proses di-restart saat job berjalan, job akan ditandai gagal oleh reaper dan perlu dijalankan ulang.
- **Cakupan Bahasa Parser:** Ekstraksi detail endpoint/class berbasis Tree-sitter berfokus pada Python, TypeScript/JavaScript/TSX, dan Java. Bahasa pemrograman lain tetap masuk sebagai metadata minimal dan bergantung pada inferensi LLM dari nama file/fungsi.
- **Custom Template Upload (V2):** Penyimpanan template upload (`data/templates`) masih bersifat bersama (belum terisolasi per-owner).
