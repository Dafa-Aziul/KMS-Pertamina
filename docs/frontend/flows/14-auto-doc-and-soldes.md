# Flow 14 · Auto Document Generator (SDD/UAT), SolDes Import, & Export 10 Section

## 1. Tujuan & Aktor
Menjelaskan 3 alur integrasi otomatis antara **Frontend KMS (Nuxt 4)**, **Backend Express API**, dan **Python Auto-Doc Sidecar** untuk menyusun, mengimpor, dan mengekspor dokumen standar **PREMCO Pertamina (`.docx`)** serta sinkronisasi 10 Section & diagram KMS.

- **Aktor:**
  - **PIC Utama & Kolaborator Tim (versi `DRAFT` / `REJECTED`)**: Menjalankan Source-to-Doc Auto-Generate, SolDes Import, serta Export SDD/UAT dengan opsi simpan ke Section 10 & sinkronisasi diagram.
  - **Stakeholder / Reviewer (versi `IN_REVIEW` / `PUBLISHED`)**: Menjalankan Export SDD/UAT **mode baca (*read-only download*)** tanpa mengubah snapshot versi.
- **Komponen Frontend Terkait:**
  - `frontend/app/components/auto-doc/AutoDocModal.vue` (modal utama 2 tab: *Dari 10 Section KMS* & *Dari Source Code*)
  - `frontend/app/components/auto-doc/GenerateFromSectionsTab.vue` (Tab 1: export SDD/UAT dari 10 Section KMS)
  - `frontend/app/components/auto-doc/SoldesImportModal.vue` (upload `.docx`/`.pdf` SolDes -> preview -> apply)
  - `frontend/app/composables/useJobPoller.ts` (shared async polling dengan timer detik berjalan & auto-cleanup saat unmount)

---

## 2. Alur 1 · Source-to-Doc Auto-Generate (`AutoDocModal.vue`)

Memindai repository kode (**GitHub** / **ZIP**) dalam mode **Monorepo** (dengan filter subfolder opsional) atau **Multi-Repo** (banyak repo dengan `repo_tag` seperti `Backend / API`, `Frontend Web`, `Mobile App`, dll.) untuk menghasilkan dokumen **SDD**, **UAT**, atau **SDD & UAT** sekaligus (`BOTH`) beserta paket `.drawio.zip` opsional dan auto-fill **Section 1, 3–7 & ERD**.

### Prasyarat Metadata: Hard-Gate vs Soft-Warning (Quick-Fill)
- **Hard-Gate (Wajib Lulus — memblokir generate):**
  1. PIC Utama Aplikasi (`app.pic`)
  2. PIC Project / Lead Coordinator (`project.pic_project`)
  3. Manager / Business Process Owner (`project.manager`)
  4. VP / Application Requestor (`project.vp`)
  5. Minimal 1 Developer di Section 9 Team atau anggota aplikasi
- **Soft-Warning (Opsional — menampilkan banner konfirmasi kuning):**
  - IT Solution Analyst, Design UI/UX, No. SDD/RFC, Estimasi Pengguna & Cakupan, Checklist Security.
  - Pengguna dapat menekan **Lengkapi Dulu** (membuka akordion *Isi Cepat Section 2 & 9* yang menyimpan langsung via `PUT .../information` & `POST .../team`) atau **Ya, Lanjut Generate** (mengisi placeholder manual di `.docx`).

### Diagram Alur (Sequence Diagram)

```mermaid
sequenceDiagram
    actor U as PIC / Developer
    participant Modal as AutoDocModal.vue
    participant Poll as useJobPoller.ts
    participant API as KMS Backend
    participant Sidecar as Auto-Doc Sidecar (FastAPI)

    U->>Modal: Pilih Document Type (BOTH/SDD/UAT), Template (premco/default),<br/>Sumber (GitHub/ZIP), Mode (MONOREPO/MULTIREPO),<br/>Auto-Fill (SMART_MERGE/OVERWRITE), & opsi .drawio.zip
    Modal->>Modal: Evaluasi Hard-Gate (5 wajib) & Soft-Warning (5 opsional)
    opt Jika Hard-Gate belum lengkap / user pakai Quick-Fill
        U->>Modal: Simpan metadata cepat Section 2 & 9
        Modal->>API: PUT .../information + POST .../team
        API-->>Modal: 200/201 OK (emit sections-updated)
    end
    Modal->>API: POST .../documents/auto-generate
    API->>Sidecar: Forward metadata KMS, logo Pertamina & source code
    API-->>Modal: 202/200 { job_id }
    Modal->>Poll: start(intervalMs: 2500)
    loop Polling hingga status === 'done' atau 'failed'
        Poll->>API: GET .../documents/auto-generate/:jobId
        API-->>Poll: { status, progress, saved_documents, sections_auto_fill }
        Poll-->>Modal: Perbarui tahapan progres & elapsedSeconds
    end
    Modal-->>U: Tampilkan daftar dokumen Section 10 (SHA-256) & ringkasan auto-fill
```

### Mode Sinkronisasi Database
- **`SMART_MERGE` (Direkomendasikan):** Mempertahankan isian manual yang sudah ada, hanya menambahkan item baru & melengkapi bagian kosong.
- **`OVERWRITE`:** Menimpa seluruh isi Section 1, 4, 5, 6, dan 7 dengan hasil scan terbaru.

### Batasan Input Sumber Kode
- **GitHub:** Pre-fill otomatis dari tautan Section 3 (`link_type === 'REPOSITORY'`). Mendukung `branch`, filter subfolder (Monorepo, pisah koma), dan `github_token` opsional untuk private repo (direset saat modal ditutup).
- **ZIP:** Maks. **50 MB** per arsip (dikirim sebagai `zip_base64`; `node_modules` & `venv` otomatis diabaikan).

---

## 3. Alur 2 · SolDes Import (`SoldesImportModal.vue`)

Mengekstrak teks, tabel, dan gambar/diagram dari dokumen **SolDes lama** (`.docx` atau `.pdf`, termasuk PDF hasil scan via Vision AI) ke dalam pratinjau interaktif sebelum diterapkan secara selektif ke 10 Section KMS.

### Diagram Alur (Sequence Diagram)

```mermaid
sequenceDiagram
    actor U as PIC / Developer
    participant Modal as SoldesImportModal.vue
    participant Poll as useJobPoller.ts
    participant API as KMS Backend

    Note over U,API: Langkah 1: Upload & Ekstraksi (Temp Private Storage)
    U->>Modal: Pilih / drag-drop berkas .docx atau .pdf (maks. 100 MB)
    Modal->>API: POST .../soldes/parse (FormData field: file)
    API-->>Modal: { job_id }
    Modal->>Poll: start(intervalMs: 2000)
    loop Polling hingga status === 'done' atau 'failed'
        Poll->>API: GET .../soldes/parse/:jobId
        API-->>Poll: { status, progress, is_scanned_pdf, parsed_data, extracted_images }
    end

    Note over U,API: Langkah 2: Preview & Pemetaan Selektif
    Modal-->>U: Tampilkan checklist 10 Section (auto-centang yang terisi)<br/>+ pemetaan kategori gambar (ROLE_USE_CASE, FEATURE_FLOW,<br/>FEATURE_SCREEN, ARCH_SYSTEM, ARCH_ERD, ARCH_COMPONENT, SKIP)
    U->>Modal: Pilih merge_mode (SMART_MERGE / OVERWRITE),<br/>centang section, & sesuaikan judul/kategori/fitur gambar
    Modal->>API: POST .../soldes/apply<br/>{ parse_job_id, selected_sections, merge_mode, image_mappings }
    API-->>Modal: 200 OK (section & berkas SolDes asli disimpan ke Section 10 sebagai FSD)
    Modal-->>U: Emit 'applied' & muat ulang data versi
```

### Kategori Pemetaan Gambar (`image_mappings`)
- `ROLE_USE_CASE` -> Section 4 (`role-usecases`)
- `FEATURE_FLOW` -> Section 5 (`flows`, dapat dikaitkan ke `matched_feature_name`)
- `FEATURE_SCREEN` -> Section 5 (`screens`, dapat dikaitkan ke `matched_feature_name`)
- `ARCH_SYSTEM`, `ARCH_ERD`, `ARCH_COMPONENT` -> Section 6 (`architecture-diagrams`)
- `SKIP` -> Lewati (tidak disimpan)

> [!WARNING]
> Jika dokumen terdeteksi sebagai PDF hasil scan (`is_scanned_pdf: true`), modal menampilkan banner peringatan agar pengguna meninjau ringkasan per section dan pemetaan gambar sebelum menekan **Terapkan ke Dokumentasi**.

---

## 4. Alur 3 · KMS 10-Section Export (`GenerateFromSectionsTab.vue`)

Menghasilkan dokumen **SDD / UAT `.docx` PREMCO** langsung dari data 10 Section dan aset diagram yang tersimpan di KMS. Tersedia baik pada versi yang bisa diedit (`DRAFT` / `REJECTED`) maupun versi terkunci (`IN_REVIEW` / `PUBLISHED`).

### Prasyarat Kesiapan
- Seluruh **9 seksi wajib** terisi (`About`, `Information`, `Links`, `Roles`, `Features`, `Architecture`, `Tech Stacks`, `History`, `Team`) — setiap seksi kosong menampilkan tombol pintas **Isi ->** ke tab terkait.
- Seluruh **5 Hard-Gate** pejabat persetujuan & minimal 1 developer terpenuhi.

### Mode Penyusunan (`engineMode`)
- **`AI_ENRICHED` (Disarankan):** Mendukung `BOTH`, `SDD`, atau `UAT`. Merapikan narasi PREMCO, Use Case, UAT Test Cases, dan melengkapi diagram yang kosong (`sync_missing_diagrams` saat versi editable).
- **`DIRECT_EXPORT` (0 AI, Khusus `SDD`):** Mencetak langsung data 10 seksi & gambar KMS tanpa memanggil AI. Memilih `DIRECT_EXPORT` otomatis mengunci `document_type` ke `'SDD'`.

### Perilaku Editable vs Read-Only
- **`DRAFT` / `REJECTED` (`isVersionEditable === true`):** Menyediakan opsi `sync_missing_diagrams` (khusus `AI_ENRICHED`) dan `include_drawio_bundle` (`.drawio.zip`). Dokumen hasil disimpan ke **Section 10** (dengan SHA-256) sekaligus siap diunduh.
- **`IN_REVIEW` / `PUBLISHED` (`isVersionEditable === false`):** Berjalan dalam **Mode Baca (`read_only_export: true`)**; `sync_missing_diagrams` & `include_drawio_bundle` dipaksa `false`, sehingga berkas `.docx` langsung diunduh lewat `downloadApiFile()` tanpa memodifikasi versi yang sudah terkunci.

### Diagram Alur (Sequence Diagram)

```mermaid
sequenceDiagram
    actor U as User / Reviewer
    participant Tab as GenerateFromSectionsTab.vue
    participant Poll as useJobPoller.ts
    participant API as KMS Backend

    U->>Tab: Pilih document_type (BOTH/SDD/UAT) & mode (AI_ENRICHED/DIRECT_EXPORT)
    Tab->>API: POST .../documents/generate-from-sections<br/>{ document_type, mode, template_id: 'premco', sync_missing_diagrams, include_drawio_bundle }
    API-->>Tab: { job_id }
    Tab->>Poll: start(intervalMs: 2500)
    loop Polling hingga status === 'done' atau 'failed'
        Poll->>API: GET .../documents/generate-from-sections/:jobId
        API-->>Poll: { status, progress, read_only_export, download_urls, saved_documents }
    end
    alt Mode Editable (DRAFT / REJECTED)
        Tab-->>U: emit('generated'), dokumen tersimpan di Section 10 + tombol unduh
    else Mode Baca (IN_REVIEW / PUBLISHED)
        Tab-->>U: Tombol unduh langsung (downloadApiFile) tanpa mengubah versi
    end
```

---

## 5. Pola Shared Async Polling (`useJobPoller.ts`)
Ketiga alur di atas memakai `frontend/app/composables/useJobPoller.ts` untuk menghindari interval bocor dan request liar saat pengguna menutup modal atau berpindah halaman di tengah proses:
- Menyediakan `isRunning`, `elapsedSeconds` (timer `1000ms`), `start(options)`, dan `stop()`.
- Membatalkan request in-flight melalui `AbortController` (`signal` diteruskan ke `fetchApi`).
- Otomatis memanggil `stop()` pada `onUnmounted`.

---

## 6. Ringkasan Endpoint Backend

Semua endpoint berada di bawah prefix `/api/v1/applications/:appId/versions/:versionId`:

| Alur | Method & Path | Permission | Keterangan |
|---|---|---|---|
| **Source-to-Doc Start** | `POST /documents/auto-generate` | `DOC_SECTION_FILES_UPLOAD` | JSON body maks. 200 MB (`zip_base64`) |
| **Source-to-Doc Status** | `GET /documents/auto-generate/:jobId` | `DOC_SECTION_FILES_UPLOAD` | Polling progres job |
| **SolDes Parse Start** | `POST /soldes/parse` | `DOC_SECTION_FILES_UPLOAD` | `FormData` field `file` (`.docx`/`.pdf`, maks. 100 MB) |
| **SolDes Parse Status** | `GET /soldes/parse/:jobId` | `VERSION_VIEW` | Polling progres & hasil ekstraksi |
| **SolDes Apply** | `POST /soldes/apply` | `DOC_SECTION_FILES_UPLOAD` | Terapkan section terpilih & `image_mappings` |
| **Export 10-Section Start** | `POST /documents/generate-from-sections` | `VERSION_VIEW` | Editable: simpan S10; Locked: read-only export |
| **Export 10-Section Status** | `GET /documents/generate-from-sections/:jobId` | `VERSION_VIEW` | Polling progres & `download_urls` |

## 7. Checklist Implementasi FE
- [ ] Selalu jalankan polling melalui `useJobPoller()` dan panggil `stop()` saat modal ditutup.
- [ ] Validasi 5 Hard-Gate sebelum memanggil `POST .../documents/auto-generate`, dan tampilkan Quick-Fill untuk Section 2 & 9 bila belum lengkap.
- [ ] Pada `SoldesImportModal.vue`, validasi ekstensi `.docx`/`.pdf` dan batas ukuran `MAX_DOCUMENT_SIZE_MB` (100 MB).
- [ ] Pada versi `IN_REVIEW`/`PUBLISHED`, sembunyikan tab *Dari Source Code* dan paksa `sync_missing_diagrams: false` serta `include_drawio_bundle: false` pada export.
