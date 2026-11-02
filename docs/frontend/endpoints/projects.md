# Endpoints · Projects (`/api/v1/projects`)

Modul wadah proyek di bawah Divisi (`Function` → `Project` → `Application`). Setiap proyek memiliki pemangku kepentingan struktural (`team_leader_id`, `manager_id`, `vp_id`) yang menentukan rantai persetujuan (approval tier) bagi aplikasi di dalamnya. Semua endpoint proyek menerapkan **Hierarchical + Assignment-Driven Resource Scoping** ([flows/07-assignment-scoping.md](../flows/07-assignment-scoping.md)).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `GET` | `/projects` | `authGuard` · `PROJECT_VIEW` (ter-scope otomatis) | Daftar proyek yang berhak dilihat user |
| `GET` | `/projects/:projectId` | `authGuard` · `PROJECT_VIEW` · `requireResourceAccess('project')` | Detail proyek beserta daftar anggota & aplikasi (ter-scope) |
| `POST` | `/projects` | `authGuard` · `PROJECT_CREATE` | Buat proyek baru + auto-assign Team Leader ke `user_projects` |
| `PUT` | `/projects/:projectId` | `authGuard` · `PROJECT_UPDATE` · `requireResourceAccess('project')` | Perbarui data proyek & struktural (TL/Manager/VP) |
| `DELETE` | `/projects/:projectId` | `authGuard` · `PROJECT_DELETE` · `requireResourceAccess('project')` | Hapus proyek (ditolak jika masih memiliki aplikasi) |
| `POST` | `/projects/:projectId/users` | `authGuard` · `PROJECT_ASSIGN_USER` · `requireResourceAccess('project')` | Tambahkan anggota tim ke proyek |
| `DELETE` | `/projects/:projectId/users/:userId` | `authGuard` · `PROJECT_ASSIGN_USER` · `requireResourceAccess('project')` | Hapus anggota dari proyek |
| `POST` | `/projects/:projectId/upload-image` | `authGuard` · `PROJECT_UPDATE` · `requireResourceAccess('project')` | Upload gambar sampul/banner proyek (`multipart/form-data`) |

---

### `GET /projects` — Daftar Proyek (Paginated & Scoped)

- **Tujuan:** Mengambil daftar proyek yang masuk dalam cakupan akses user yang sedang login.
- **Auth/Guard:** `authGuard` · permission `PROJECT_VIEW`

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `page` | `number` | Tidak | Default `1` |
| `limit` | `number` | Tidak | Default `10`, maks `100` |
| `search` | `string` | Tidak | Cari di `project_name` atau `description` |
| `sortBy` | `string` | Tidak | Default `created_at` |
| `sortOrder` | `'asc' \| 'desc'` | Tidak | Default `desc` |
| `function_id` | `string (UUID)` | Tidak | Filter berdasarkan divisi |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Daftar proyek berhasil diambil.",
  "data": [
    {
      "id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
      "project_name": "Core ERP Modernization",
      "function_id": "11111111-2222-3333-4444-555555555555",
      "division": "IT Digital & Enterprise Architecture",
      "description": "Modernisasi modul keuangan dan logistik",
      "image_url": "/storage/public/projects/77777777-8888-9999-aaaa-bbbbbbbbbbbb/images/banner.png",
      "team_leader": {
        "id": "u1111111-1111-1111-1111-111111111111",
        "name": "Dedi Kurniawan",
        "email": "tl.erp@pertamina.com"
      },
      "manager": {
        "id": "u2222222-2222-2222-2222-222222222222",
        "name": "Siti Rahma",
        "email": "mgr.it@pertamina.com"
      },
      "vp": {
        "id": "u3333333-3333-3333-3333-333333333333",
        "name": "Hendra Wijaya",
        "email": "vp.it@pertamina.com"
      },
      "applications_count": 3,
      "members_count": 4,
      "created_at": "2026-10-28T01:00:00.000Z",
      "updated_at": "2026-10-28T01:00:00.000Z"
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

#### Catatan Frontend
- Untuk merender gambar banner proyek: jika `image_url` tidak null, gabungkan dengan origin server backend: `${BACKEND_ORIGIN}${project.image_url}`.

---

### `GET /projects/:projectId` — Detail Proyek

- **Tujuan:** Mengambil detail proyek beserta daftar `members` proyek dan `applications` di bawahnya.
- **Auth/Guard:** `authGuard` · permission `PROJECT_VIEW` · `requireResourceAccess('project')`

#### Catatan Penting Scoping Aplikasi di Dalam Proyek
- Jika user memiliki akses penuh ke proyek (`Super Admin`, `VP`, `Manager` divisi, `team_leader` proyek, atau terdaftar di `user_projects`), maka array `applications` berisi **seluruh aplikasi** di proyek tersebut.
- Jika user (misal `PIC` atau `ROLE_INTERN`) hanya ditugaskan ke **aplikasi tertentu** (`user_applications`), ia tetap diizinkan membuka `GET /projects/:projectId`, tetapi array `applications` yang dikembalikan **hanya aplikasi yang ditugaskan kepadanya**.

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Detail proyek berhasil diambil.",
  "data": {
    "id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
    "project_name": "Core ERP Modernization",
    "function_id": "11111111-2222-3333-4444-555555555555",
    "division": "IT Digital & Enterprise Architecture",
    "description": "Modernisasi modul keuangan dan logistik",
    "image_url": null,
    "team_leader": { "id": "...", "name": "Dedi Kurniawan", "email": "tl.erp@pertamina.com" },
    "manager": { "id": "...", "name": "Siti Rahma", "email": "mgr.it@pertamina.com" },
    "vp": { "id": "...", "name": "Hendra Wijaya", "email": "vp.it@pertamina.com" },
    "applications_count": 3,
    "members_count": 1,
    "created_at": "2026-10-28T01:00:00.000Z",
    "updated_at": "2026-10-28T01:00:00.000Z",
    "members": [
      {
        "user_id": "u1111111-1111-1111-1111-111111111111",
        "name": "Dedi Kurniawan",
        "email": "tl.erp@pertamina.com",
        "job_title": "Lead Solution Architect",
        "role_code": "ROLE_TEAM_LEADER",
        "role_name": "Team Leader / Asst. Manager",
        "assigned_at": "2026-10-28T01:00:00.000Z"
      }
    ],
    "applications": [
      {
        "id": "cccccccc-dddd-eeee-ffff-000000000000",
        "application_name": "KMS Enterprise Portal",
        "application_type": "WEB_APPLICATION",
        "development_status": "DEVELOPMENT",
        "image_url": "/storage/public/applications/cccccccc-dddd-eeee-ffff-000000000000/icon/logo.png",
        "created_at": "2026-10-28T02:00:00.000Z"
      }
    ]
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `403` | `FORBIDDEN_RESOURCE` | Proyek berada di luar divisi Manager atau user tidak ditugaskan di proyek/aplikasi mana pun di dalamnya |
| `404` | `NOT_FOUND` / `PROJECT_NOT_FOUND` | Proyek tidak ditemukan |

---

### `POST /projects` — Buat Proyek Baru

- **Tujuan:** Membuat proyek baru. Jika `team_leader_id` diisi, user tersebut otomatis ditambahkan ke tabel `user_projects`. Pejabat yang dipilih (`team_leader_id`, `manager_id`, `vp_id`) akan menerima notifikasi `PROJECT_ASSIGNED`.
- **Auth/Guard:** `authGuard` · permission `PROJECT_CREATE`
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `project_name` | `string` | Ya | 3–150 karakter |
| `function_id` | `string (UUID)` | Ya | UUID divisi induk. Jika pemanggil adalah `ROLE_MANAGER`, **wajib** sama dengan `functionId` miliknya |
| `team_leader_id` | `string (UUID) \| null` | Tidak | UUID user untuk Tier 2 Approval (`TEAM_LEADER`) |
| `manager_id` | `string (UUID) \| null` | Tidak | UUID user untuk Tier 3 Approval (`MANAGER`) |
| `vp_id` | `string (UUID) \| null` | Tidak | UUID user untuk Tier 4 Approval (`VP`) |
| `description` | `string \| null` | Tidak | Deskripsi proyek |

#### Contoh Request

```json
{
  "project_name": "Core ERP Modernization",
  "function_id": "11111111-2222-3333-4444-555555555555",
  "team_leader_id": "u1111111-1111-1111-1111-111111111111",
  "manager_id": "u2222222-2222-2222-2222-222222222222",
  "vp_id": "u3333333-3333-3333-3333-333333333333",
  "description": "Modernisasi modul keuangan dan logistik"
}
```

#### Contoh Response Sukses (`201 Created`)
Mengembalikan objek `ProjectItemDto`.

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `403` | `FORBIDDEN_RESOURCE` | `ROLE_MANAGER` mencoba membuat proyek di divisi lain |
| `404` | `FUNCTION_NOT_FOUND` | `function_id` tidak ditemukan |
| `422` | `VALIDATION_ERROR` | Validasi input gagal |

---

### `PUT /projects/:projectId` — Perbarui Proyek

- **Tujuan:** Mengubah informasi proyek atau mengganti pejabat struktural (`team_leader_id`, `manager_id`, `vp_id`). Jika pejabat diganti, pejabat baru menerima notifikasi `PROJECT_ASSIGNED` dan pejabat lama menerima `PROJECT_UNASSIGNED`.
- **Auth/Guard:** `authGuard` · permission `PROJECT_UPDATE` · `requireResourceAccess('project')`
- **Content-Type:** `application/json`

#### Request Body (Semua Opsional)
Sama dengan field pada `POST /projects`.

---

### `DELETE /projects/:projectId` — Hapus Proyek

- **Tujuan:** Menghapus proyek yang belum memiliki aplikasi.
- **Auth/Guard:** `authGuard` · permission `PROJECT_DELETE` · `requireResourceAccess('project')`

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `PROJECT_HAS_APPLICATIONS` | Proyek masih memiliki aplikasi (`applications_count > 0`) |
| `404` | `PROJECT_NOT_FOUND` | Proyek tidak ditemukan |

---

### `POST /projects/:projectId/users` — Tambah Anggota Proyek

- **Tujuan:** Menambahkan satu atau beberapa user ke proyek (`user_projects`, sifatnya *additive* / `skipDuplicates`) dan mengirimkan notifikasi `PROJECT_ASSIGNED`.
- **Auth/Guard:** `authGuard` · permission `PROJECT_ASSIGN_USER` · `requireResourceAccess('project')`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `user_ids` | `string[] (UUID)` | Ya | Minimal 1 UUID user |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Pengguna berhasil ditugaskan ke dalam proyek.",
  "data": {
    "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
    "total_members": 5
  }
}
```

---

### `DELETE /projects/:projectId/users/:userId` — Hapus Anggota Proyek

- **Tujuan:** Mencabut penugasan satu user dari proyek dan mengirimkan notifikasi `PROJECT_UNASSIGNED`.
- **Auth/Guard:** `authGuard` · permission `PROJECT_ASSIGN_USER` · `requireResourceAccess('project')`

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `MEMBER_NOT_FOUND` | User tidak terdaftar sebagai anggota proyek tersebut |

---

### `POST /projects/:projectId/upload-image` — Upload Gambar Sampul Proyek

- **Tujuan:** Mengunggah atau mengganti gambar banner proyek. File lama otomatis dihapus dari disk.
- **Auth/Guard:** `authGuard` · permission `PROJECT_UPDATE` · `requireResourceAccess('project')`
- **Content-Type:** `multipart/form-data`

#### Form Data Field

| Field | Tipe | Wajib? | Format & Ukuran |
|---|---|---|---|
| `image` | `File` | Ya | `.png`, `.jpg`, `.jpeg`, `.webp`, `.svg` (maks **25 MB**) |

#### Contoh Response Sukses (`200 OK`)
Mengembalikan `ProjectItemDto` dengan `image_url` baru (`/storage/public/projects/:projectId/images/...`).

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `FILE_REQUIRED` | Field `image` tidak dikirim |
| `400` | `INVALID_FILE_FORMAT` | Format bukan gambar yang diizinkan |
| `400` | `FILE_TOO_LARGE` | Ukuran melebihi batas (25 MB) |
