# Endpoints · Users (`/api/v1/users`)

Modul manajemen akun pengguna, aktivasi/penonaktifan akun (`ACTIVE` / `INACTIVE`), opsi dropdown lintas modul, serta penugasan proyek & aplikasi dari sisi pengguna. Lihat juga alur [flows/07-assignment-scoping.md](../flows/07-assignment-scoping.md).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `GET` | `/users/options` | `authGuard` (tanpa permission khusus) | Dropdown daftar user aktif (maks 50 item) untuk pilih PIC / Team Leader / anggota |
| `GET` | `/users` | `authGuard` · `USER_VIEW` | Daftar pengguna dengan paginasi, filter role/divisi/status, dan ringkasan jumlah |
| `GET` | `/users/:userId` | `authGuard` · `USER_VIEW` | Detail pengguna beserta daftar proyek & aplikasi yang ditugaskan |
| `POST` | `/users` | `authGuard` · `USER_CREATE` | Buat pengguna baru (otomatis `ACTIVE`) + opsional langsung assign ke proyek/aplikasi |
| `PUT` | `/users/:userId` | `authGuard` · `USER_UPDATE` | Edit profil, role, divisi, password, status `ACTIVE`/`INACTIVE`, dan penugasan |
| `POST` | `/users/:userId/projects` | `authGuard` · `USER_UPDATE` | Sinkronisasi (replace) seluruh daftar proyek yang ditugaskan ke user |
| `POST` | `/users/:userId/applications` | `authGuard` · `USER_UPDATE` | Sinkronisasi (replace) seluruh daftar aplikasi yang ditugaskan ke user |
| `DELETE` | `/users/:userId` | `authGuard` · `USER_DELETE` | Hapus akun (atau otomatis deaktifasi jika user punya jejak audit versi/approval) |

---

### `GET /users/options` — Opsi Dropdown Pengguna Aktif

- **Tujuan:** Mengambil daftar ringkas user berstatus `ACTIVE` (maksimal 50) untuk komponen Select/Autocomplete saat memilih Team Leader proyek, PIC aplikasi, atau anggota tim.
- **Auth/Guard:** `authGuard` (semua user yang login bisa mengakses endpoint ini tanpa butuh `USER_VIEW`).
- **Role yang biasanya pakai:** Semua role yang bisa membuat/mengedit proyek atau aplikasi (`Super Admin`, `VP`, `Manager`, `Team Leader`, `PIC`).

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `search` atau `q` | `string` | Tidak | Cari berdasarkan `name`, `email`, atau `job_title` |
| `function_id` | `string (UUID)` | Tidak | Filter berdasarkan divisi (`function_id`) |
| `role_code` | `string` | Tidak | Filter berdasarkan kode role (contoh: `ROLE_TEAM_LEADER`, `ROLE_PIC`) |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Opsi daftar pengguna berhasil diambil.",
  "data": [
    {
      "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
      "name": "Andi Pratama",
      "email": "pic.dev@pertamina.com",
      "job_title": "Senior Backend Engineer",
      "function_id": "11111111-2222-3333-4444-555555555555",
      "division": "IT Digital",
      "role_id": "22222222-3333-4444-5555-666666666666",
      "role_code": "ROLE_PIC",
      "role_name": "PIC Lead Developer"
    }
  ]
}
```

---

### `GET /users` — Daftar Pengguna (Paginated)

- **Tujuan:** Mengambil daftar pengguna dengan paginasi, pencarian, filter, serta summary jumlah user aktif & nonaktif.
- **Auth/Guard:** `authGuard` · permission `USER_VIEW`

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `page` | `number` | Tidak | Default `1` |
| `limit` | `number` | Tidak | Default `10`, maks `100` |
| `search` | `string` | Tidak | Cari di `name`, `email`, `job_title` |
| `sortBy` | `string` | Tidak | Default `created_at` |
| `sortOrder` | `'asc' \| 'desc'` | Tidak | Default `desc` |
| `role_id` | `string (UUID)` | Tidak | Filter berdasarkan role |
| `function_id` | `string (UUID)` | Tidak | Filter berdasarkan divisi |
| `status` atau `is_active` | `string` | Tidak | Menerima `ACTIVE`, `INACTIVE`, `NON_ACTIVE`, `true`, `false`, `1`, `0` |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Daftar akun pengguna berhasil diambil.",
  "data": [
    {
      "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
      "name": "Andi Pratama",
      "email": "pic.dev@pertamina.com",
      "job_title": "Senior Backend Engineer",
      "status": "ACTIVE",
      "is_active": true,
      "role_id": "22222222-3333-4444-5555-666666666666",
      "role_code": "ROLE_PIC",
      "role_name": "PIC Lead Developer",
      "function_id": "11111111-2222-3333-4444-555555555555",
      "division": "IT Digital",
      "assigned_projects_count": 1,
      "assigned_applications_count": 2,
      "created_at": "2026-10-27T04:00:00.000Z",
      "updated_at": "2026-10-27T04:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total_items": 12,
    "total_pages": 2,
    "has_next": true,
    "has_prev": false,
    "summary": {
      "total_users": 12,
      "active_users": 11,
      "inactive_users": 1
    }
  }
}
```

#### Catatan Frontend
- `meta.summary` bisa langsung dipakai untuk kartu statistik di atas tabel manajemen user (Total User, User Aktif, User Nonaktif) tanpa request tambahan.

---

### `GET /users/:userId` — Detail Pengguna

- **Tujuan:** Mengambil detail lengkap satu pengguna beserta array `assigned_projects` dan `assigned_applications`.
- **Auth/Guard:** `authGuard` · permission `USER_VIEW`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Detail akun pengguna berhasil diambil.",
  "data": {
    "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
    "name": "Andi Pratama",
    "email": "pic.dev@pertamina.com",
    "job_title": "Senior Backend Engineer",
    "status": "ACTIVE",
    "is_active": true,
    "role_id": "22222222-3333-4444-5555-666666666666",
    "role_code": "ROLE_PIC",
    "role_name": "PIC Lead Developer",
    "function_id": "11111111-2222-3333-4444-555555555555",
    "division": "IT Digital",
    "assigned_projects_count": 1,
    "assigned_applications_count": 1,
    "created_at": "2026-10-27T04:00:00.000Z",
    "updated_at": "2026-10-27T04:00:00.000Z",
    "assigned_projects": [
      {
        "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
        "project_name": "Core ERP Modernization",
        "division": "IT Digital",
        "assigned_at": "2026-10-28T02:10:00.000Z"
      }
    ],
    "assigned_applications": [
      {
        "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
        "application_name": "KMS Enterprise Portal",
        "application_type": "WEB_APPLICATION",
        "development_status": "DEVELOPMENT",
        "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
        "project_name": "Core ERP Modernization",
        "assigned_at": "2026-10-28T02:15:00.000Z"
      }
    ]
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `USER_NOT_FOUND` | `userId` tidak ditemukan |

---

### `POST /users` — Buat Pengguna Baru

- **Tujuan:** Mendaftarkan pengguna baru. Status akun otomatis di-set `ACTIVE` dan disinkronkan ke `PermissionCache`. Jika `project_ids` / `application_ids` diisi, user langsung ditugaskan dan dikirimi notifikasi real-time.
- **Auth/Guard:** `authGuard` · permission `USER_CREATE`
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `function_id` | `string (UUID)` | Ya | UUID divisi yang valid |
| `role_id` | `string (UUID)` | Ya | UUID role yang valid |
| `name` | `string` | Ya | 2–150 karakter |
| `email` | `string` | Ya | Email valid, maks 150 karakter, unik |
| `password` | `string` | Ya | 6–100 karakter |
| `job_title` | `string \| null` | Tidak | Maks 100 karakter |
| `project_ids` | `string[] (UUID)` | Tidak | Array UUID proyek yang langsung ditugaskan |
| `application_ids` | `string[] (UUID)` | Tidak | Array UUID aplikasi yang langsung ditugaskan |

#### Contoh Request

```json
{
  "function_id": "11111111-2222-3333-4444-555555555555",
  "role_id": "22222222-3333-4444-5555-666666666666",
  "name": "Rina Kusuma",
  "email": "rina.intern@pertamina.com",
  "password": "Password123!",
  "job_title": "Software Engineer Intern",
  "application_ids": ["cccccccc-dddd-eeee-ffff-000000000000"]
}
```

#### Contoh Response Sukses (`201 Created`)
Mengembalikan objek `UserItemDto` (sama seperti item pada `GET /users`).

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `FUNCTION_NOT_FOUND` | `function_id` tidak ada di database |
| `404` | `ROLE_NOT_FOUND` | `role_id` tidak ada di database |
| `409` | `EMAIL_ALREADY_EXISTS` | Email sudah dipakai user lain |
| `422` | `VALIDATION_ERROR` | Input tidak sesuai skema Zod |

---

### `PUT /users/:userId` — Perbarui Data & Status Pengguna

- **Tujuan:** Mengubah profil, role, divisi, password, status aktif/nonaktif, atau mengganti daftar proyek/aplikasi user.
- **Auth/Guard:** `authGuard` · permission `USER_UPDATE`
- **Content-Type:** `application/json`

#### Request Body (Semua Opsional)

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `function_id` | `string (UUID)` | Tidak | UUID divisi |
| `role_id` | `string (UUID)` | Tidak | UUID role |
| `name` | `string` | Tidak | 2–150 karakter |
| `email` | `string` | Tidak | Email valid, maks 150 karakter |
| `password` | `string` | Tidak | 6–100 karakter (kosongkan/jangan kirim jika tidak ganti password) |
| `job_title` | `string \| null` | Tidak | Maks 100 karakter |
| `status` | `'ACTIVE' \| 'INACTIVE' \| 'NON_ACTIVE' \| 'NON-ACTIVE'` | Tidak | Mengubah status akun |
| `is_active` | `boolean` | Tidak | Alternatif boolean untuk mengubah status (`true` = `ACTIVE`, `false` = `INACTIVE`). Jika dikirim bersamaan dengan `status`, `is_active` lebih diprioritaskan |
| `project_ids` | `string[] (UUID)` | Tidak | Jika dikirim, **mengganti penuh (replace)** seluruh penugasan proyek user |
| `application_ids` | `string[] (UUID)` | Tidak | Jika dikirim, **mengganti penuh (replace)** seluruh penugasan aplikasi user |

#### Contoh Request (Nonaktifkan User)

```json
{
  "status": "INACTIVE"
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `CANNOT_DEACTIVATE_SELF` | Admin mencoba menonaktifkan akunnya sendiri |
| `404` | `USER_NOT_FOUND` | `userId` tidak ditemukan |
| `404` | `FUNCTION_NOT_FOUND` / `ROLE_NOT_FOUND` | ID divisi/role tidak valid |
| `409` | `CONFLICT_DUPLICATE` | Email baru bentrok dengan user lain |

#### Catatan Frontend
- Begitu status user diubah ke `INACTIVE`, `PermissionCache` langsung diperbarui di memori (0 ms). Request berikutnya dari user tersebut akan langsung ditolak dengan `403 ACCOUNT_DEACTIVATED` dan cookie-nya dihapus.
- **Hati-hati:** Jangan mengirim `project_ids: []` atau `application_ids: []` saat hanya mengedit nama/status kecuali memang berniat menghapus semua penugasan user tersebut. Cukup omit field tersebut.

---

### `POST /users/:userId/projects` — Sinkronisasi Penugasan Proyek

- **Tujuan:** Mengganti (replace) daftar proyek yang ditugaskan ke user (`user_projects`). Proyek yang baru ditambahkan akan memicu notifikasi `PROJECT_ASSIGNED` ke user terkait.
- **Auth/Guard:** `authGuard` · permission `USER_UPDATE`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `project_ids` | `string[] (UUID)` | Ya | Array UUID proyek (kirim `[]` untuk menghapus semua penugasan proyek) |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Penugasan proyek pengguna berhasil diperbarui.",
  "data": {
    "user_id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
    "total_projects": 1,
    "projects": [
      {
        "id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
        "project_name": "Core ERP Modernization",
        "assigned_at": "2026-11-02T01:55:00.000Z"
      }
    ]
  }
}
```

---

### `POST /users/:userId/applications` — Sinkronisasi Penugasan Aplikasi

- **Tujuan:** Mengganti (replace) daftar aplikasi yang ditugaskan ke user (`user_applications`). Aplikasi yang baru ditambahkan akan memicu notifikasi `APPLICATION_ASSIGNED`.
- **Auth/Guard:** `authGuard` · permission `USER_UPDATE`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `application_ids` | `string[] (UUID)` | Ya | Array UUID aplikasi (kirim `[]` untuk menghapus semua penugasan aplikasi) |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Penugasan aplikasi pengguna berhasil diperbarui.",
  "data": {
    "user_id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
    "total_applications": 1,
    "applications": [
      {
        "id": "cccccccc-dddd-eeee-ffff-000000000000",
        "application_name": "KMS Enterprise Portal",
        "assigned_at": "2026-11-02T01:56:00.000Z"
      }
    ]
  }
}
```

---

### `DELETE /users/:userId` — Hapus / Nonaktifkan Akun Pengguna

- **Tujuan:** Menghapus akun pengguna secara permanen **jika belum memiliki riwayat versi atau log approval**. Jika user sudah pernah membuat versi atau melakukan approval, akun **tidak dihapus** demi keutuhan jejak audit kriptografi, melainkan otomatis diubah menjadi `INACTIVE`.
- **Auth/Guard:** `authGuard` · permission `USER_DELETE`

#### Contoh Response Sukses (`200 OK`) — Mode Hard Delete

```json
{
  "success": true,
  "message": "Operasi penghapusan/penonaktifan akun pengguna berhasil.",
  "data": {
    "mode": "DELETED",
    "user_id": "a8098c1a-f86e-11da-bd1a-00112444be1e"
  }
}
```

#### Contoh Response Sukses (`200 OK`) — Mode Auto-Deactivated (Ada Jejak Audit)

```json
{
  "success": true,
  "message": "Operasi penghapusan/penonaktifan akun pengguna berhasil.",
  "data": {
    "mode": "DEACTIVATED",
    "user_id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
    "status": "INACTIVE",
    "is_active": false,
    "note": "Akun memiliki riwayat jejak audit kriptografi sehingga statusnya diubah menjadi INACTIVE."
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `CANNOT_DELETE_SELF` | Mencoba menghapus akun sendiri yang sedang login |
| `404` | `USER_NOT_FOUND` | `userId` tidak ditemukan |
| `400` | `RESTRICTED_RELATION` | User masih terdaftar sebagai `pic_id` aplikasi aktif atau `team_leader_id` proyek |

#### Catatan Frontend
- Periksa `data.mode` dari response (`DELETED` vs `DEACTIVATED`) untuk menampilkan toast yang tepat ke Admin (mis. *"Akun dihapus"* vs *"Akun dinonaktifkan karena memiliki riwayat audit"*).
