# Endpoints · Documentation Sections 6–10 (`/api/v1/applications/:appId/versions/:versionId/...`)

Lanjutan dari [documentation-sections-1-5.md](./documentation-sections-1-5.md). Dokumen ini membahas **Section 6 sampai 10** (*Architecture Layers, Technology Stack, Development History, Team Developers, dan Technical Documents + SHA-256*). Untuk detail alur upload & download dokumen lihat [flows/09-upload-dokumen.md](../flows/09-upload-dokumen.md).

> [!IMPORTANT]
> **Aturan Immutability:**
> Sama seperti Section 1–5, semua operasi tulis (`POST`, `PUT`, `DELETE`) pada Section 6–10 **hanya diizinkan saat versi berstatus `DRAFT` atau `REJECTED`**. Jika status versi adalah `IN_REVIEW` atau `PUBLISHED`, backend mengembalikan **`422 IMMUTABLE_VERSION`**.
> Khusus `GET .../documents` dan `GET .../documents/:docId/download` bersifat *read-only* sehingga **tetap bisa diakses pada semua status versi**.

## Ringkasan Endpoint (Section 6–10)

Semua path di bawah ini diawali dengan `/api/v1/applications/:appId/versions/:versionId` dan dilindungi oleh `authGuard` + `requireResourceAccess('application')`.

| Section | Method | Sub-Path | Permission | Fungsi |
|---|---|---|---|---|
| **6 · Architecture** | `POST` | `/architecture` | `DOC_SECTION_ARCH_EDIT` | Tambah 1 layer arsitektur (atau batch jika kirim `{ items }`) |
| **6 · Architecture** | `PUT` | `/architecture` | `DOC_SECTION_ARCH_EDIT` | Batch replace seluruh layer arsitektur (`{ items: [...] }`) |
| **6 · Architecture** | `DELETE` | `/architecture/:layerId` | `DOC_SECTION_ARCH_EDIT` | Hapus 1 layer arsitektur |
| **6a · Arch Diagrams** | `GET` | `/architecture-diagrams` | `VERSION_VIEW` | Daftar galeri diagram arsitektur & ERD |
| **6a · Arch Diagrams** | `POST` | `/architecture-diagrams` | `DOC_SECTION_ARCH_EDIT` | Upload diagram arsitektur/ERD (`multipart/form-data` field `files`, maks 10 file, 15 MB/file, PNG/JPG/WEBP/PDF) |
| **6a · Arch Diagrams** | `DELETE` | `/architecture-diagrams/:diagramId` | `DOC_SECTION_ARCH_EDIT` | Hapus 1 diagram arsitektur/ERD |
| **7 · Tech Stack** | `POST` | `/tech-stacks` | `DOC_SECTION_TECH_EDIT` | Tambah 1 teknologi (atau batch jika kirim `{ items }`) |
| **7 · Tech Stack** | `PUT` | `/tech-stacks` | `DOC_SECTION_TECH_EDIT` | Batch replace seluruh daftar teknologi (`{ items: [...] }`) |
| **7 · Tech Stack** | `DELETE` | `/tech-stacks/:techId` | `DOC_SECTION_TECH_EDIT` | Hapus 1 item teknologi |
| **8 · History** | `POST` | `/history` | `DOC_SECTION_HISTORY_EDIT` | Tambah 1 catatan riwayat pengembangan (atau batch) |
| **8 · History** | `PUT` | `/history` | `DOC_SECTION_HISTORY_EDIT` | Batch replace seluruh riwayat pengembangan (`{ items: [...] }`) |
| **8 · History** | `DELETE` | `/history/:historyId` | `DOC_SECTION_HISTORY_EDIT` | Hapus 1 catatan riwayat |
| **9 · Team** | `POST` | `/team` | `DOC_SECTION_TEAM_EDIT` | Tambah 1 anggota tim pengembang di dokumentasi (atau batch) |
| **9 · Team** | `PUT` | `/team` | `DOC_SECTION_TEAM_EDIT` | Batch replace seluruh daftar tim pengembang (`{ items: [...] }`) |
| **9 · Team** | `DELETE` | `/team/:memberId` | `DOC_SECTION_TEAM_EDIT` | Hapus 1 anggota tim dari dokumentasi |
| **10 · Documents** | `GET` | `/documents` | `VERSION_VIEW` | Daftar dokumen teknis pada versi ini |
| **10 · Documents** | `POST` | `/documents` | `DOC_SECTION_FILES_UPLOAD` | Upload dokumen baru (`multipart/form-data` field `file`) + hitung SHA-256 |
| **10 · Documents** | `GET` | `/documents/:docId/download` | `VERSION_VIEW` | Download file fisik dokumen (private storage stream) |
| **10 · Documents** | `DELETE` | `/documents/:docId` | `DOC_SECTION_FILES_DELETE` | Hapus dokumen dari versi `DRAFT` / `REJECTED` |

---

### Section 6 · Architecture Layers (`/architecture`)

- **Tujuan:** Mendokumentasikan urutan layer arsitektur aplikasi (misal Layer 1: *Presentation / Web UI*, Layer 2: *API Gateway & Service*, Layer 3: *Database & Caching*). Diurutkan berdasarkan `layer_order` (`asc`).
- **Permission:** `DOC_SECTION_ARCH_EDIT`

#### Skema Item Architecture Layer

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `layer_order` | `number (int)` | Ya | Bilangan bulat minimal `1` (otomatis di-coerce jika dikirim sebagai string angka) |
| `layer_name` | `string` | Ya | 2–100 karakter |
| `layer_type` | `string` | Ya | 2–50 karakter (contoh: `"FRONTEND"`, `"BACKEND"`, `"DATABASE"`, `"INTEGRATION"`, `"INFRASTRUCTURE"`) |
| `description` | `string \| null` | Tidak | Penjelasan komponen pada layer tersebut |

#### Contoh Request Tambah 1 Layer (`POST .../architecture`)

```json
{
  "layer_order": 1,
  "layer_name": "Presentation Layer",
  "layer_type": "FRONTEND",
  "description": "SPA berbasis React + TypeScript dengan komunikasi REST & SSE"
}
```

#### Contoh Request Batch Replace (`PUT .../architecture`)

```json
{
  "items": [
    {
      "layer_order": 1,
      "layer_name": "Presentation Layer",
      "layer_type": "FRONTEND",
      "description": "Web Portal UI"
    },
    {
      "layer_order": 2,
      "layer_name": "Business Service Layer",
      "layer_type": "BACKEND",
      "description": "Node.js Express REST API"
    }
  ]
}
```

#### Galeri Diagram Arsitektur & ERD (`/architecture-diagrams`)
- `GET .../architecture-diagrams` (`VERSION_VIEW`): Mengambil daftar `ArchitectureDiagramDto` (`id`, `application_version_id`, `diagram_type`, `title`, `file_name`, `file_url`, `mime_type`, `file_size`, `file_hash`, `created_at`).
- `POST .../architecture-diagrams` (`DOC_SECTION_ARCH_EDIT`): Upload **`multipart/form-data`** field **`files`** (maks **10 file**, **15 MB/file**, format **PNG, JPG, WEBP, atau PDF**), opsional field `diagram_type` (default `'SYSTEM_ARCHITECTURE'`, mis. `'ERD'`, `'SYSTEM_ARCHITECTURE'`, `'COMPONENT'`) dan `title`. Disimpan di Public `/storage/public/applications/:appId/versions/:versionId/architecture-diagrams/...`.
- `DELETE .../architecture-diagrams/:diagramId` (`DOC_SECTION_ARCH_EDIT`): Menghapus record dan file fisik. Error `400 FILE_REQUIRED` jika tidak ada file, `404 ARCHITECTURE_DIAGRAM_NOT_FOUND` jika ID tidak ditemukan.

---

### Section 7 · Technology Stack (`/tech-stacks`)

- **Tujuan:** Mendokumentasikan stack teknologi yang dipakai aplikasi. Data pada section ini juga otomatis dikelompokkan berdasarkan `category` untuk membentuk cabang **Technology** pada **Virtual Mindmap**.
- **Permission:** `DOC_SECTION_TECH_EDIT`

#### Skema Item Tech Stack

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `category` | `string` | Ya | 2–100 karakter (contoh: `"Frontend"`, `"Backend"`, `"Database"`, `"DevOps & Cloud"`) |
| `technology_name` | `string` | Ya | 1–100 karakter (contoh: `"Node.js"`, `"MySQL"`, `"Prisma ORM"`) |
| `value` | `string \| null` | Tidak | Versi atau keterangan tambahan (contoh: `"v20.x LTS"`, `"8.0"`) |

#### Contoh Request Tambah 1 Item (`POST .../tech-stacks`)

```json
{
  "category": "Backend",
  "technology_name": "Node.js (Express + TypeScript)",
  "value": "v20 LTS"
}
```

#### Contoh Request Batch Replace (`PUT .../tech-stacks`)

```json
{
  "items": [
    { "category": "Backend", "technology_name": "Node.js", "value": "v20 LTS" },
    { "category": "Database", "technology_name": "MySQL", "value": "8.0" }
  ]
}
```

---

### Section 8 · Development History (`/history`)

- **Tujuan:** Mencatat tonggak sejarah (milestone) pengembangan aplikasi, diurutkan dari yang terbaru (`history_date: desc`).
- **Permission:** `DOC_SECTION_HISTORY_EDIT`

#### Skema Item History

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `history_date` | `string` | Ya | Format `YYYY-MM-DD` atau ISO-8601 datetime |
| `title` | `string` | Ya | 2–150 karakter |
| `description` | `string` | Ya | Minimal 3 karakter |

#### Contoh Request Tambah 1 Riwayat (`POST .../history`)

```json
{
  "history_date": "2026-10-15",
  "title": "Go-Live Fase 1",
  "description": "Peluncuran perdana modul katalog aplikasi dan workflow approval."
}
```

---

### Section 9 · Team Developers (`/team`)

- **Tujuan:** Mencatat daftar nama anggota tim pengembang yang tercantum di dalam dokumen versi tersebut (bersifat tekstual/historis per versi sehingga tetap abadi meskipun akun user di kemudian hari berpindah divisi).
- **Permission:** `DOC_SECTION_TEAM_EDIT`

#### Skema Item Team Developer

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `role` | `string` | Ya | 2–100 karakter (contoh: `"Project Manager"`, `"Lead Backend Developer"`, `"UI/UX Designer"`) |
| `name` | `string` | Ya | 2–150 karakter |
| `contact` | `string \| null` | Tidak | Maks 150 karakter (email atau nomor kontak) |

#### Contoh Request Tambah 1 Anggota (`POST .../team`)

```json
{
  "role": "Lead Backend Developer",
  "name": "Andi Pratama",
  "contact": "pic.dev@pertamina.com"
}
```

---

### Section 10 · Technical Documents (`/documents`)

Menyimpan lampiran berkas teknis resmi (seperti *BRD, FSD, TSD, UAT Sign-off, Manual Book, SOP*) di dalam **Private Storage** (`storage/private/...`) lengkap dengan sidik jari **SHA-256 (`file_hash`)**. Data dokumen ini juga otomatis muncul pada cabang **Documents** di **Virtual Mindmap**.

#### 10.1 `GET .../documents` — Daftar Dokumen Versi
- **Permission:** `VERSION_VIEW`
- Mengembalikan array `DocumentItemDto` diurutkan berdasarkan `last_updated: desc`.

#### 10.2 `POST .../documents` — Upload Dokumen Baru (`multipart/form-data`)
- **Permission:** `DOC_SECTION_FILES_UPLOAD`
- **Content-Type:** `multipart/form-data`
- **Batas File:** Maks **100 MB**
- **Format yang Diizinkan:** `.pdf`, `.docx`, `.doc`, `.xlsx`, `.xls`, `.zip`, `.png`, `.jpg`, `.jpeg`
- **Efek Samping:** Jika yang mengunggah adalah anggota tim / intern (bukan PIC aplikasi), backend otomatis mengirim notifikasi `DOCUMENT_UPLOADED_BY_MEMBER` ke PIC Utama aplikasi.

| Form Field | Tipe | Wajib? | Aturan Validasi / Default |
|---|---|---|---|
| `file` | `File` | Ya | Berkas fisik dokumen (maks 100 MB) |
| `document_name` | `string` | Ya | 2–150 karakter (contoh: `"Functional Specification Document (FSD)"`) |
| `category` | `string` | Ya | 2–100 karakter (contoh: `"BRD"`, `"FSD"`, `"TSD"`, `"UAT"`, `"SOP"`, `"USER_GUIDE"`) |
| `version_number` | `string` | Tidak | Maks 30 karakter (Default: `"1.0.0"`) |
| `summary` | `string \| null` | Tidak | Ringkasan isi dokumen |
| `total_pages` | `number (int)` | Tidak | Jumlah halaman dokumen (minimal 1, otomatis di-coerce dari string FormData) |

#### Contoh Response Sukses Upload (`201 Created`)

```json
{
  "success": true,
  "message": "Dokumen berhasil diunggah dan sidik jari SHA-256 telah diverifikasi.",
  "data": {
    "id": "doc-11111111-2222-3333-4444-555555555555",
    "application_version_id": "v1111111-2222-3333-4444-555555555555",
    "document_name": "Functional Specification Document (FSD)",
    "category": "FSD",
    "version_number": "1.0.0",
    "summary": "Spesifikasi fungsional lengkap modul KMS v1.0",
    "total_pages": 42,
    "file_name": "FSD_KMS_v1.0.pdf",
    "file_path": "/storage/private/applications/.../versions/.../documents/173000-9a8b7c6d.pdf",
    "file_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "file_extension": "pdf",
    "file_size": 2458120,
    "last_updated": "2026-11-01T10:15:00.000Z"
  }
}
```

#### 10.3 `GET .../documents/:docId/download` — Download Berkas Dokumen
- **Permission:** `VERSION_VIEW`
- **Response:** Binary file stream (`Content-Disposition: attachment; filename="<originalFileName>"`).
- **Penting:** Jangan mengarahkan browser ke `doc.file_path` (`/storage/private/...`) karena folder `storage/private` **tidak di-mount sebagai static public** demi keamanan. Selalu gunakan endpoint `/documents/:docId/download`.

#### 10.4 `DELETE .../documents/:docId` — Hapus Dokumen
- **Permission:** `DOC_SECTION_FILES_DELETE`
- Menghapus record dokumen dan menghapus berkas fisiknya dari `storage/private/...` (hanya bisa saat versi `DRAFT` atau `REJECTED`).

#### Error yang Mungkin pada Section 10

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `FILE_REQUIRED` | Field `file` tidak dikirim pada `FormData` |
| `400` | `INVALID_FILE_FORMAT` | Ekstensi/MIME berkas di luar daftar yang diizinkan |
| `400` | `FILE_TOO_LARGE` | Ukuran berkas > 100 MB |
| `404` | `DOCUMENT_NOT_FOUND` | `docId` tidak ditemukan |
| `404` | `PHYSICAL_FILE_MISSING` | Record ada di DB tetapi file fisik hilang saat akan di-download |
> [!TIP]
> Untuk fitur otomatis **Auto-Generate SDD/UAT (GitHub/ZIP)**, **Impor SolDes (`.docx`/`.pdf`)**, dan **Export SDD/UAT dari 10 Section KMS**, lihat [endpoints/auto-doc.md](./auto-doc.md).
