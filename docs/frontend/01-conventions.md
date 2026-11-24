# 01 · Konvensi API

Aturan yang berlaku di **semua** endpoint. Dokumen per-endpoint hanya menjelaskan yang spesifik, selebihnya rujuk ke sini.

## 1. Response envelope

**Sukses**
```json
{
  "success": true,
  "message": "Applications retrieved successfully",
  "data": { },
  "meta": { }
}
```
- `data` bisa object, array, atau `null` (contoh: logout).
- `meta` **hanya ada** di endpoint list yang dipaginasi.
- `message` itu teks untuk manusia. **Jangan** dipakai untuk logika (pakai `error` code atau status HTTP).

**Error**
```json
{
  "success": false,
  "message": "Validasi gagal — email: Format email tidak valid.",
  "error": "VALIDATION_ERROR",
  "details": [{ "field": "email", "message": "Format email tidak valid." }]
}
```
- Pakai field **`error`** (string konstan) buat logika UI. `message` untuk `422` otomatis merangkum field yang gagal, sementara `details` berisi daftar lengkap `{ field, message }`.
- Di frontend, semua form menggunakan `<form novalidate>` dan composable `useFormValidation.ts` (`applyServerValidationErrors`) untuk menampilkan error inline per field.
- Di mode `development`, error 500 menyertakan `details.stack`.

## 2. Pagination, search, sort

Berlaku untuk endpoint list (`GET /functions`, `/projects`, `/applications`, `/users`, dst.).

| Query | Default | Aturan |
|---|---|---|
| `page` | `1` | minimal 1 |
| `limit` | `10` | min 1, **max 100** (di atasnya dipotong ke 100, bukan error) |
| `search` | – | string kosong diabaikan |
| `sortBy` | `created_at` | nama kolom; kolom tidak valid bisa menyebabkan error/diabaikan, cek tiap endpoint |
| `sortOrder` | `desc` | `asc` / `desc` |

`meta`:
```json
{ "page": 1, "limit": 10, "total_items": 45, "total_pages": 5, "has_next": true, "has_prev": false }
```

## 3. Penamaan & format data

- Field JSON memakai **snake_case** (`pic_id`, `created_at`, `total_items`).
- ID = **UUID v4** (string).
- Tanggal = ISO 8601 string (UTC).
- Enum selalu **UPPER_SNAKE_CASE** dan dikirim apa adanya.

## 4. Error code umum

Status HTTP + `error` code. Yang spesifik endpoint ada di dokumen masing-masing.

### Guard & infrastruktur
| HTTP | `error` | Arti | Tindakan FE |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | Cookie tidak ada | Redirect login |
| 401 | `INVALID_TOKEN` | JWT invalid / kedaluwarsa | Redirect login |
| 401 | `INVALID_CREDENTIALS` | Email/password salah (login) | Tampilkan di form login |
| 403 | `ACCOUNT_DEACTIVATED` | User di-nonaktifkan (cookie dihapus) | Redirect login + info |
| 403 | `FORBIDDEN` | Permission code tidak dimiliki role | Sembunyikan fitur, toast |
| 403 | `FORBIDDEN_RESOURCE` | Resource di luar scope (divisi/project/app lain) atau bukan pejabat approval yang ditugaskan (`pic_id`/`team_leader_id`/`manager_id`/`vp_id`) | Toast / halaman akses ditolak |
| 400 | `BAD_REQUEST` | ID project/app tidak disertakan | Bug FE |
| 404 | `NOT_FOUND` | Route / record tidak ada | – |
| 422 | `VALIDATION_ERROR` | Body/query gagal validasi Zod | Map `details[].field` ke input |
| 429 | `RATE_LIMIT_EXCEEDED` | Terlalu banyak request | Retry nanti |
| 500 | `INTERNAL_SERVER_ERROR` / `INTERNAL_ERROR` | Error server | Toast generik |

### Error dari database (otomatis)
| HTTP | `error` | Arti |
|---|---|---|
| 409 | `CONFLICT_DUPLICATE` | Data unik sudah ada |
| 404 | `NOT_FOUND` | Record tidak ditemukan |
| 400 | `RESTRICTED_RELATION` | Masih punya relasi aktif, tidak bisa dihapus |

### Upload
| HTTP | `error` | Arti |
|---|---|---|
| 400 | `FILE_TOO_LARGE` | Melebihi batas (default **25 MB**, konfigurasi `MAX_FILE_SIZE_MB`) |
| 400 | `INVALID_FILE_FORMAT` | Tipe berkas tidak diizinkan |
| 400 | `UPLOAD_ERROR` | Error Multer lainnya (misal field name salah) |
| 400 | `IMAGE_REQUIRED` / `PREVIEW_REQUIRED` | File wajib tapi tidak dikirim |
| 404 | `PHYSICAL_FILE_MISSING` | Record ada tapi file fisik hilang (download) |

### Domain
| HTTP | `error` | Arti |
|---|---|---|
| 404 | `*_NOT_FOUND` | `FUNCTION`, `PROJECT`, `APPLICATION`, `VERSION`, `USER`, `ROLE`, `FEATURE`, `FLOW`, `SCREEN`, `LINK`, `ARCHITECTURE_LAYER`, `TECH_STACK`, `HISTORY`, `MEMBER`, `TEAM_MEMBER`, `DOCUMENT`, `NOTIFICATION` |
| 409 | `EMAIL_ALREADY_EXISTS`, `FUNCTION_ALREADY_EXISTS`, `ROLE_CODE_EXISTS`, `VERSION_ALREADY_EXISTS` | Duplikat |
| 400 | `ACTIVE_DRAFT_EXISTS` | Sudah ada versi non-published (single pipeline) |
| 400 | `VERSION_IN_REVIEW` | Versi sedang direview |
| 422 | `IMMUTABLE_VERSION` | Versi bukan DRAFT sehingga tidak boleh diedit |
| 422 | `INCOMPLETE_APPROVAL_CHAIN` | Pejabat pada rantai approval sampai `approval_tier_target` masih kosong saat submit |
| 400 / 422 | `INVALID_VERSION_STATE` | Transisi status tidak valid |
| 400 | `CANNOT_DELETE_PUBLISHED_VERSION` | Versi PUBLISHED permanen |
| 400 | `ALL_TIERS_ALREADY_APPROVED` | Semua tier sudah approve |
| 400 | `PROJECT_HAS_APPLICATIONS`, `FUNCTION_HAS_DEPENDENCIES`, `APPLICATION_HAS_PUBLISHED_VERSIONS` | Hapus ditolak karena ada dependensi |
| 400 | `ROLE_IN_USE`, `CANNOT_DELETE_SYSTEM_ROLE` | Role tidak bisa dihapus |
| 400 | `CANNOT_DELETE_SELF`, `CANNOT_DEACTIVATE_SELF` | Aksi ke akun sendiri dilarang |
| 400 | `CANNOT_REMOVE_PIC` | PIC aplikasi tidak bisa di-unassign (ganti PIC dulu) |

> [!TIP]
> Cara pakai di FE: tangani `status` untuk perilaku global (401/403/429), `error` untuk pesan spesifik fitur, dan `details` untuk validasi per field.

## 5. Enum & status

| Enum | Nilai |
|---|---|
| `VersionStatus` | `DRAFT`, `IN_REVIEW`, `PUBLISHED`, `REJECTED` |
| `ApprovalTier` | `PIC` → `TEAM_LEADER` → `MANAGER` → `VP` (berurutan) |
| `ApprovalAction` | `APPROVED`, `REJECTED` |
| `ApplicationType` | `WEB_APPLICATION`, `MOBILE_APPLICATION`, `BACKEND_SERVICE`, `INTEGRATION_SYSTEM` |
| `DevelopmentStatus` | `DEVELOPMENT`, `PRODUCTION`, `MAINTENANCE`, `DEPRECATED` |
| `UserStatus` | `ACTIVE`, `INACTIVE` (input juga menerima `NON_ACTIVE`, `true/false`, `1/0`) |
| Role sistem | `ROLE_SUPER_ADMIN`, `ROLE_VP`, `ROLE_MANAGER`, `ROLE_TEAM_LEADER`, `ROLE_DEVELOPER` (+ role custom, contoh `ROLE_INTERN`) |

Siklus status versi:

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Application dibuat (v1.0.0) / addVersion
    DRAFT --> IN_REVIEW: submit
    IN_REVIEW --> IN_REVIEW: approve tier non-final
    IN_REVIEW --> PUBLISHED: approve tier akhir
    IN_REVIEW --> REJECTED: reject
    DRAFT --> [*]: delete draft
    PUBLISHED --> [*]: immutable, permanen
```
> Detail transisi (termasuk apa yang terjadi setelah `REJECTED`) ada di [flows/05-versioning.md](./flows/05-versioning.md) dan [flows/06-approval.md](./flows/06-approval.md).

## 6. Upload & file

- Upload memakai `multipart/form-data` (jangan set `Content-Type` manual).
- File **publik** (logo project, icon app, screen, flow image) diakses langsung: `{HOST}/storage/public/...`.
- File **privat** (dokumen aplikasi) hanya lewat endpoint download dengan cookie auth.
- Detail: [flows/09-upload-dokumen.md](./flows/09-upload-dokumen.md).

## 7. Tiga guard backend (sebagai gambaran untuk UI)

```mermaid
flowchart LR
    R[Request] --> A{authGuard}
    A -- "401 / 403 ACCOUNT_DEACTIVATED" --> X[Ditolak]
    A --> P{requirePermission}
    P -- "403 FORBIDDEN" --> X
    P --> S{requireResourceAccess}
    S -- "403 FORBIDDEN_RESOURCE" --> X
    S --> OK[Controller → Service]
```

1. **authGuard**: cookie valid dan user aktif.
2. **requirePermission(code)**: role user punya permission code (lihat [permissions-matrix.md](./permissions-matrix.md)).
3. **requireResourceAccess**: project/app berada dalam scope user (divisi, penugasan).
