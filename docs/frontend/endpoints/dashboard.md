# Endpoints · Executive Dashboard (`/api/v1/dashboard`)

Modul ringkasan metrik eksekutif, distribusi status aplikasi/versi, serta aktivitas terbaru (aplikasi & log approval) yang otomatis disaring berdasarkan cakupan divisi dan penugasan user yang sedang login (`ResourceScopeHelper`).

## Ringkasan Endpoint

| Method | Path | Guard | Fungsi |
|---|---|---|---|
| `GET` | `/dashboard/summary` | `authGuard` | Ringkasan metrik counts, distribusi chart, dan aktivitas terbaru |
| `GET` | `/dashboard` | `authGuard` | Alias identik dari `/dashboard/summary` |

---

### `GET /dashboard/summary` (atau `GET /dashboard`) — Ringkasan Dashboard Eksekutif

- **Tujuan:** Menyajikan semua data ringkasan KPI, grafik distribusi, dan aktivitas terbaru untuk halaman utama (`/dashboard`) dalam **satu panggilan API efisien** (`Promise.all` agregasi database).
- **Auth/Guard:** `authGuard` (otomatis di-scope per role).
- **Path params / Query / Body:** Tidak ada.

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Ringkasan eksekutif Dashboard KMS berhasil diambil.",
  "data": {
    "counts": {
      "total_functions": 3,
      "total_projects": 8,
      "total_applications": 14,
      "published_applications": 9,
      "total_documents": 28,
      "my_pending_approvals_count": 2,
      "unread_notifications_count": 5
    },
    "distributions": {
      "applications_by_development_status": {
        "DEVELOPMENT": 3,
        "PRODUCTION": 9,
        "MAINTENANCE": 2,
        "DEPRECATED": 0
      },
      "applications_by_approval_tier_target": {
        "PIC": 1,
        "PIC_PROJECT": 4,
        "MANAGER": 7,
        "VP": 2
      },
      "applications_by_type": {
        "WEB_APPLICATION": 8,
        "MOBILE_APPLICATION": 2,
        "BACKEND_SERVICE": 3,
        "INTEGRATION_SYSTEM": 1
      },
      "versions_by_status": {
        "DRAFT": 2,
        "IN_REVIEW": 2,
        "PUBLISHED": 18,
        "REJECTED": 1
      }
    },
    "recent_activities": {
      "recent_applications": [
        {
          "id": "cccccccc-dddd-eeee-ffff-000000000000",
          "application_name": "KMS Enterprise Portal",
          "image_url": "/storage/public/applications/cccccccc-dddd-eeee-ffff-000000000000/icon/logo.png",
          "application_type": "WEB_APPLICATION",
          "development_status": "PRODUCTION",
          "approval_tier_target": "MANAGER",
          "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
          "project_name": "Core ERP Modernization",
          "division": "IT Digital & Enterprise Architecture",
          "pic": {
            "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
            "name": "Andi Pratama",
            "job_title": "Senior Backend Engineer"
          },
          "latest_version": {
            "id": "v2222222-3333-4444-5555-666666666666",
            "version_number": "1.1.0",
            "status": "IN_REVIEW",
            "is_active": false,
            "updated_at": "2026-11-01T11:00:00.000Z"
          },
          "updated_at": "2026-11-01T11:00:00.000Z"
        }
      ],
      "recent_approvals": [
        {
          "id": "log-1111",
          "approval_code": "APR-20261101-F9E8D7",
          "tier_level": "PIC",
          "action": "APPROVED",
          "comments": "Diajukan dan disetujui oleh PIC Utama.",
          "approver": {
            "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
            "name": "Andi Pratama",
            "job_title": "Senior Backend Engineer"
          },
          "version_id": "v2222222-3333-4444-5555-666666666666",
          "version_number": "1.1.0",
          "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
          "application_name": "KMS Enterprise Portal",
          "project_name": "Core ERP Modernization",
          "action_at": "2026-11-01T11:00:00.000Z"
        }
      ]
    }
  }
}
```

#### Catatan Frontend
- Angka `counts.my_pending_approvals_count` dan `counts.unread_notifications_count` sangat cocok untuk merender badge notifikasi & quick link di dasbor.
- Bagian `distributions` berbentuk flat dictionary key-value (`{ STATUS: number }`) yang siap dimasukkan ke library charting seperti Recharts, Chart.js, atau ApexCharts.
