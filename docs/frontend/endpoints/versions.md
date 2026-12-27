# Endpoints · Application Versions (`/api/v1/applications/:appId/versions`)

Modul pengelolaan siklus hidup versi dokumentasi aplikasi (`DRAFT` → `IN_REVIEW` → `PUBLISHED` / `REJECTED`), termasuk fitur **Deep-Cloning (`addVersion`)** dan **Pengajuan Review (`submit`)**. Lihat penjelasan alur lengkap di [flows/05-versioning.md](../flows/05-versioning.md).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `GET` | `/applications/:appId/versions` | `authGuard` · `VERSION_VIEW` · `requireResourceAccess('application')` | Daftar semua versi milik satu aplikasi (paginated) |
| `GET` | `/applications/:appId/versions/compare` | `authGuard` · `VERSION_VIEW` · `requireResourceAccess('application')` | Bandingkan diff seluruh 10 section antara dua versi (`?base=<uuid>&target=<uuid>`) |
| `GET` | `/applications/:appId/versions/:versionId` | `authGuard` · `VERSION_VIEW` · `requireResourceAccess('application')` | Detail satu versi beserta riwayat `approval_logs` kriptografi |
| `POST` | `/applications/:appId/versions` | `authGuard` · `VERSION_CREATE` · `requireResourceAccess('application')` | Buat versi `DRAFT` baru dengan men-deep-clone seluruh 10 section + file dari versi aktif (`is_active: true`) |
| `POST` | `/applications/:appId/versions/:versionId/submit` | `authGuard` · `requireResourceAccess('application')` *(tanpa middleware `VERSION_SUBMIT`)* | Ajukan versi `DRAFT` / `REJECTED` murni ke status `IN_REVIEW` menunggu Tier 1 `PIC` (tanpa auto-approve) |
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

### `GET /applications/:appId/versions/compare` — Bandingkan Dua Versi Dokumentasi

- **Tujuan:** Menghitung diff terstruktur antar dua versi pada aplikasi yang sama untuk seluruh 10 section dokumentasi (termasuk `role_use_cases` dan `architecture_diagrams`).
- **Auth/Guard:** `authGuard` · permission `VERSION_VIEW` · `requireResourceAccess('application')`

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan |
|---|---|---|---|
| `base` | `string (UUID)` | Ya | ID versi awal/pembanding |
| `target` | `string (UUID)` | Ya | ID versi tujuan (harus berbeda dari `base`) |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Perbandingan antar versi berhasil dihitung.",
  "data": {
    "base_version": { "id": "v1...", "version_number": "1.0.0", "status": "PUBLISHED" },
    "target_version": { "id": "v2...", "version_number": "1.1.0", "status": "DRAFT" },
    "summary": {
      "total_added": 2,
      "total_modified": 1,
      "total_removed": 0,
      "changed_sections": ["about", "features"],
      "by_section": {
        "about": { "added": 0, "modified": 1, "removed": 0, "unchanged": 0 },
        "information": { "added": 0, "modified": 0, "removed": 0, "unchanged": 1 },
        "links": { "added": 0, "modified": 0, "removed": 0, "unchanged": 1 },
        "roles": { "added": 0, "modified": 0, "removed": 0, "unchanged": 1 },
        "features": { "added": 2, "modified": 0, "removed": 0, "unchanged": 1 },
        "architecture": { "added": 0, "modified": 0, "removed": 0, "unchanged": 0 },
        "tech_stacks": { "added": 0, "modified": 0, "removed": 0, "unchanged": 2 },
        "history": { "added": 0, "modified": 0, "removed": 0, "unchanged": 1 },
        "team": { "added": 0, "modified": 0, "removed": 0, "unchanged": 2 },
        "documents": { "added": 0, "modified": 0, "removed": 0, "unchanged": 1 }
      }
    },
    "sections": {
      "about": {
        "status": "MODIFIED",
        "summary": { "added": 0, "modified": 1, "removed": 0, "unchanged": 0 },
        "changed_fields": [
          { "field": "overview", "label": "Overview", "before": "...", "after": "..." }
        ]
      },
      "information": { "status": "UNCHANGED", "summary": {}, "changed_fields": [] },
      "links": { "summary": {}, "items": [] },
      "roles": { "summary": {}, "items": [] },
      "role_use_cases": { "summary": {}, "items": [] },
      "features": {
        "summary": { "added": 2, "modified": 0, "removed": 0, "unchanged": 1 },
        "items": [
          {
            "key": "sso login",
            "label": "SSO Login",
            "status": "ADDED",
            "target_id": "ft-..."
          }
        ]
      },
      "architecture": { "summary": {}, "items": [] },
      "architecture_diagrams": { "summary": {}, "items": [] },
      "tech_stacks": { "summary": {}, "items": [] },
      "history": { "summary": {}, "items": [] },
      "team": { "summary": {}, "items": [] },
      "documents": { "summary": {}, "items": [] }
    }
  }
}
```

#### Catatan Perilaku Diff
- `ObjectSectionDiff` (`about`, `information`) berisi `status` (`ADDED` | `MODIFIED` | `REMOVED` | `UNCHANGED`), `summary`, dan `changed_fields`.
- `ListSectionDiff` (10 daftar lainnya) mencocokkan item berdasarkan *natural key* ternormalisasi (bukan UUID hasil clone). Artinya mengganti nama suatu item akan tampil sebagai pasangan `REMOVED` + `ADDED`.

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `MISSING_VERSION_PARAMS` | Parameter query `base` atau `target` kosong |
| `400` | `SAME_VERSION_COMPARE` | `base` dan `target` bernilai sama |
| `404` | `VERSION_NOT_FOUND` | Salah satu versi tidak ditemukan pada aplikasi ini |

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
| `400` | `ACTIVE_DRAFT_EXISTS` | Masih ada versi lain di aplikasi ini yang berstatus `DRAFT`, `IN_REVIEW`, atau `REJECTED` (aturan **Single Pipeline**) |
| `409` | `VERSION_ALREADY_EXISTS` | `version_number` sudah pernah dipakai di aplikasi ini |
| `422` | `VALIDATION_ERROR` | Format `version_number` bukan `X.Y.Z` atau `change_note` < 5 karakter |

---

### `POST /applications/:appId/versions/:versionId/submit` — Ajukan Versi ke Review

- **Tujuan:** Mengajukan versi berstatus `DRAFT` atau `REJECTED` ke tahap peninjauan berjenjang (`IN_REVIEW`).
  - Dapat dieksekusi oleh **PIC Utama (`app.pic_id`)**, **anggota pengembang aplikasi (`user_applications`)**, **PIC Project (`project.pic_project_id`)**, atau **`ROLE_SUPER_ADMIN`**.
  - Backend memvalidasi kelengkapan **10 seksi dokumentasi** dan kelengkapan **rantai pejabat persetujuan** hingga `app.approval_tier_target` (jika ada jabatan `pic_id` / `pic_project_id` / `manager_id` / `vp_id` yang masih kosong, pengajuan ditolak dengan `422 INCOMPLETE_APPROVAL_CHAIN`).
  - Mengubah status versi murni menjadi **`IN_REVIEW`** **tanpa** auto-approve Tier 1 (`PIC`) dan **tanpa** auto-publish, lalu memicu notifikasi `APPROVAL_REQUIRED` atau `VERSION_RESUBMITTED` ke **Tier 1 (`PIC`)**.
- **Auth/Guard:** `authGuard` · `requireResourceAccess('application')` · validasi pemanggil di `VersionService.submitForReview`
- **Content-Type:** `application/json`

#### Request Body (Opsional)

| Field | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `comments` | `string` | Tidak | Catatan pengajuan opsional |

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
  "message": "Versi dokumen berhasil diajukan untuk peninjauan (IN_REVIEW) dan menunggu persetujuan Tier 1 (PIC).",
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
    "updated_at": "2026-11-01T11:00:00.000Z"
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `INVALID_VERSION_STATE` | Versi sudah `IN_REVIEW` atau `PUBLISHED` |
| `403` | `FORBIDDEN` | Pemanggil bukan `app.pic_id`, anggota `user_applications`, `project.pic_project_id`, maupun Super Admin |
| `404` | `VERSION_NOT_FOUND` | Versi tidak ditemukan |
| `400` | `DOCUMENTATION_INCOMPLETE` | Masih ada seksi dari 10 seksi dokumentasi yang belum lengkap (`details.missing_sections`) |
| `422` | `INCOMPLETE_APPROVAL_CHAIN` | Pejabat pada rantai approval sampai `approval_tier_target` belum ditugaskan |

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
