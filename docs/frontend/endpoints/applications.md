# Endpoints · Applications (`/api/v1/applications`)

Modul entitas teknis Aplikasi di bawah Proyek (`Function` → `Project` → `Application`).
Saat aplikasi baru dibuat (`POST /applications`), backend secara atomik:
1. Menyimpan aplikasi (mendukung upload ikon langsung di request yang sama).
2. Menambahkan `pic_id` ke tabel `user_applications`.
3. Membuat versi perdana **`1.0.0`** dengan status **`DRAFT`** (`is_active: false`) yang siap diisi 10 section dokumentasinya.

Untuk endpoint siklus versi (`/applications/:appId/versions...`) lihat [endpoints/versions.md](./versions.md), dan untuk mindmap lihat [endpoints/mindmap.md](./mindmap.md).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `GET` | `/applications` | `authGuard` · `APPLICATION_VIEW` (ter-scope) | Daftar aplikasi yang berhak diakses user + info `active_version` & `user_access` |
| `POST` | `/applications` | `authGuard` · `APPLICATION_CREATE` | Buat aplikasi baru (bisa JSON atau `multipart/form-data` dengan field `icon`) + auto-init versi `1.0.0` `DRAFT` |
| `GET` | `/applications/:appId` | `authGuard` · `APPLICATION_VIEW` · `requireResourceAccess('application')` | Detail aplikasi beserta semua versi (`all_versions`), anggota (`members`), dan `user_access` kontekstual |
| `PUT` | `/applications/:appId` | `authGuard` · `APPLICATION_UPDATE` (atau PIC Kontekstual) · `requireResourceAccess('application')` | Edit metadata aplikasi, ganti PIC, ubah `approval_tier_target` atau `development_status` |
| `DELETE` | `/applications/:appId` | `authGuard` · `APPLICATION_DELETE` · `requireResourceAccess('application')` | Hapus aplikasi (ditolak jika sudah punya versi `PUBLISHED`) |
| `POST` | `/applications/:appId/users` | `authGuard` · `APPLICATION_ASSIGN_USER` (atau PIC Kontekstual) · `requireResourceAccess('application')` | Tambah anggota tim / intern ke aplikasi |
| `DELETE` | `/applications/:appId/users/:userId` | `authGuard` · `APPLICATION_ASSIGN_USER` (atau PIC Kontekstual) · `requireResourceAccess('application')` | Hapus anggota dari aplikasi (tidak bisa menghapus PIC utama) |
| `POST` | `/applications/:appId/upload-icon` | `authGuard` · `APPLICATION_UPDATE` (atau PIC Kontekstual) · `requireResourceAccess('application')` | Upload / ganti ikon aplikasi (`multipart/form-data`, field `icon`) |

---

### `GET /applications` — Daftar Aplikasi (Paginated & Scoped)

- **Tujuan:** Mengambil daftar aplikasi sesuai cakupan akses user, lengkap dengan informasi versi aktif (`is_active: true`) jika sudah ada versi yang dipublikasikan.
- **Auth/Guard:** `authGuard` · permission `APPLICATION_VIEW`

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `page` | `number` | Tidak | Default `1` |
| `limit` | `number` | Tidak | Default `10`, maks `100` |
| `search` | `string` | Tidak | Cari di `application_name` atau `description` |
| `sortBy` | `string` | Tidak | Default `created_at` |
| `sortOrder` | `'asc' \| 'desc'` | Tidak | Default `desc` |
| `project_id` | `string (UUID)` | Tidak | Filter berdasarkan proyek |
| `application_type` | `string` | Tidak | `WEB_APPLICATION`, `MOBILE_APPLICATION`, `BACKEND_SERVICE`, `INTEGRATION_SYSTEM` |
| `development_status` | `string` | Tidak | `DEVELOPMENT`, `PRODUCTION`, `MAINTENANCE`, `DEPRECATED` |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Daftar aplikasi berhasil diambil.",
  "data": [
    {
      "id": "cccccccc-dddd-eeee-ffff-000000000000",
      "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
      "project_name": "Core ERP Modernization",
      "division": "IT Digital & Enterprise Architecture",
      "application_name": "KMS Enterprise Portal",
      "application_type": "WEB_APPLICATION",
      "pic": {
        "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
        "name": "Andi Pratama",
        "email": "pic.dev@pertamina.com"
      },
      "approval_tier_target": "MANAGER",
      "development_status": "PRODUCTION",
      "description": "Platform dokumentasi arsitektur enterprise",
      "image_url": "/storage/public/applications/cccccccc-dddd-eeee-ffff-000000000000/icon/logo.png",
      "active_version": {
        "id": "v1111111-2222-3333-4444-555555555555",
        "version_number": "1.0.0",
        "status": "PUBLISHED",
        "created_at": "2026-10-28T03:00:00.000Z"
      },
      "members_count": 3,
      "versions_count": 2,
      "user_access": {
        "is_pic": true,
        "is_member": true,
        "effective_role_in_app": "PIC",
        "can_update_application": true,
        "can_manage_members": true,
        "can_create_version": true,
        "can_delete_version": true,
        "can_submit_version": true,
        "can_edit_sections": true
      },
      "created_at": "2026-10-28T02:00:00.000Z",
      "updated_at": "2026-10-28T02:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total_items": 1,
    "total_pages": 1,
    "has_next": false,
    "has_prev": false
  }
}
```

> [!NOTE]
> `active_version` bernilai `null` jika aplikasi baru saja dibuat dan versi `1.0.0` miliknya masih berstatus `DRAFT` atau `IN_REVIEW` (belum ada versi yang `PUBLISHED`).

---

### `POST /applications` — Buat Aplikasi Baru (+ Auto-Init Versi `1.0.0` DRAFT)

- **Tujuan:** Mendaftarkan aplikasi baru di bawah proyek, menugaskan `pic_id`, mengunggah ikon (opsional), dan otomatis membuat versi `1.0.0` `DRAFT`.
- **Auth/Guard:** `authGuard` · permission `APPLICATION_CREATE`
- **Content-Type:** Bisa `application/json` (tanpa ikon) **atau** `multipart/form-data` (jika sekalian mengunggah file `icon`).

#### Request Body / Form Fields

| Field | Tipe | Wajib? | Aturan Validasi / Default |
|---|---|---|---|
| `project_id` | `string (UUID)` | Ya | Proyek harus berada dalam cakupan akses pembuat |
| `application_name` | `string` | Ya | 3–150 karakter |
| `application_type` | `enum` | Ya | `WEB_APPLICATION` \| `MOBILE_APPLICATION` \| `BACKEND_SERVICE` \| `INTEGRATION_SYSTEM` |
| `pic_id` | `string (UUID)` | Ya | UUID user yang menjadi PIC Utama (Tier 1) |
| `approval_tier_target` | `enum` | Tidak | `PIC` \| `PIC_PROJECT` \| `MANAGER` \| `VP` (Default: `PIC_PROJECT`) |
| `development_status` | `enum` | Tidak | `DEVELOPMENT` \| `PRODUCTION` \| `MAINTENANCE` \| `DEPRECATED` (Default: `DEVELOPMENT`) |
| `description` | `string \| null` | Tidak | Deskripsi singkat aplikasi |
| `icon` | `File` | Tidak | Hanya jika `multipart/form-data`: gambar `.png`, `.jpg`, `.jpeg`, `.webp`, `.svg` (maks 25 MB) |

#### Contoh Response Sukses (`201 Created`)
Mengembalikan objek `ApplicationItemDto`. Untuk mendapatkan ID versi `1.0.0` `DRAFT` yang baru dibuat, panggil `GET /applications/:appId` (lihat `all_versions[0].id`) atau `GET /applications/:appId/versions`.

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `403` | `FORBIDDEN_RESOURCE` | Manager membuat aplikasi di divisi lain, atau PIC Project/PIC membuat aplikasi di proyek yang bukan tanggung jawabnya |
| `404` | `PROJECT_NOT_FOUND` | `project_id` tidak ditemukan |
| `404` | `USER_NOT_FOUND` | `pic_id` tidak ditemukan |
| `422` | `VALIDATION_ERROR` | Enum tidak valid atau field wajib kosong |

---

### `GET /applications/:appId` — Detail Aplikasi

- **Tujuan:** Mengambil detail aplikasi beserta daftar lengkap seluruh versi (`all_versions`) dan daftar anggota tim (`members`).
- **Auth/Guard:** `authGuard` · permission `APPLICATION_VIEW` · `requireResourceAccess('application')`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Detail aplikasi berhasil diambil.",
  "data": {
    "id": "cccccccc-dddd-eeee-ffff-000000000000",
    "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
    "project_name": "Core ERP Modernization",
    "division": "IT Digital & Enterprise Architecture",
    "application_name": "KMS Enterprise Portal",
    "application_type": "WEB_APPLICATION",
    "pic": {
      "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
      "name": "Andi Pratama",
      "email": "pic.dev@pertamina.com"
    },
    "approval_tier_target": "MANAGER",
    "development_status": "DEVELOPMENT",
    "description": "Platform dokumentasi arsitektur enterprise",
    "image_url": "/storage/public/applications/cccccccc-dddd-eeee-ffff-000000000000/icon/logo.png",
    "active_version": null,
    "members_count": 2,
    "versions_count": 1,
    "user_access": {
      "is_pic": true,
      "is_member": true,
      "effective_role_in_app": "PIC",
      "can_update_application": true,
      "can_manage_members": true,
      "can_create_version": true,
      "can_delete_version": true,
      "can_submit_version": true,
      "can_edit_sections": true
    },
    "created_at": "2026-10-28T02:00:00.000Z",
    "updated_at": "2026-10-28T02:00:00.000Z",
    "members": [
      {
        "user_id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
        "name": "Andi Pratama",
        "email": "pic.dev@pertamina.com",
        "job_title": "Senior Backend Engineer",
        "role_code": "ROLE_DEVELOPER",
        "role_name": "Developer / Pegawai Teknis",
        "assigned_at": "2026-10-28T02:00:00.000Z"
      }
    ],
    "all_versions": [
      {
        "id": "v1111111-2222-3333-4444-555555555555",
        "version_number": "1.0.0",
        "status": "DRAFT",
        "is_active": false,
        "change_note": "Inisialisasi versi perdana dokumentasi sistem.",
        "created_at": "2026-10-28T02:00:00.000Z",
        "author": {
          "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
          "name": "Andi Pratama"
        }
      }
    ]
  }
}
```

---

### `PUT /applications/:appId` — Perbarui Metadata Aplikasi

- **Tujuan:** Mengubah nama, tipe, deskripsi, PIC utama (`pic_id`), target tier approval (`approval_tier_target`), atau status pengembangan (`development_status`).
  - Jika `pic_id` berubah: PIC baru otomatis ditambahkan ke `user_applications`, dikirimi notifikasi `APPLICATION_ASSIGNED`, dan PIC lama dikirimi `APPLICATION_UNASSIGNED`.
  - Jika `development_status` berubah: seluruh stakeholder aplikasi menerima notifikasi `APPLICATION_STATUS_CHANGED`.
- **Auth/Guard:** `authGuard` · permission `APPLICATION_UPDATE` · `requireResourceAccess('application')`
- **Content-Type:** `application/json`

#### Request Body (Semua Opsional)

| Field | Tipe | Aturan Validasi |
|---|---|---|
| `application_name` | `string` | 3–150 karakter |
| `application_type` | `enum` | `WEB_APPLICATION` \| `MOBILE_APPLICATION` \| `BACKEND_SERVICE` \| `INTEGRATION_SYSTEM` |
| `pic_id` | `string (UUID)` | UUID user PIC baru |
| `approval_tier_target` | `enum` | `PIC` \| `PIC_PROJECT` \| `MANAGER` \| `VP` |
| `development_status` | `enum` | `DEVELOPMENT` \| `PRODUCTION` \| `MAINTENANCE` \| `DEPRECATED` |
| `description` | `string \| null` | Deskripsi aplikasi |

---

### `DELETE /applications/:appId` — Hapus Aplikasi

- **Tujuan:** Menghapus aplikasi beserta seluruh folder file public & private miliknya. **Hanya diizinkan jika aplikasi belum memiliki versi berstatus `PUBLISHED`.**
- **Auth/Guard:** `authGuard` · permission `APPLICATION_DELETE` · `requireResourceAccess('application')`

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `APPLICATION_HAS_PUBLISHED_VERSIONS` | Sudah ada minimal 1 versi `PUBLISHED` (aturan Immutability) |
| `404` | `APPLICATION_NOT_FOUND` | Aplikasi tidak ditemukan |

#### Catatan Frontend
- Jika `active_version !== null` atau di `all_versions` ada yang `status === 'PUBLISHED'`, sembunyikan/disable tombol **Delete Application** dan arahkan user untuk mengubah `development_status` menjadi `DEPRECATED`.

---

### `POST /applications/:appId/users` — Tambah Anggota Aplikasi

- **Tujuan:** Menambahkan kolaborator developer / anak magang ke aplikasi (`user_applications`, sifatnya *additive*) dan mengirim notifikasi `APPLICATION_ASSIGNED`.
- **Auth/Guard:** `authGuard` · permission `APPLICATION_ASSIGN_USER` · `requireResourceAccess('application')`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `user_ids` | `string[] (UUID)` | Ya | Minimal 1 UUID user |

---

### `DELETE /applications/:appId/users/:userId` — Hapus Anggota Aplikasi

- **Tujuan:** Mencabut akses satu anggota dari aplikasi dan mengirim notifikasi `APPLICATION_UNASSIGNED`.
- **Auth/Guard:** `authGuard` · permission `APPLICATION_ASSIGN_USER` · `requireResourceAccess('application')`

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `CANNOT_REMOVE_PIC` | `userId` yang akan dihapus adalah `pic_id` aplikasi saat ini |
| `404` | `MEMBER_NOT_FOUND` | User tidak terdaftar sebagai anggota aplikasi |

---

### `POST /applications/:appId/upload-icon` — Upload / Ganti Ikon Aplikasi

- **Tujuan:** Mengunggah atau mengganti ikon aplikasi setelah aplikasi dibuat.
- **Auth/Guard:** `authGuard` · permission `APPLICATION_UPDATE` · `requireResourceAccess('application')`
- **Content-Type:** `multipart/form-data` (field name: **`icon`**)

#### Form Data Field

| Field | Tipe | Wajib? | Format & Ukuran |
|---|---|---|---|
| `icon` | `File` | Ya | `.png`, `.jpg`, `.jpeg`, `.webp`, `.svg` (maks **25 MB**) |
