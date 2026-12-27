# Endpoints · Documentation Sections 1–5 (`/api/v1/applications/:appId/versions/:versionId/...`)

Setiap versi aplikasi (`application_versions`) memiliki **10 Section Dokumentasi**. Dokumen ini membahas endpoint **Bulk Read (`/sections`)** serta **Section 1 sampai 5** (*About, Information, Links, Roles, Features + Flows + Screens*). Untuk Section 6–10 lihat [documentation-sections-6-10.md](./documentation-sections-6-10.md), dan untuk panduan UX halaman editor lihat [flows/04-edit-dokumentasi.md](../flows/04-edit-dokumentasi.md).

> [!IMPORTANT]
> **Aturan Immutability:**
> Seluruh endpoint `POST`, `PUT`, dan `DELETE` pada 10 section hanya diizinkan jika versi berstatus **`DRAFT`** atau **`REJECTED`**. Jika versi berstatus `IN_REVIEW` atau `PUBLISHED`, backend akan menolak dengan HTTP **`422 IMMUTABLE_VERSION`**.

## Ringkasan Endpoint (Bulk + Section 1–5)

Semua path di bawah ini diawali dengan `/api/v1/applications/:appId/versions/:versionId` dan dilindungi oleh `authGuard` + `requireResourceAccess('application')`.

| Section | Method | Sub-Path | Permission | Fungsi |
|---|---|---|---|---|
| **Bulk (1–10)** | `GET` | `/sections` | `VERSION_VIEW` | Ambil seluruh 10 section sekaligus dalam 1 request |
| **1 · About** | `POST` \| `PUT` | `/about` | `DOC_SECTION_ABOUT_EDIT` | Upsert ringkasan (`overview`, `objective`, `target_user`) |
| **2 · Info** | `POST` \| `PUT` | `/information` | `DOC_SECTION_INFO_EDIT` | Upsert info umum + 20 field standar PREMCO |
| **3 · Links** | `POST` | `/links` | `DOC_SECTION_LINKS_EDIT` | Tambah 1 link baru (atau batch replace jika kirim `{ items: [...] }`) |
| **3 · Links** | `PUT` | `/links` | `DOC_SECTION_LINKS_EDIT` | Batch replace seluruh daftar links (`{ items: [...] }`) |
| **3 · Links** | `DELETE` | `/links/:linkId` | `DOC_SECTION_LINKS_EDIT` | Hapus 1 link |
| **4 · Roles** | `POST` | `/roles` | `DOC_SECTION_ROLES_EDIT` | Tambah 1 role pengguna di dalam aplikasi (atau batch jika `{ items }`) |
| **4 · Roles** | `PUT` | `/roles` | `DOC_SECTION_ROLES_EDIT` | Batch upsert/replace daftar role aplikasi (`{ items: [...] }`) |
| **4 · Roles** | `DELETE` | `/roles/:roleId` | `DOC_SECTION_ROLES_EDIT` | Hapus 1 role aplikasi |
| **4a · Role Use Cases** | `GET` | `/role-usecases` | `VERSION_VIEW` | Daftar lampiran diagram Use Case |
| **4a · Role Use Cases** | `POST` | `/role-usecases` | `DOC_SECTION_ROLES_EDIT` | Upload diagram Use Case (`multipart/form-data` field `files`, maks 10 file, 15 MB/file, PNG/JPG/WEBP/PDF) |
| **4a · Role Use Cases** | `DELETE` | `/role-usecases/:attachmentId` | `DOC_SECTION_ROLES_EDIT` | Hapus 1 lampiran Use Case |
| **5 · Features** | `POST` | `/features` | `DOC_SECTION_FEATURES_EDIT` | Tambah fitur baru + mapping `role_ids` |
| **5 · Features** | `PUT` | `/features/:featureId` | `DOC_SECTION_FEATURES_EDIT` | Edit fitur + replace mapping `role_ids` |
| **5 · Features** | `DELETE` | `/features/:featureId` | `DOC_SECTION_FEATURES_EDIT` | Hapus fitur beserta seluruh gambar flows & screens-nya |
| **5a · Flows** | `POST` | `/features/:featureId/flows` | `DOC_SECTION_FEATURES_EDIT` | Tambah diagram alur fitur (`multipart/form-data` field `image` atau URL) |
| **5a · Flows** | `DELETE` | `/features/:featureId/flows/:flowId` | `DOC_SECTION_FEATURES_EDIT` | Hapus diagram alur fitur |
| **5b · Screens** | `POST` | `/features/:featureId/screens` | `DOC_SECTION_FEATURES_EDIT` | Tambah mockup layar fitur (`multipart/form-data` field `image` atau URL) |
| **5b · Screens** | `DELETE` | `/features/:featureId/screens/:screenId` | `DOC_SECTION_FEATURES_EDIT` | Hapus mockup layar fitur |

---

### `GET .../sections` — Ambil Seluruh 10 Section Sekaligus (Bulk Read)

- **Tujuan:** Memuat seluruh isi 10 section dokumentasi dari suatu versi dalam satu panggilan HTTP saat halaman Detail/Editor Versi dibuka.
- **Auth/Guard:** `authGuard` · `requireResourceAccess('application')` · permission `VERSION_VIEW`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Seluruh seksi dokumentasi versi berhasil diambil.",
  "data": {
    "version_id": "v1111111-2222-3333-4444-555555555555",
    "version_number": "1.0.0",
    "status": "DRAFT",
    "is_active": false,
    "sections": {
      "about": {
        "id": "ab-1",
        "application_version_id": "v1111111-2222-3333-4444-555555555555",
        "overview": "Platform terpusat dokumentasi arsitektur...",
        "objective": "Menyediakan single source of truth...",
        "target_user": "Tim IT Digital, Auditor, Management"
      },
      "information": {
        "id": "inf-1",
        "application_version_id": "v1111111-2222-3333-4444-555555555555",
        "status": "Production Ready",
        "first_developed": "2026-01-15T00:00:00.000Z",
        "last_updated": "2026-10-28T02:00:00.000Z",
        "total_users": "500+ Internal Users",
        "developer": "Tim Internal IT Digital"
      },
      "links": [
        {
          "id": "lnk-1",
          "application_version_id": "v1111111-2222-3333-4444-555555555555",
          "link_type": "REPOSITORY",
          "label": "GitLab Repository",
          "url": "https://gitlab.pertamina.com/kms/backend",
          "created_at": "2026-10-28T02:05:00.000Z"
        }
      ],
      "roles": [
        {
          "id": "ar-11111111-2222-3333-4444-555555555555",
          "application_version_id": "v1111111-2222-3333-4444-555555555555",
          "role_name": "Application Admin",
          "access_level": "Full Access",
          "description": "Mengelola master data di dalam aplikasi",
          "created_at": "2026-10-28T02:06:00.000Z"
        }
      ],
      "role_use_cases": [],
      "features": [
        {
          "id": "ft-11111111-2222-3333-4444-555555555555",
          "application_version_id": "v1111111-2222-3333-4444-555555555555",
          "feature_name": "Single Sign-On Integration",
          "description": "Autentikasi terintegrasi dengan Active Directory",
          "build_date": "2026-03-01T00:00:00.000Z",
          "last_updated": "2026-10-28T02:10:00.000Z",
          "roles": [
            {
              "id": "ar-11111111-2222-3333-4444-555555555555",
              "role_name": "Application Admin"
            }
          ],
          "flows": [
            {
              "id": "fl-1",
              "feature_id": "ft-11111111-2222-3333-4444-555555555555",
              "flow_name": "SSO Login Sequence",
              "flow_type": "SEQUENCE_DIAGRAM",
              "source_url": "https://figma.com/file/...",
              "preview_url": "/storage/public/applications/.../versions/.../flows/173000-a1b2.png",
              "description": "Alur pertukaran token SSO",
              "created_at": "2026-10-28T02:12:00.000Z"
            }
          ],
          "screens": [
            {
              "id": "sc-1",
              "feature_id": "ft-11111111-2222-3333-4444-555555555555",
              "screen_name": "Halaman Login SSO",
              "description": "Tampilan form login utama",
              "image_url": "/storage/public/applications/.../versions/.../screens/173000-c3d4.png",
              "created_at": "2026-10-28T02:13:00.000Z"
            }
          ]
        }
      ],
      "architecture": [],
      "architecture_diagrams": [],
      "tech_stacks": [],
      "history": [],
      "team": [],
      "documents": []
    }
  }
}
```

> [!NOTE]
> Jika versi baru saja dibuat (`1.0.0` `DRAFT`), `sections.about` dan `sections.information` akan bernilai **`null`**, sedangkan 8 section lainnya berupa array kosong **`[]`**.

---

### Section 1 · `POST` / `PUT .../about` — Upsert About

- **Tujuan:** Menyimpan atau memperbarui informasi *Overview*, *Objective*, dan *Target User* aplikasi (bersifat singleton 1:1 per versi; `POST` dan `PUT` menjalankan fungsi `upsert` yang sama).
- **Permission:** `DOC_SECTION_ABOUT_EDIT`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `overview` | `string` | Ya | Minimal 5 karakter |
| `objective` | `string` | Ya | Minimal 5 karakter |
| `target_user` | `string` | Ya | Minimal 3 karakter |

#### Contoh Request

```json
{
  "overview": "Sistem manajemen pengetahuan teknis lintas divisi.",
  "objective": "Menstandarkan dokumentasi aplikasi dan jejak audit persetujuan.",
  "target_user": "Developer, PIC Project, Manager, VP"
}
```

---

### Section 2 · `POST` / `PUT .../information` — Upsert Information

- **Tujuan:** Menyimpan metadata informasi umum aplikasi pada versi tersebut (singleton 1:1 per versi; `POST` dan `PUT` identik).
- **Permission:** `DOC_SECTION_INFO_EDIT`

#### Request Body (Semua Opsional — 5 Field Operasional + 20 Field PREMCO)

##### Field Operasional Dasar (5 field)

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `status` | `string \| null` | Tidak | Maks 50 karakter (contoh: `"Production"`, `"Pilot"`) |
| `first_developed` | `string \| null` | Tidak | Format `YYYY`, `YYYY-MM-DD`, atau ISO-8601 datetime |
| `last_updated` | `string \| null` | Tidak | Format `YYYY-MM-DD` atau ISO-8601 datetime (default: waktu sekarang) |
| `total_users` | `string \| null` | Tidak | Maks 50 karakter (contoh: `"1.200 Pegawai"`) |
| `developer` | `string \| null` | Tidak | Maks 150 karakter (contoh: `"PT Pertamina (Persero) - IT Digital"`) |

##### Field Identitas Dokumen & Kodifikasi PREMCO (9 field)

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `solution_design_no` | `string \| null` | Tidak | Maks 100 karakter |
| `rfc_number` | `string \| null` | Tidak | Maks 100 karakter |
| `work_order_number` | `string \| null` | Tidak | Maks 100 karakter |
| `document_classification` | `string \| null` | Tidak | Maks 100 karakter (mis. `"Internal"`) |
| `dev_system_type` | `string \| null` | Tidak | Maks 50 karakter (mis. `"NON ERP"`, `"ERP"`) |
| `business_relationship_no` | `string \| null` | Tidak | Maks 100 karakter |
| `business_it_solution_no` | `string \| null` | Tidak | Maks 100 karakter |
| `value_chain` | `string \| null` | Tidak | Maks 150 karakter |
| `application_landscape` | `string \| null` | Tidak | Maks 150 karakter |

##### Field Demografi PREMCO (4 field)

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `business_requestor` | `string \| null` | Tidak | Maks 150 karakter |
| `business_user` | `string \| null` | Tidak | Maks 255 karakter |
| `value_rp` | `string \| null` | Tidak | Maks 100 karakter |
| `coverage_area` | `string \| null` | Tidak | Maks 150 karakter |

##### Field Akses & Security Checklist PREMCO (7 field)

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `access_internal` | `string \| null` | Tidak | Maks 20 karakter (mis. `"YES"` / `"NO"`) |
| `access_internal_remark` | `string \| null` | Tidak | Text bebas |
| `access_published_internet` | `string \| null` | Tidak | Maks 20 karakter (mis. `"YES"` / `"NO"`) |
| `access_published_internet_remark` | `string \| null` | Tidak | Text bebas |
| `security_penetration_test` | `string \| null` | Tidak | Text bebas |
| `security_secure_coding` | `string \| null` | Tidak | Text bebas |
| `security_reverse_proxy` | `string \| null` | Tidak | Text bebas |

#### Contoh Request

```json
{
  "status": "Production",
  "first_developed": "2025-06-01",
  "total_users": "500+ Pengguna",
  "developer": "Tim Internal IT Digital"
}
```

---

### Section 3 · Links (`/links`)

- **Permission:** `DOC_SECTION_LINKS_EDIT`
- Mendukung **2 cara pakai** di frontend:
  1. **Tambah 1 per 1 (`POST .../links`)** lalu hapus per item (`DELETE .../links/:linkId`).
  2. **Simpan seluruh tabel sekaligus (`PUT .../links` atau `POST .../links` dengan `{ items: [...] }`)**.

#### Skema Item Link

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `link_type` | `string` | Ya | 2–50 karakter (contoh: `"PROD_URL"`, `"STAGING_URL"`, `"REPOSITORY"`, `"FIGMA"`, `"API_DOCS"`) |
| `label` | `string` | Ya | 2–100 karakter |
| `url` | `string` | Ya | Format URL valid (`http://` atau `https://`), maks 255 karakter |

#### Contoh Request Tambah 1 Link (`POST .../links`)

```json
{
  "link_type": "REPOSITORY",
  "label": "GitLab Backend Repo",
  "url": "https://gitlab.pertamina.com/kms/backend"
}
```

#### Contoh Request Batch Replace (`PUT .../links`)

```json
{
  "items": [
    {
      "link_type": "PROD_URL",
      "label": "Portal Produksi",
      "url": "https://kms.pertamina.com"
    },
    {
      "link_type": "FIGMA",
      "label": "Desain UI/UX",
      "url": "https://figma.com/file/xyz"
    }
  ]
}
```

---

### Section 4 · Application Roles (`/roles`)

> [!TIP]
> **Jangan tertukar dengan `/api/v1/roles`!**
> Endpoint `/applications/:appId/versions/:versionId/roles` mendokumentasikan **peran bisnis di dalam aplikasi yang sedang didokumentasikan** (misal pada aplikasi HRIS ada role *Employee*, *HR Admin*, *Payroll Officer*), yang nantinya dihubungkan ke **Section 5 (Features)** dan ditampilkan di cabang **Users** pada **Virtual Mindmap**.

- **Permission:** `DOC_SECTION_ROLES_EDIT`

#### Skema Item Role Aplikasi

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `id` | `string (UUID)` | Tidak | **Penting saat pakai `PUT .../roles` (Batch):** Sertakan `id` untuk role yang sudah ada agar di-*upsert* dan relasinya ke Features (`role_feature_access`) **tidak terhapus** |
| `role_name` | `string` | Ya | 2–100 karakter |
| `access_level` | `string \| null` | Tidak | Maks 100 karakter (contoh: `"Read & Write"`, `"Admin"`) |
| `description` | `string \| null` | Tidak | Penjelasan tugas role tersebut di dalam aplikasi |

#### Contoh Request Tambah 1 Role (`POST .../roles`)

```json
{
  "role_name": "Payroll Officer",
  "access_level": "Full Access - Modul Gaji",
  "description": "Memproses perhitungan dan persetujuan slip gaji bulanan"
}
```

#### Contoh Request Batch Upsert/Replace (`PUT .../roles`)

```json
{
  "items": [
    {
      "id": "ar-11111111-2222-3333-4444-555555555555",
      "role_name": "Application Admin",
      "access_level": "Full Access",
      "description": "Mengelola master data"
    },
    {
      "role_name": "Auditor",
      "access_level": "Read Only",
      "description": "Melihat laporan transaksi"
    }
  ]
}
```

#### Lampiran Diagram Use Case (`/role-usecases`)
- `GET .../role-usecases` (`VERSION_VIEW`): Mengambil daftar `RoleUseCaseAttachmentDto` (`id`, `application_version_id`, `title`, `file_name`, `file_url`, `mime_type`, `file_size`, `file_hash`, `created_at`).
- `POST .../role-usecases` (`DOC_SECTION_ROLES_EDIT`): Upload **`multipart/form-data`** field **`files`** (maks **10 file**, **15 MB/file**, format **PNG, JPG, WEBP, atau PDF**), opsional field `title`. Disimpan di Public `/storage/public/applications/:appId/versions/:versionId/role-usecases/...`.
- `DELETE .../role-usecases/:attachmentId` (`DOC_SECTION_ROLES_EDIT`): Menghapus record dan file fisik. Error `400 FILES_REQUIRED` jika tidak ada file, `404 ROLE_ATTACHMENT_NOT_FOUND` jika ID tidak ditemukan.

---

### Section 5 · Features, Flows, & Screens (`/features`)

Section 5 memiliki struktur hierarki:
- **Feature** (`application_features`)
  - **Roles Access** (`role_ids` → mengacu ke `id` dari Section 4 Application Roles)
  - **Feature Flows** (`feature_flows` → diagram alur proses fitur)
  - **Feature Screens** (`feature_screens` → screenshot/mockup tampilan UI fitur)

Semua endpoint di Section 5 menggunakan permission **`DOC_SECTION_FEATURES_EDIT`**.

#### 5.1 `POST .../features` & `PUT .../features/:featureId` — Buat / Edit Fitur

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `feature_name` | `string` | Ya | 2–150 karakter |
| `description` | `string` | Ya | Minimal 3 karakter |
| `build_date` | `string \| null` | Tidak | Format `YYYY-MM-DD` atau ISO-8601 |
| `last_updated` | `string \| null` | Tidak | Format `YYYY-MM-DD` atau ISO-8601 |
| `role_ids` | `string[] (UUID)` | Tidak | Array UUID dari **Section 4 (`sections.roles[].id`)** yang memiliki akses ke fitur ini |

```json
{
  "feature_name": "Single Sign-On Integration",
  "description": "Autentikasi terintegrasi dengan Active Directory korporat",
  "build_date": "2026-03-01",
  "role_ids": ["ar-11111111-2222-3333-4444-555555555555"]
}
```

#### 5.2 `DELETE .../features/:featureId` — Hapus Fitur
Menghapus fitur beserta seluruh record dan file gambar `flows` serta `screens` di dalamnya.

#### 5.3 `POST .../features/:featureId/flows` — Tambah Diagram Alur Fitur (Flow)
- **Content-Type:** `multipart/form-data` (direkomendasikan, dengan file gambar di field **`image`**) atau `application/json` (jika sudah punya `preview_url`).
- **Batas File Gambar:** Maks **10 MB**, format **`.jpg`, `.jpeg`, `.png`, `.webp`** (**tanpa `.svg`**).

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `flow_name` | `string` | Ya | 2–150 karakter |
| `flow_type` | `string` | Ya | 2–50 karakter (contoh: `"BPMN"`, `"SEQUENCE_DIAGRAM"`, `"FLOWCHART"`, `"ACTIVITY_DIAGRAM"`) |
| `image` | `File` | Kondisional | File gambar diagram (wajib jika tidak mengirim `preview_url`) |
| `preview_url` | `string` | Kondisional | Alternatif URL jika tidak upload file `image` |
| `source_url` | `string \| null` | Tidak | Tautan sumber diagram (misal link Figma / Draw.io / Miro), maks 255 karakter |
| `description` | `string \| null` | Tidak | Penjelasan alur |

#### 5.4 `DELETE .../features/:featureId/flows/:flowId` — Hapus Flow
Menghapus record flow dan menghapus file gambarnya dari disk.

#### 5.5 `POST .../features/:featureId/screens` — Tambah Mockup Layar Fitur (Screen)
- **Content-Type:** `multipart/form-data` (field file: **`image`**) atau `application/json` (`image_url`).
- **Batas File Gambar:** Maks **10 MB**, format **`.jpg`, `.jpeg`, `.png`, `.webp`** (**tanpa `.svg`**).

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `screen_name` | `string` | Ya | 2–150 karakter |
| `image` | `File` | Kondisional | File gambar screenshot/mockup (wajib jika tidak mengirim `image_url`) |
| `image_url` | `string` | Kondisional | Alternatif URL jika tidak upload file `image` |
| `description` | `string \| null` | Tidak | Deskripsi layar |

#### 5.6 `DELETE .../features/:featureId/screens/:screenId` — Hapus Screen
Menghapus record screen dan menghapus file gambarnya dari disk.
