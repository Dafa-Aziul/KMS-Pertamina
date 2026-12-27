# Endpoints · Roles & Permissions (`/api/v1/roles`)

Modul manajemen Role dinamis dan matriks Permission (PBAC). Perubahan permission pada role akan memanggil `PermissionCache.refresh()` setelah transaksi database commit sehingga langsung berlaku di memori tanpa restart server. Lihat alur lengkap di [flows/08-role-permission.md](../flows/08-role-permission.md) dan tabel [permissions-matrix.md](../permissions-matrix.md).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `GET` | `/roles/permissions` | `authGuard` · `ROLE_VIEW` | Katalog seluruh master permission (39 kode aktif) dikelompokkan per modul |
| `GET` | `/roles` | `authGuard` · `ROLE_VIEW` | Daftar semua role (system & custom) beserta daftar permission dan jumlah user |
| `GET` | `/roles/:roleId` | `authGuard` · `ROLE_VIEW` | Detail satu role beserta daftar permission-nya |
| `POST` | `/roles` | `authGuard` · `ROLE_CREATE` | Buat role custom baru (mis. `ROLE_INTERN`) beserta permission awal |
| `PUT` | `/roles/:roleId` | `authGuard` · `ROLE_UPDATE` | Ubah nama dan deskripsi role |
| `PUT` | `/roles/:roleId/permissions` | `authGuard` · `ROLE_UPDATE_PERMISSIONS` | Ganti matriks permission suatu role secara dinamis + refresh `PermissionCache` |
| `DELETE` | `/roles/:roleId` | `authGuard` · `ROLE_DELETE` | Hapus role custom (role sistem & role yang masih dipakai user tidak bisa dihapus) |

---

### `GET /roles/permissions` — Katalog Master Permission

- **Tujuan:** Mengambil seluruh master permission yang tersedia di sistem, baik dalam bentuk flat (`items`) maupun terelompok per modul (`grouped_by_module`) untuk merender matriks checkbox di halaman pengaturan Role.
- **Auth/Guard:** `authGuard` · permission `ROLE_VIEW`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Katalog master hak akses (permissions) berhasil diambil.",
  "data": {
    "total_permissions": 39,
    "grouped_by_module": [
      {
        "module": "APPLICATION",
        "permissions": [
          {
            "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
            "permission_code": "APPLICATION_ASSIGN_USER",
            "permission_name": "Assign Users to Application",
            "module": "APPLICATION",
            "type": "ACTION",
            "description": "Menugaskan developer/intern ke aplikasi"
          }
        ]
      }
    ],
    "items": [
      {
        "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
        "permission_code": "APPLICATION_ASSIGN_USER",
        "permission_name": "Assign Users to Application",
        "module": "APPLICATION",
        "type": "ACTION",
        "description": "Menugaskan developer/intern ke aplikasi"
      }
    ]
  }
}
```

---

### `GET /roles` — Daftar Semua Role

- **Tujuan:** Mengambil seluruh role (diurutkan `is_system: desc`, lalu `created_at: asc`) beserta jumlah pengguna dan daftar permission yang dimiliki masing-masing role.
- **Auth/Guard:** `authGuard` · permission `ROLE_VIEW`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Daftar peran (roles) dan hak akses berhasil diambil.",
  "data": [
    {
      "id": "22222222-3333-4444-5555-666666666666",
      "role_name": "Developer / Pegawai Teknis",
      "role_code": "ROLE_DEVELOPER",
      "description": "Pegawai teknis / developer aplikasi (otomatis mendapat hak PIC penuh pada aplikasi tempat ia ditunjuk sebagai pic_id)",
      "is_system": true,
      "users_count": 5,
      "permissions_count": 17,
      "permission_codes": [
        "FUNCTION_VIEW",
        "PROJECT_VIEW",
        "APPLICATION_VIEW"
      ],
      "permissions": [
        {
          "id": "11111111-2222-3333-4444-555555555555",
          "permission_code": "FUNCTION_VIEW",
          "permission_name": "View Functions",
          "module": "FUNCTION",
          "type": "READ"
        }
      ],
      "created_at": "2026-10-27T04:00:00.000Z",
      "updated_at": "2026-10-27T04:00:00.000Z"
    }
  ]
}
```

---

### `GET /roles/:roleId` — Detail Role

- **Tujuan:** Mengambil detail satu role berdasarkan UUID.
- **Auth/Guard:** `authGuard` · permission `ROLE_VIEW`

#### Contoh Response Sukses (`200 OK`)
Mengembalikan satu objek role dengan struktur identik seperti elemen pada `GET /roles`.

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `ROLE_NOT_FOUND` | `roleId` tidak ditemukan |

---

### `POST /roles` — Buat Role Custom Baru

- **Tujuan:** Membuat role baru (`is_system` otomatis `false`), menetapkan permission awal, dan me-refresh `PermissionCache`.
- **Auth/Guard:** `authGuard` · permission `ROLE_CREATE`
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `role_name` | `string` | Ya | 2–100 karakter |
| `role_code` | `string` | Ya | 3–50 karakter, otomatis di-uppercase dan spasi diubah menjadi `_` (contoh: `"role intern"` → `"ROLE_INTERN"`) |
| `description` | `string \| null` | Tidak | Deskripsi role |
| `permission_ids` | `string[] (UUID)` | Tidak | Daftar UUID permission (bisa dipakai sendiri atau digabung dengan `permission_codes`) |
| `permission_codes` | `string[]` | Tidak | Daftar kode permission seperti `["APPLICATION_VIEW", "DOC_SECTION_ABOUT_EDIT"]` |

#### Contoh Request

```json
{
  "role_name": "Anak Magang (Intern Developer)",
  "role_code": "ROLE_INTERN",
  "description": "Bisa melihat proyek induk dan mengedit dokumentasi aplikasi yang ditugaskan",
  "permission_codes": [
    "FUNCTION_VIEW",
    "PROJECT_VIEW",
    "APPLICATION_VIEW",
    "VERSION_VIEW",
    "DOC_SECTION_ABOUT_EDIT",
    "DOC_SECTION_FEATURES_EDIT"
  ]
}
```

#### Contoh Response Sukses (`201 Created`)
Mengembalikan objek `RoleDto` baru lengkap dengan `permission_codes` dan `permissions`.

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `409` | `ROLE_CODE_EXISTS` | `role_code` sudah terdaftar |
| `422` | `VALIDATION_ERROR` | Input tidak valid |

---

### `PUT /roles/:roleId` — Ubah Nama, Deskripsi, dan/atau Permissions Role (Unified All-in-One)

- **Tujuan:** Memperbarui `role_name`, `description`, dan/atau matriks `permission_codes` secara atomik dalam 1 request. Frontend yang memiliki form gabungan (edit nama + centang permission) dapat mengirimkan seluruh data ke endpoint ini saat tombol "Simpan" ditekan.
- **Auth/Guard:** `authGuard` · permission `ROLE_UPDATE` (jika hanya update nama/deskripsi) dan `ROLE_UPDATE_PERMISSIONS` (jika menyertakan `permission_codes` atau `permission_ids`).
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `role_name` | `string` | Tidak | 2–100 karakter |
| `description` | `string \| null` | Tidak | Deskripsi peran/role |
| `permission_codes` | `string[]` | Tidak | Array kode permission yang ingin ditetapkan (otomatis atomik & refresh cache) |
| `permission_ids` | `string[] (UUID)` | Tidak | Array UUID permission |

#### Contoh Request (All-in-One Form Submit)

```json
{
  "role_name": "Intern IT Developer",
  "description": "Mahasiswa magang divisi IT Digital",
  "permission_codes": [
    "FUNCTION_VIEW",
    "PROJECT_VIEW",
    "APPLICATION_VIEW",
    "VERSION_VIEW",
    "DOC_SECTION_ABOUT_EDIT"
  ]
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `403` | `FORBIDDEN` / `FORBIDDEN_PERMISSION_ESCALATION` | Menyertakan `permission_codes` tanpa izin `ROLE_UPDATE_PERMISSIONS` atau mencoba memberikan izin yang tidak dimiliki peran pemanggil |
| `403` | `CANNOT_MODIFY_SYSTEM_ROLE` | Non-Super Admin mencoba mengubah peran inti sistem (`is_system: true`) |
| `404` | `ROLE_NOT_FOUND` | `roleId` tidak ditemukan |

---

### `PUT /roles/:roleId/permissions` — Update Matriks Permission Role

- **Tujuan:** Mengganti seluruh daftar permission milik suatu role di dalam transaksi atomik, lalu memanggil `PermissionCache.refresh()`.
- **Auth/Guard:** `authGuard` · permission `ROLE_UPDATE_PERMISSIONS`
- **Content-Type:** `application/json`

#### Request Body
Wajib menyertakan **minimal salah satu** dari `permission_ids` atau `permission_codes`:

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `permission_ids` | `string[] (UUID)` | Kondisional | Array UUID permission |
| `permission_codes` | `string[]` | Kondisional | Array kode string permission (rekomendasi untuk frontend karena lebih mudah dibaca) |

#### Contoh Request

```json
{
  "permission_codes": [
    "FUNCTION_VIEW",
    "PROJECT_VIEW",
    "APPLICATION_VIEW",
    "VERSION_VIEW",
    "DOC_SECTION_ABOUT_EDIT"
  ]
}
```

#### Contoh Response Sukses (`200 OK`)
Mengembalikan objek `RoleDto` dengan daftar permission yang sudah diperbarui.

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `ROLE_NOT_FOUND` | `roleId` tidak ditemukan |
| `422` | `VALIDATION_ERROR` | Baik `permission_ids` maupun `permission_codes` tidak dikirim |

---

### `DELETE /roles/:roleId` — Hapus Role Custom

- **Tujuan:** Menghapus role custom yang tidak memiliki user aktif dan me-refresh `PermissionCache`.
- **Auth/Guard:** `authGuard` · permission `ROLE_DELETE`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Peran berhasil dihapus.",
  "data": null
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `CANNOT_DELETE_SYSTEM_ROLE` | Role memiliki `is_system: true` (5 role utama sistem tidak bisa dihapus) |
| `400` | `ROLE_IN_USE` | Masih ada user (`users_count > 0`) yang menggunakan role ini |
| `404` | `ROLE_NOT_FOUND` | `roleId` tidak ditemukan |

#### Catatan Frontend
- Sembunyikan atau disable tombol **Delete** pada baris role jika `role.is_system === true` atau `role.users_count > 0`.
