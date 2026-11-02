# Endpoints · Application Versions (`/api/v1/applications/:appId/versions`)

Modul pengelolaan siklus hidup versi dokumentasi aplikasi (`DRAFT` → `IN_REVIEW` → `PUBLISHED` / `REJECTED`), termasuk fitur **Deep-Cloning (`addVersion`)** dan **Pengajuan Review (`submit`)**. Lihat penjelasan alur lengkap di [flows/05-versioning.md](../flows/05-versioning.md).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `GET` | `/applications/:appId/versions` | `authGuard` · `VERSION_VIEW` · `requireResourceAccess('application')` | Daftar semua versi milik satu aplikasi (paginated) |
| `GET` | `/applications/:appId/versions/:versionId` | `authGuard` · `VERSION_VIEW` · `requireResourceAccess('application')` | Detail satu versi beserta riwayat `approval_logs` kriptografi |
| `POST` | `/applications/:appId/versions` | `authGuard` · `VERSION_CREATE` · `requireResourceAccess('application')` | Buat versi `DRAFT` baru dengan men-deep-clone seluruh 10 section + file dari versi aktif (`is_active: true`) |
| `POST` | `/applications/:appId/versions/:versionId/submit` | `authGuard` · `VERSION_SUBMIT` · `requireResourceAccess('application')` | Ajukan versi `DRAFT` / `REJECTED` ke tahap `IN_REVIEW` (sekaligus menandatangani Tier 1 `PIC`) |
| `DELETE` | `/applications/:appId/versions/:versionId` | `authGuard` · `VERSION_DELETE` · `requireResourceAccess('application')` | Hapus versi yang masih berstatus `DRAFT` atau `REJECTED` |

---

### `GET /applications/:appId/versions` — Daftar Versi Aplikasi

- **Tujuan:** Mengambil daftar versi dari suatu aplikasi dengan paginasi dan filter status.
- **Auth/Guard:** `authGuard` · permission `VERSION_VIEW` · `requireResourceAccess('application')`

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `page` | `number` | Tidak | Default `1` |
| `limit` | `number` | Tidak | Default `10`, maks `100` |
| `search` | `string` | Tidak | Cari di `version_number` atau `change_note` |
| `status` | `string` | Tidak | Filter `DRAFT`, `IN_REVIEW`, `PUBLISHED`, atau `REJECTED` |
| `sortBy` | `string` | Tidak | Default `created_at` |
| `sortOrder` | `'asc' \| 'desc'` | Tidak | Default `desc` |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Daftar versi aplikasi berhasil diambil.",
  "data": [
    {
      "id": "v2222222-3333-4444-5555-666666666666",
      "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
      "version_number": "1.1.0",
      "status": "DRAFT",
      "is_active": false,
      "change_note": "Penambahan modul integrasi SAP dan pembaruan arsitektur.",
      "created_by": {
        "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
        "name": "Andi Pratama",
        "email": "pic.dev@pertamina.com"
      },
      "created_at": "2026-11-01T10:00:00.000Z",
      "updated_at": "2026-11-01T10:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total_items": 2,
    "total_pages": 1,
    "has_next": false,
    "has_prev": false
  }
}
```

---

### `GET /applications/:appId/versions/:versionId` — Detail Versi & Jejak Approval

- **Tujuan:** Mengambil metadata satu versi beserta array kronologis `approval_logs` (termasuk kode approval, hash SHA-256, dan signature HMAC).
- **Auth/Guard:** `authGuard` · permission `VERSION_VIEW` · `requireResourceAccess('application')`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Detail versi aplikasi berhasil diambil.",
  "data": {
    "id": "v1111111-2222-3333-4444-555555555555",
    "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
    "version_number": "1.0.0",
    "status": "PUBLISHED",
    "is_active": true,
    "change_note": "Inisialisasi versi perdana dokumentasi sistem.",
    "created_by": {
      "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
      "name": "Andi Pratama",
      "email": "pic.dev@pertamina.com"
    },
    "created_at": "2026-10-28T02:00:00.000Z",
    "updated_at": "2026-10-29T08:00:00.000Z",
    "approval_logs": [
      {
        "id": "log-1111",
        "approval_code": "APR-20261029-A1B2C3",
        "tier_level": "PIC",
        "action": "APPROVED",
        "comments": "Diajukan dan disetujui oleh PIC Utama (Tier 1 Submitter).",
        "content_hash": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
        "signature_hash": "d4735e3a265e16eee03f59718b9b5d03019c07d8b6c51f90da3a666eec13ab35",
        "approver": {
          "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
          "name": "Andi Pratama",
          "email": "pic.dev@pertamina.com",
          "job_title": "Senior Backend Engineer"
        },
        "action_at": "2026-10-29T07:30:00.000Z"
      }
    ]
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `VERSION_NOT_FOUND` | `versionId` tidak ditemukan pada `appId` tersebut |

---

### `POST /applications/:appId/versions` — Buat Versi Baru via Deep-Cloning (`addVersion`)

- **Tujuan:** Membuat versi `DRAFT` baru dengan nomor SemVer manual (mis. `1.1.0` atau `2.0.0`).
  - Jika aplikasi sudah memiliki versi aktif (`is_active: true`), seluruh **10 section dokumentasi** (termasuk relasi Role ↔ Feature, Flows, Screens, dan Documents) beserta **file fisiknya di disk** akan di-*deep-clone* ke versi baru ini secara atomik.
  - Memicu notifikasi `VERSION_DRAFT_CREATED` ke anggota tim aplikasi.
- **Auth/Guard:** `authGuard` · permission `VERSION_CREATE` · `requireResourceAccess('application')`
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `version_number` | `string` | Ya | Harus mengikuti regex SemVer `^\d+\.\d+\.\d+$` (contoh: `"1.0.1"`, `"1.1.0"`, `"2.0.0"`) |
| `change_note` | `string` | Ya | Minimal 5 karakter |

#### Contoh Request

```json
{
  "version_number": "1.1.0",
  "change_note": "Penambahan dokumentasi fitur Single Sign-On dan update diagram arsitektur."
}
```

#### Contoh Response Sukses (`201 Created`)
Mengembalikan objek `VersionItemDto` dari versi `DRAFT` yang baru dibuat.

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `ACTIVE_DRAFT_EXISTS` | Masih ada versi lain di aplikasi ini yang berstatus `DRAFT` atau `IN_REVIEW` (aturan **Single Pipeline**) |
| `409` | `VERSION_ALREADY_EXISTS` | `version_number` sudah pernah dipakai di aplikasi ini |
| `422` | `VALIDATION_ERROR` | Format `version_number` bukan `X.Y.Z` atau `change_note` < 5 karakter |

---

### `POST /applications/:appId/versions/:versionId/submit` — Ajukan Versi ke Review (Tier 1 Sign-off)

- **Tujuan:** Mengajukan versi berstatus `DRAFT` atau `REJECTED` ke alur persetujuan berjenjang.
  - Hanya **PIC Utama (`app.pic_id`)** atau **`ROLE_SUPER_ADMIN`** yang boleh mengeksekusi endpoint ini.
  - Backend menghitung SHA-256 `content_hash` + HMAC-SHA256 `signature_hash` atas seluruh 10 section, mencatat log approval **Tier 1 (`PIC` = `APPROVED`)**, dan mengubah status versi menjadi `IN_REVIEW` (atau langsung `PUBLISHED` + `is_active: true` jika `app.approval_tier_target === 'PIC'`).
  - Memicu notifikasi `VERSION_SUBMITTED` atau `VERSION_RESUBMITTED` ke approver tier berikutnya (Team Leader).
- **Auth/Guard:** `authGuard` · permission `VERSION_SUBMIT` · `requireResourceAccess('application')`
- **Content-Type:** `application/json`

#### Request Body (Opsional)

| Field | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `comments` | `string` | Tidak | Catatan pengajuan dari PIC (default otomatis diisi jika dikosongkan) |

#### Contoh Request

```json
{
  "comments": "Seluruh 10 section dokumentasi v1.1.0 telah dilengkapi dan siap ditinjau."
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Versi dokumen berhasil diajukan dan ditandatangani secara kriptografi oleh PIC (Tier 1).",
  "data": {
    "id": "v2222222-3333-4444-5555-666666666666",
    "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
    "version_number": "1.1.0",
    "status": "IN_REVIEW",
    "is_active": false,
    "change_note": "Penambahan dokumentasi fitur Single Sign-On.",
    "created_by": {
      "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
      "name": "Andi Pratama",
      "email": "pic.dev@pertamina.com"
    },
    "created_at": "2026-11-01T10:00:00.000Z",
    "updated_at": "2026-11-01T11:00:00.000Z",
    "tier_1_approval": {
      "approval_code": "APR-20261101-F9E8D7",
      "tier_level": "PIC",
      "action": "APPROVED",
      "content_hash": "3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b",
      "signature_hash": "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918",
      "action_at": "2026-11-01T11:00:00.000Z"
    }
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `INVALID_VERSION_STATE` | Versi sudah `IN_REVIEW` atau `PUBLISHED` |
| `403` | `FORBIDDEN` | Pemanggil punya permission `VERSION_SUBMIT` tetapi **bukan** `app.pic_id` (dan bukan Super Admin) |
| `404` | `VERSION_NOT_FOUND` | Versi tidak ditemukan |

---

### `DELETE /applications/:appId/versions/:versionId` — Hapus Versi Draft

- **Tujuan:** Menghapus versi yang belum dipublikasikan dan tidak sedang direview (`DRAFT` atau `REJECTED`) beserta direktori file fisiknya.
- **Auth/Guard:** `authGuard` · permission `VERSION_DELETE` · `requireResourceAccess('application')`

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `CANNOT_DELETE_PUBLISHED_VERSION` | Versi berstatus `PUBLISHED` (permanen) |
| `400` | `VERSION_IN_REVIEW` | Versi sedang berstatus `IN_REVIEW` |
| `404` | `VERSION_NOT_FOUND` | Versi tidak ditemukan |
