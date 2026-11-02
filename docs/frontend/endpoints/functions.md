# Endpoints · Functions / Divisi (`/api/v1/functions`)

Modul level tertinggi dalam hierarki organisasi KMS (`Function / Divisi` → `Project` → `Application`). Digunakan untuk mengelola divisi perusahaan (seperti *IT Digital*, *Finance*, *Human Capital*). Lihat alur di [flows/03-setup-organisasi.md](../flows/03-setup-organisasi.md).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `GET` | `/functions` | `authGuard` · `FUNCTION_VIEW` | Daftar divisi dengan paginasi, pencarian, dan jumlah proyek & user |
| `GET` | `/functions/:functionId` | `authGuard` · `FUNCTION_VIEW` | Detail divisi beserta daftar proyek di bawahnya |
| `POST` | `/functions` | `authGuard` · `FUNCTION_CREATE` | Buat divisi baru |
| `PUT` | `/functions/:functionId` | `authGuard` · `FUNCTION_UPDATE` | Perbarui nama atau deskripsi divisi |
| `DELETE` | `/functions/:functionId` | `authGuard` · `FUNCTION_DELETE` | Hapus divisi (ditolak jika masih memiliki proyek atau user) |

---

### `GET /functions` — Daftar Divisi (Paginated)

- **Tujuan:** Mengambil daftar divisi lengkap dengan hitungan `projects_count` dan `users_count`. Juga dipakai untuk mengisi dropdown pilih divisi pada form User dan Project (gunakan `?limit=100`).
- **Auth/Guard:** `authGuard` · permission `FUNCTION_VIEW`

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `page` | `number` | Tidak | Default `1` |
| `limit` | `number` | Tidak | Default `10`, maks `100` (gunakan `100` untuk dropdown) |
| `search` | `string` | Tidak | Cari di `name` atau `description` |
| `sortBy` | `string` | Tidak | Default `created_at` |
| `sortOrder` | `'asc' \| 'desc'` | Tidak | Default `desc` |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Daftar divisi berhasil diambil.",
  "data": [
    {
      "id": "11111111-2222-3333-4444-555555555555",
      "name": "IT Digital & Enterprise Architecture",
      "description": "Divisi pengelola sistem teknologi informasi dan arsitektur digital",
      "projects_count": 4,
      "users_count": 15,
      "created_at": "2026-10-27T04:00:00.000Z",
      "updated_at": "2026-10-27T04:00:00.000Z"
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

---

### `GET /functions/:functionId` — Detail Divisi

- **Tujuan:** Mengambil detail satu divisi beserta array `projects` yang bernaung di bawahnya.
- **Auth/Guard:** `authGuard` · permission `FUNCTION_VIEW`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Detail divisi berhasil diambil.",
  "data": {
    "id": "11111111-2222-3333-4444-555555555555",
    "name": "IT Digital & Enterprise Architecture",
    "description": "Divisi pengelola sistem teknologi informasi",
    "projects_count": 1,
    "users_count": 15,
    "created_at": "2026-10-27T04:00:00.000Z",
    "updated_at": "2026-10-27T04:00:00.000Z",
    "projects": [
      {
        "id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
        "project_name": "Core ERP Modernization",
        "description": "Modernisasi modul keuangan dan logistik",
        "image_url": "/storage/public/projects/77777777-8888-9999-aaaa-bbbbbbbbbbbb/images/banner.png",
        "created_at": "2026-10-28T01:00:00.000Z"
      }
    ]
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `FUNCTION_NOT_FOUND` | `functionId` tidak ditemukan |

---

### `POST /functions` — Buat Divisi Baru

- **Tujuan:** Menambahkan divisi baru ke dalam organisasi.
- **Auth/Guard:** `authGuard` · permission `FUNCTION_CREATE`
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `name` | `string` | Ya | 3–100 karakter, unik |
| `description` | `string \| null` | Tidak | Maks 500 karakter |

#### Contoh Request

```json
{
  "name": "Finance & Accounting",
  "description": "Divisi keuangan dan akuntansi korporat"
}
```

#### Contoh Response Sukses (`201 Created`)
Mengembalikan objek `FunctionItemDto`.

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `409` | `FUNCTION_ALREADY_EXISTS` | Nama divisi sudah terdaftar |
| `422` | `VALIDATION_ERROR` | Nama kurang dari 3 karakter atau melebihi batas |

---

### `PUT /functions/:functionId` — Perbarui Divisi

- **Tujuan:** Mengubah nama atau deskripsi divisi.
- **Auth/Guard:** `authGuard` · permission `FUNCTION_UPDATE`
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `name` | `string` | Tidak | 3–100 karakter, unik |
| `description` | `string \| null` | Tidak | Maks 500 karakter |

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `FUNCTION_NOT_FOUND` | `functionId` tidak ditemukan |
| `409` | `FUNCTION_ALREADY_EXISTS` | Nama baru sudah dipakai divisi lain |

---

### `DELETE /functions/:functionId` — Hapus Divisi

- **Tujuan:** Menghapus divisi yang masih kosong (belum memiliki proyek maupun user).
- **Auth/Guard:** `authGuard` · permission `FUNCTION_DELETE`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Divisi berhasil dihapus.",
  "data": null
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `FUNCTION_HAS_DEPENDENCIES` | `projects_count > 0` atau `users_count > 0` |
| `404` | `FUNCTION_NOT_FOUND` | `functionId` tidak ditemukan |

#### Catatan Frontend
- Disable tombol **Delete** pada divisi jika `projects_count > 0 || users_count > 0`.
