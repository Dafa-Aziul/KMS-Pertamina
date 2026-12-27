# Endpoints · Approvals & Cryptographic Audit (`/api/v1/approvals`)

Modul persetujuan berjenjang 4-Tier (`PIC` → `PIC_PROJECT` → `MANAGER` → `VP`), kotak masuk antrean review (`pending`), log audit kriptografi, serta verifikasi keaslian snapshot & berkas fisik (**SHA-256 + HMAC-SHA256**). Lihat panduan alur lengkap di [flows/06-approval.md](../flows/06-approval.md).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `GET` | `/approvals/pending` | `authGuard` (terfilter rantai approval user) | Kotak masuk versi berstatus `IN_REVIEW` (`mode=my_turn` untuk giliran aksi saat ini, atau `mode=all_in_review` untuk daftar "Terkait Saya" / monitor Super Admin) |
| `GET` | `/approvals` | `authGuard` · `APPROVAL_VIEW_LOGS` (ter-scope) | Daftar riwayat log persetujuan/penolakan beserta kode & hash kriptografi |
| `POST` | `/approvals/:versionId/action` | `authGuard` · `ApprovalHelper.verifyApproverAuthority` (**Strict Assignment**) | Eksekusi `APPROVED` atau `REJECTED` oleh pejabat yang ditunjuk pada tier aktif (`pic_id`, `pic_project_id`, `manager_id`, `vp_id`; tanpa bypass Super Admin) |
| `GET` | `/approvals/:versionId/verify` | `authGuard` · `APPROVAL_VERIFY_INTEGRITY` | Verifikasi integritas live snapshot JSON & file fisik terhadap hash yang tercatat di log approval |

---

### `GET /approvals/pending` — Kotak Masuk Antrean Persetujuan

- **Tujuan:** Mengambil daftar versi aplikasi yang sedang berstatus `IN_REVIEW`, lengkap dengan objek `approval_progress` yang memberi tahu tier mana yang sudah selesai (`completed_tiers`), tier mana yang sedang ditunggu (`current_pending_tier`), dan boolean **`can_act_now`** (apakah user yang sedang login berhak menekan tombol Approve/Reject detik ini).
- **Auth/Guard:** `authGuard` (otomatis difilter hanya ke versi di mana user terdaftar pada rantai approval `pic_id` / `pic_project_id` / `manager_id` / `vp_id` hingga `approval_tier_target`; khusus `ROLE_SUPER_ADMIN` pada `mode=all_in_review` dapat memantau seluruh `IN_REVIEW` secara *read-only*).

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `mode` | `'my_turn' \| 'all_in_review'` | Tidak | Default **`'my_turn'`** (hanya menampilkan item yang `can_act_now === true`). Kirim `'all_in_review'` untuk melihat daftar **Terkait Saya** (atau seluruh versi `IN_REVIEW` *read-only* bagi Super Admin) |
| `application_id` | `string (UUID)` | Tidak | Filter untuk aplikasi tertentu |
| `page` | `number` | Tidak | Default `1` |
| `limit` | `number` | Tidak | Default `10`, maks `100` |
| `search` | `string` | Tidak | Cari di `version_number`, `change_note`, atau `application_name` |
| `sortOrder` | `'asc' \| 'desc'` | Tidak | Default `desc` (berdasarkan `updated_at`) |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Daftar antrean versi aplikasi yang menunggu giliran persetujuan Anda berhasil diambil.",
  "data": [
    {
      "version_id": "v2222222-3333-4444-5555-666666666666",
      "version_number": "1.1.0",
      "status": "IN_REVIEW",
      "change_note": "Penambahan modul SSO dan update arsitektur.",
      "submitted_by": {
        "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
        "name": "Andi Pratama",
        "email": "pic.dev@pertamina.com",
        "job_title": "Senior Backend Engineer"
      },
      "updated_at": "2026-11-01T11:00:00.000Z",
      "application": {
        "id": "cccccccc-dddd-eeee-ffff-000000000000",
        "application_name": "KMS Enterprise Portal",
        "image_url": "/storage/public/applications/cccccccc-dddd-eeee-ffff-000000000000/icon/logo.png",
        "pic_id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
        "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
        "project_name": "Core ERP Modernization",
        "division": "IT Digital & Enterprise Architecture",
        "function_id": "11111111-2222-3333-4444-555555555555",
        "pic_project_id": "u1111111-1111-1111-1111-111111111111",
        "manager_id": "u2222222-2222-2222-2222-222222222222",
        "vp_id": null
      },
      "approval_progress": {
        "approval_tier_target": "MANAGER",
        "completed_tiers": [],
        "current_pending_tier": "PIC",
        "can_act_now": true
      },
      "recent_logs": []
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
- Menu **Approval Inbox** di sidebar selalu tampil bagi semua user yang login (tidak dikontrol Role Management).
- Buat 2 tab di halaman Approval Inbox:
  1. **"Menunggu Persetujuan Saya" (`?mode=my_turn`)**: Tombol **Approve** dan **Reject** aktif pada setiap kartu.
  2. **"Terkait Saya" (`?mode=all_in_review`)** *(atau **"Semua Sedang Ditinjau (Monitor)"** untuk Super Admin)*: Memantau progres versi `IN_REVIEW` di mana user terdaftar pada rantai approval (`PIC` → `PIC_PROJECT` → `MANAGER` → `VP`) meski sedang menunggu tier lain.

---

### `GET /approvals` — Daftar Riwayat Log Audit Persetujuan

- **Tujuan:** Mengambil daftar riwayat log persetujuan dan penolakan (`version_approval_logs`) yang dapat difilter per tier, aksi, aplikasi, atau versi.
- **Auth/Guard:** `authGuard` · permission `APPROVAL_VIEW_LOGS`

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `page` | `number` | Tidak | Default `1` |
| `limit` | `number` | Tidak | Default `10`, maks `100` |
| `search` | `string` | Tidak | Cari berdasarkan `approval_code` atau `comments` |
| `tier_level` atau `approval_tier` | `string` | Tidak | `PIC`, `PIC_PROJECT`, `MANAGER`, `VP` |
| `action` | `string` | Tidak | `APPROVED` atau `REJECTED` |
| `application_id` | `string (UUID)` | Tidak | Filter berdasarkan aplikasi |
| `version_id` | `string (UUID)` | Tidak | Filter berdasarkan versi spesifik |
| `sortOrder` | `'asc' \| 'desc'` | Tidak | Default `desc` (berdasarkan `action_at`) |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Riwayat jejak audit persetujuan berhasil diambil.",
  "data": [
    {
      "id": "log-1111",
      "approval_code": "APR-20261101-F9E8D7",
      "application_version_id": "v2222222-3333-4444-5555-666666666666",
      "version_number": "1.1.0",
      "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
      "application_name": "KMS Enterprise Portal",
      "project_name": "Core ERP Modernization",
      "division": "IT Digital & Enterprise Architecture",
      "tier_level": "PIC",
      "action": "APPROVED",
      "comments": "Diajukan dan disetujui oleh PIC Utama (Tier 1 Submitter).",
      "content_hash": "3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b",
      "signature_hash": "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918",
      "ip_address": "127.0.0.1",
      "user_agent": "Mozilla/5.0 ...",
      "approver": {
        "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
        "name": "Andi Pratama",
        "email": "pic.dev@pertamina.com",
        "job_title": "Senior Backend Engineer"
      },
      "action_at": "2026-11-01T11:00:00.000Z"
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

### `POST /approvals/:versionId/action` — Eksekusi Approve atau Reject

- **Tujuan:** Memproses keputusan `APPROVED` atau `REJECTED` pada tier yang sedang aktif menunggu untuk `:versionId`.
  - Backend secara otomatis menentukan tier mana yang sedang pending (`pendingTier`), memverifikasi kecocokan **assignment eksplisit** (`app.pic_id`, `project.pic_project_id`, `project.manager_id`, `project.vp_id` — hardcoded tanpa permission `APPROVAL_ACTION_*`, tanpa fallback divisi, dan **tanpa bypass `ROLE_SUPER_ADMIN`**), lalu menandatangani snapshot kriptografi.
  - Jika `action === 'APPROVED'` dan tier tersebut adalah tier terakhir (`pendingTier === app.approval_tier_target`), versi otomatis berubah menjadi **`PUBLISHED`** (`is_active: true`) dan versi aktif lama dinonaktifkan (`is_active: false`).
  - Jika `action === 'REJECTED'`, status versi berubah menjadi **`REJECTED`** dan catatan penolakan wajib diisi minimal 5 karakter.
- **Auth/Guard:** `authGuard` + verifikasi strict assignment per tier (`ApprovalHelper.verifyApproverAuthority`).
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `action` | `'APPROVED' \| 'REJECTED'` | Ya | Enum aksi persetujuan |
| `comments` | `string \| null` | **Wajib jika `REJECTED`** | Jika `action === 'REJECTED'`, wajib minimal **5 karakter**. Opsional jika `APPROVED` |

#### Contoh Request (Approve)

```json
{
  "action": "APPROVED",
  "comments": "Arsitektur dan dokumen FSD sudah sesuai standar divisi."
}
```

#### Contoh Request (Reject)

```json
{
  "action": "REJECTED",
  "comments": "Mohon lengkapi diagram sequence untuk alur Single Sign-On pada Section 5."
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Versi '1.1.0' berhasil disetujui pada tier 'PIC_PROJECT'. Giliran selanjutnya: 'MANAGER'.",
  "data": {
    "version_id": "v2222222-3333-4444-5555-666666666666",
    "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
    "version_number": "1.1.0",
    "previous_status": "IN_REVIEW",
    "current_status": "IN_REVIEW",
    "is_active": false,
    "executed_tier": "PIC_PROJECT",
    "approval_tier_target": "MANAGER",
    "next_pending_tier": "MANAGER",
    "auto_published": false,
    "approval_log": {
      "id": "log-2222",
      "approval_code": "APR-20261101-B4C5D6",
      "tier_level": "PIC_PROJECT",
      "action": "APPROVED",
      "comments": "Arsitektur dan dokumen FSD sudah sesuai standar divisi.",
      "content_hash": "3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b",
      "signature_hash": "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918",
      "approver": {
        "id": "u1111111-1111-1111-1111-111111111111",
        "name": "Dedi Kurniawan",
        "email": "tl.erp@pertamina.com",
        "job_title": "Lead Solution Architect"
      },
      "action_at": "2026-11-01T12:00:00.000Z"
    }
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `400` | `ALL_TIERS_ALREADY_APPROVED` | Semua tier pada versi tersebut sudah selesai disetujui |
| `403` | `FORBIDDEN_RESOURCE` | User bukan pejabat yang ditugaskan pada tier aktif (`pic_id` / `pic_project_id` / `manager_id` / `vp_id`) — termasuk Super Admin jika tidak ditugaskan |
| `404` | `VERSION_NOT_FOUND` | `versionId` tidak ditemukan |
| `422` | `INVALID_VERSION_STATE` | Versi tidak sedang berstatus `IN_REVIEW` |
| `422` | `VALIDATION_ERROR` | Menolak (`REJECTED`) tanpa mengisi `comments` minimal 5 karakter |

---

### `GET /approvals/:versionId/verify` — Verifikasi Integritas Kriptografi

- **Tujuan:** Menghitung ulang Canonical JSON SHA-256 `content_hash` + HMAC-SHA256 `signature_hash` dari 10 section di database saat ini, serta menghitung ulang SHA-256 seluruh berkas fisik dokumen di disk, lalu membandingkannya dengan hash yang tercatat pada log approval terakhir.
- Jika ditemukan perbedaan (`integrity_status: 'TAMPER_DETECTED'`, `is_verified: false`), backend secara default (`notify !== 'false'`) mengirimkan peringatan keamanan real-time (`SECURITY_TAMPER_ALERT`) ke seluruh Super Admin dan pejabat struktural aplikasi! Gunakan `?notify=false` untuk pengecekan pasif (*silent check*).
- **Auth/Guard:** `authGuard` · permission `APPROVAL_VERIFY_INTEGRITY`

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `notify` | `'true' \| 'false'` | Tidak | Default `'true'` (kirim notifikasi `SECURITY_TAMPER_ALERT` jika `TAMPER_DETECTED`). Kirim **`?notify=false`** untuk *silent check* tanpa memicu notifikasi |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Verifikasi kriptografi valid: tidak ditemukan modifikasi ilegal pada snapshot dokumen maupun berkas fisik.",
  "data": {
    "version_id": "v1111111-2222-3333-4444-555555555555",
    "version_number": "1.0.0",
    "status": "PUBLISHED",
    "is_active": true,
    "application": {
      "id": "cccccccc-dddd-eeee-ffff-000000000000",
      "application_name": "KMS Enterprise Portal",
      "approval_tier_target": "MANAGER"
    },
    "integrity_status": "INTEGRITY_VALID",
    "is_verified": true,
    "cryptographic_check": {
      "live_content_hash": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
      "live_signature_hash": "d4735e3a265e16eee03f59718b9b5d03019c07d8b6c51f90da3a666eec13ab35",
      "recorded_content_hash": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
      "recorded_signature_hash": "d4735e3a265e16eee03f59718b9b5d03019c07d8b6c51f90da3a666eec13ab35",
      "snapshot_match": true,
      "latest_approval_code": "APR-20261029-A1B2C3",
      "latest_approved_tier": "MANAGER",
      "latest_approved_at": "2026-10-29T08:00:00.000Z"
    },
    "physical_documents_check": {
      "total_documents": 1,
      "all_files_intact": true,
      "files": [
        {
          "document_id": "doc-11111111-2222-3333-4444-555555555555",
          "document_name": "Functional Specification Document (FSD)",
          "file_name": "FSD_KMS_v1.0.pdf",
          "recorded_file_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
          "live_file_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
          "file_exists_on_disk": true,
          "is_intact": true
        }
      ]
    },
    "verified_at": "2026-11-02T02:00:00.000Z"
  }
}
```
