---
name: kms-notification-sse
description: >-
  Use this skill when implementing, modifying, or integrating the KMS Hybrid Real-Time Notification
  System (MySQL notifications table + Server-Sent Events via SseManager), including the 12 notification
  triggers, post-commit dispatching, and Frontend EventSource integration.
---

# KMS Hybrid Real-Time Notification System Runbook (`kms-notification-sse`)

This skill defines the architecture, database schema, 12 notification triggers, and Frontend SSE integration for the KMS Notification Engine.

---

## 1. Hybrid Architecture (Database Persistence + Real-Time SSE Push)

KMS uses a **Hybrid Notification Architecture** so notifications are **100% persistent** (never lost when a user is offline or closes their browser) while delivering **0 ms real-time push** when the user is online:

1. **Database Persistence (`notifications` table in `prisma/schema.prisma`)**:
   - Every notification is first batch-inserted into MySQL via `prisma.notifications.createMany` **after** the business `prisma.$transaction` commits.
   - If the recipient's browser is closed or disconnected, the notification remains safely stored with `is_read = false` and is loaded via `GET /notifications` when they next open the app.
   - Deletions are handled via **Soft Delete** (`deleted_at = NOW()`), preserving an immutable audit trail and allowing instant restoration (`PATCH /notifications/:id/restore`).
2. **Real-Time Server-Sent Events (`SseManager` in `src/utils/sse-manager.ts`)**:
   - Online clients subscribe to `GET /notifications/stream` using standard HTML5 `EventSource(..., { withCredentials: true })`.
   - `SseManager` maintains a `Map<userId, Set<Response>>` supporting multiple open browser tabs per user and sends a `: heartbeat` frame every 25 seconds to prevent reverse-proxy timeouts.
   - Immediately after `prisma.notifications.createMany`, `NotificationHelper.dispatch` pushes `event: notification` to all active tabs of each recipient.

---

## 2. Notification Endpoints (`src/routes/notification.routes.ts`)

| Method | Endpoint | Guard | Purpose |
|---|---|---|---|
| `GET` | `/notifications/stream` | `authGuard` | Opens persistent `text/event-stream` SSE connection (`connected` + `notification` events). |
| `GET` | `/notifications` | `authGuard` | Paginated notification history (`?unread_only=true&type=...`) + `meta.unread_count`. |
| `PATCH` | `/notifications/read-all` | `authGuard` | Marks all unread notifications of the logged-in user as `is_read = true`. |
| `PATCH` | `/notifications/:id/read` | `authGuard` | Marks a single notification as `is_read = true`. |
| `PATCH` | `/notifications/:id/restore` | `authGuard` | Restores a single soft-deleted notification (`deleted_at = null`). |
| `DELETE` | `/notifications/:id` | `authGuard` | Soft-deletes a single notification (`deleted_at = NOW()`) belonging to the logged-in user. |

---

## 3. Frontend-Driven Routing via Reference IDs (Zero Hardcoded `reference_url`)

Backend **never** hardcodes Frontend URLs inside the `notifications` table or SSE payload. Instead, every notification item provides explicit entity UUIDs so the Frontend router (`vue-router` / `next/router`) has 100% control over route paths:

```json
{
  "id": "9f8c7b6a-1234-4567-89ab-cdef01234567",
  "user_id": "11111111-2222-3333-4444-555555555555",
  "type": "APPROVAL_REQUIRED",
  "title": "Menunggu Persetujuan Tier PIC: KMS Core API v1.0.0",
  "message": "Budi Santoso mengajukan Versi 1.0.0 aplikasi 'KMS Core API' ke tahap peninjauan. Silakan periksa dan berikan persetujuan Anda.",
  "reference_type": "VERSION",
  "reference_id": "c3d4e5f6-a7b8-4901-8234-567890abcdef",
  "project_id": "a1b2c3d4-e5f6-4789-8012-3456789abcde",
  "application_id": "b2c3d4e5-f6a7-4890-8123-456789abcdef",
  "version_id": "c3d4e5f6-a7b8-4901-8234-567890abcdef",
  "is_read": false,
  "read_at": null,
  "actor": {
    "id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
    "name": "Budi Santoso",
    "job_title": "Lead Developer"
  },
  "created_at": "2026-04-16T08:30:00.000Z"
}
```

| `reference_type` | Populated Reference IDs |
|---|---|
| `'PROJECT'` | `reference_id` (= `project_id`), `project_id`, `application_id: null`, `version_id: null` |
| `'APPLICATION'` | `reference_id` (= `application_id`), `project_id`, `application_id`, `version_id: null` |
| `'VERSION'` | `reference_id` (= `version_id`), `project_id`, `application_id`, `version_id` |

---

## 4. Complete Catalog of the 12 Notification Types (`src/helpers/notification.helper.ts`)

### A. Approval & Version Lifecycle Notifications

1. **`APPROVAL_REQUIRED`** (`notifyVersionSubmitted` & `notifyNextTierApprovers`)
   - **When**:
     - PIC, assigned app member, Team Leader, or Super Admin submits a version (`POST /applications/:appId/versions/:versionId/submit`) $\rightarrow$ notifies **Tier 1 (`PIC`)** (`app.pic_id`, without auto-approving Tier 1).
     - An approver approves an intermediate tier (`PIC`, `TEAM_LEADER`, or `MANAGER` via `POST /approvals/:versionId/action`) $\rightarrow$ notifies ONLY the explicitly assigned next-tier approver (`team_leader_id`, `manager_id`, or `vp_id`).
   - **Title**: `"Menunggu Persetujuan Tier <NEXT_TIER>: <AppName> v<Ver>"`
   - **Message**:
     - Initial submit: `"<Actor> mengajukan Versi <Ver> aplikasi '<AppName>' ke tahap peninjauan. Silakan periksa dan berikan persetujuan Anda."`
     - Next tier handoff: `"Versi <Ver> aplikasi '<AppName>' telah disetujui pada Tier <PrevTier> oleh <Actor> dan kini menunggu persetujuan Tier <NextTier> Anda."`
   - **Reference IDs**: `reference_type: "VERSION"`, `project_id`, `application_id`, `version_id`

2. **`VERSION_RESUBMITTED`** (`notifyVersionSubmitted` when `wasRejectedBefore === true`)
   - **When**: A version previously in `REJECTED` status is revised and re-submitted (`POST .../submit`).
   - **Recipients & Messages**:
     - To **Tier 1 (`PIC`)**: `"<Actor> telah menyelesaikan revisi pada Versi <Ver> aplikasi '<AppName>' (sebelumnya ditolak oleh <Rejector> pada Tier <RejectTier>) dan kini menunggu persetujuan Tier PIC Anda."`
     - To **Previous Rejector** (if outside Tier 1, e.g., `TEAM_LEADER`, `MANAGER`, or `VP`): `"<Actor> telah memperbaiki Versi <Ver> aplikasi '<AppName>' sesuai catatan penolakan Anda dan kini sedang dalam proses peninjauan ulang."`
   - **Reference IDs**: `reference_type: "VERSION"`, `project_id`, `application_id`, `version_id`

3. **`VERSION_APPROVED`** (`notifyNextTierApprovers`)
   - **When**: A version passes an intermediate tier (`PIC`, `TEAM_LEADER`, or `MANAGER`) and advances to the next tier.
   - **Recipients**: Application `pic_id` and Version `created_by`.
   - **Title**: `"Lolos Tier <ExecutedTier>: <AppName> v<Ver>"`
   - **Message**: `"<Actor> menyetujui Versi <Ver> aplikasi '<AppName>' pada Tier <ExecutedTier>. Giliran selanjutnya: Tier <NextTier>."`
   - **Reference IDs**: `reference_type: "VERSION"`, `project_id`, `application_id`, `version_id`

4. **`VERSION_REJECTED`** (`notifyVersionRejected`)
   - **When**: Any tier (`PIC`, `TEAM_LEADER`, `MANAGER`, or `VP`) rejects a version (`action = 'REJECTED'`).
   - **Recipients**: Application `pic_id`, Version `created_by`, all Application `members` (including interns/collaborators), and any prior-tier approvers who already approved in that cycle.
   - **Title**: `"Versi <Ver> Ditolak pada Tier <ExecutedTier>: <AppName>"`
   - **Message**: `"<Actor> menolak Versi <Ver> aplikasi '<AppName>' pada Tier <ExecutedTier>. Catatan Revisi: \"<Comments>\""`
   - **Reference IDs**: `reference_type: "VERSION"`, `project_id`, `application_id`, `version_id`

5. **`VERSION_PUBLISHED`** (`notifyVersionPublished`)
   - **When**: The final target tier (`approval_tier_target`) approves the version and it transitions to `PUBLISHED` (`is_active = true`).
   - **Recipients**: Application `pic_id`, Version `created_by`, all Application `members`, and Project `team_leader_id`, `manager_id`, `vp_id`.
   - **Title**: `"Resmi Dipublikasikan (PUBLISHED): <AppName> v<Ver>"`
   - **Message**: `"Versi <Ver> aplikasi '<AppName>' telah menyelesaikan persetujuan final (Tier <FinalTier>) oleh <Actor> dan kini resmi aktif (PUBLISHED)."`
   - **Reference IDs**: `reference_type: "VERSION"`, `project_id`, `application_id`, `version_id`

6. **`VERSION_DRAFT_CREATED`** (`notifyVersionDraftCreated`)
   - **When**: A new development draft version is deep-cloned via `addVersion` (`POST /applications/:appId/versions`).
   - **Recipients**: All Application `members` (Developers / Interns), Application `pic_id`, and Project `team_leader_id`.
   - **Title**: `"Versi Draft Baru Dibuka: <AppName> v<Ver>"`
   - **Message**: `"<Actor> telah membuka ruang kerja Versi <Ver> (DRAFT) untuk aplikasi '<AppName>'. Silakan perbarui seksi dokumentasi sesuai catatan perubahan."`
   - **Reference IDs**: `reference_type: "VERSION"`, `project_id`, `application_id`, `version_id`

7. **`DOCUMENT_UPLOADED_BY_MEMBER`** (`notifyDocumentUploadedByMember`)
   - **When**: A team member / intern (other than the PIC) uploads a technical document (`POST /applications/:appId/versions/:versionId/documents`).
   - **Recipients**: Application `pic_id`.
   - **Title**: `"Dokumen Baru Diunggah pada <AppName> v<Ver>"`
   - **Message**: `"<Actor> telah mengunggah dokumen '<DocName>' (Kategori: <Category>) pada Versi <Ver> aplikasi '<AppName>'. Silakan periksa sebelum diajukan ke tahap review."`
   - **Reference IDs**: `reference_type: "VERSION"`, `project_id`, `application_id`, `version_id`

---

### B. Resource Assignment & Application Lifecycle Notifications

8. **`PROJECT_ASSIGNED`** (`notifyResourceAssignment`)
   - **When**: A user is appointed as `Team Leader Proyek`, `Manager Proyek`, or `VP Proyek` (`POST /projects` or `PUT /projects/:projectId`).
   - **Title**: `"Penugasan Proyek Baru: <ProjectName>"`
   - **Message**: `"Anda telah ditugaskan pada proyek '<ProjectName>' sebagai <RoleContext> oleh <Actor>."`
   - **Reference IDs**: `reference_type: "PROJECT"`, `project_id`, `application_id: null`, `version_id: null`

9. **`APPLICATION_ASSIGNED`** (`notifyResourceAssignment`)
   - **When**: A user is appointed as `PIC Utama Aplikasi` (`POST /applications` or `PUT /applications/:appId`) or assigned as `Anggota Tim Aplikasi` (`POST /applications/:appId/users`, `POST /users`, `POST /users/:id/applications`).
   - **Title**: `"Penugasan Aplikasi Baru: <AppName>"`
   - **Message**:
     - On `POST /applications`: `"Anda telah ditugaskan pada aplikasi '<AppName>' sebagai PIC Utama Aplikasi (Versi 1.0.0 DRAFT siap diisi dokumentasinya) oleh <Actor>."`
     - On `PUT /applications/:appId` or member assignment: `"Anda telah ditugaskan pada aplikasi '<AppName>' sebagai <RoleContext>."`
   - **Reference IDs**: `reference_type: "APPLICATION"`, `project_id`, `application_id`, `version_id: null`

10. **`RESOURCE_UNASSIGNED`** (`notifyResourceUnassigned`)
    - **When**:
      - A leadership role (`PIC Utama Aplikasi`, `Team Leader Proyek`, `Manager Proyek`, `VP Proyek`) is handed over to another user in `PUT /applications/:appId` or `PUT /projects/:projectId`.
      - A member is removed from an application via `DELETE /applications/:appId/users/:userId`.
    - **Title**: `"Perubahan Penugasan Proyek/Aplikasi: <ResourceName>"`
    - **Message**: `"Penugasan Anda sebagai <RoleContext> pada <proyek/aplikasi> '<ResourceName>' telah berakhir dan telah dialihkan kepada <NewLeaderName> oleh <Actor>."`
    - **Reference IDs**: `reference_type: "PROJECT" | "APPLICATION"`, `project_id`, `application_id`

11. **`APPLICATION_STATUS_CHANGED`** (`notifyApplicationStatusChanged`)
    - **When**: `development_status` of an application changes in `PUT /applications/:appId` (e.g., from `DEVELOPMENT` to `PRODUCTION`, or retired to `DEPRECATED`).
    - **Recipients**: Application `pic_id`, all Application `members`, and Project `team_leader_id`, `manager_id`, `vp_id`.
    - **Title**: `"Perubahan Status Aplikasi (<NewStatus>): <AppName>"`
    - **Message**: `"Status pengembangan aplikasi '<AppName>' telah diubah dari '<OldStatus>' menjadi '<NewStatus>' oleh <Actor>."`
    - **Reference IDs**: `reference_type: "APPLICATION"`, `project_id`, `application_id`, `version_id: null`

---

### C. Cryptographic Security Alert

12. **`SECURITY_TAMPER_ALERT`** (`notifySecurityTamperAlert`)
    - **When**: On-demand cryptographic verification (`GET /approvals/:versionId/verify`) detects `TAMPER_DETECTED` (mismatch in Canonical JSON `content_hash`, HMAC-SHA256 `signature_hash`, or physical file SHA-256).
    - **Recipients**: All active `ROLE_SUPER_ADMIN` users, Application `pic_id`, and Project `team_leader_id`, `manager_id`, `vp_id`.
    - **Title**: `"PERINGATAN KEAMANAN (TAMPER DETECTED): <AppName> v<Ver>"`
    - **Message**: `"Terdeteksi ketidaksesuaian sidik jari kriptografi (SHA-256 / HMAC-SHA256) pada snapshot atau berkas fisik Versi <Ver> aplikasi '<AppName>'. Segera lakukan audit keamanan!"`
    - **Reference IDs**: `reference_type: "VERSION"`, `project_id`, `application_id`, `version_id`

---

## 5. Frontend Navigation & Case Handling Guide (`resolveNotificationRoute`)

Because the Backend provides `reference_type`, `reference_id`, `project_id`, `application_id`, and `version_id` without hardcoding any Frontend URLs, the Frontend has full control over how each notification click (`onClick`) navigates the user.

### A. Decision Matrix for All 12 Notification Cases

| No | Notification `type` | `reference_type` | Available UUIDs | Recommended Target Page & Tab (Frontend) | Recommended Route / Deep-Link | Why / UX Rationale |
|---|---|---|---|---|---|---|
| 1 | `PROJECT_ASSIGNED` | `PROJECT` | `project_id` | **Halaman Detail Proyek** (Overview & Daftar Aplikasi di dalam Proyek) | `/projects/:project_id` | Saat anggota baru / Team Leader / Manager / VP ditugaskan ke proyek, arahkan langsung ke halaman proyek agar mereka bisa melihat daftar aplikasi dan tim di dalamnya. |
| 2 | `APPLICATION_ASSIGNED` | `APPLICATION` | `project_id`, `application_id` | **Halaman Detail Aplikasi** (Overview Aplikasi & Daftar Versi) | `/projects/:project_id/applications/:application_id` | Saat PIC baru atau anggota tim (Developer / Anak Magang) ditambahkan ke aplikasi, arahkan ke halaman detail aplikasi agar mereka melihat informasi aplikasi dan memilih versi aktif/draft. |
| 3 | `RESOURCE_UNASSIGNED` | `PROJECT` / `APPLICATION` | `project_id`, `application_id` | **Jangan masuk ke Detail Resource!** Cukup tandai dibaca (*Mark as Read*) atau arahkan ke **Halaman Katalog** | `/projects` atau `/applications` *(atau cukup buka modal info)* | Karena akses user terhadap proyek/aplikasi tersebut baru saja dicabut/dialihkan, mengarahkan user ke URL detail akan menghasilkan **`403 FORBIDDEN_RESOURCE`** dari `requireResourceAccess`. |
| 4 | `APPLICATION_STATUS_CHANGED` | `APPLICATION` | `project_id`, `application_id` | **Halaman Detail Aplikasi** | `/projects/:project_id/applications/:application_id` | Menampilkan badge status pengembangan terbaru (`DEVELOPMENT`, `PRODUCTION`, atau `DEPRECATED`). |
| 5 | `VERSION_DRAFT_CREATED` | `VERSION` | `project_id`, `application_id`, `version_id` | **Workspace Versi (Tab About / Seksi 1)** | `/projects/:project_id/applications/:application_id/versions/:version_id?tab=about` | Saat ruang kerja versi `DRAFT` baru dibuka (`addVersion`), anggota tim diarahkan langsung ke editor versi draft tersebut untuk mulai mengisi 10 seksi dokumentasi. |
| 6 | `DOCUMENT_UPLOADED_BY_MEMBER` | `VERSION` | `project_id`, `application_id`, `version_id` | **Workspace Versi — Tab Seksi 10 (Documents)** | `/projects/:project_id/applications/:application_id/versions/:version_id?tab=documents` | Saat anggota tim / anak magang mengunggah dokumen teknis (FSD/BRD/API Spec), PIC langsung diarahkan ke tab **Documents** untuk memeriksa file dan SHA-256 checksum-nya sebelum submit review. |
| 7 | `APPROVAL_REQUIRED` | `VERSION` | `project_id`, `application_id`, `version_id` | **Workspace Versi — Panel / Tab Approval** | `/projects/:project_id/applications/:application_id/versions/:version_id?tab=approval` | Approver (`TEAM_LEADER`, `MANAGER`, atau `VP`) langsung diarahkan ke tampilan review versi beserta tombol aksi **Setujui Dokumen** / **Tolak Revisi**. |
| 8 | `VERSION_RESUBMITTED` | `VERSION` | `project_id`, `application_id`, `version_id` | **Workspace Versi — Panel / Tab Approval** | `/projects/:project_id/applications/:application_id/versions/:version_id?tab=approval` | Memberitahu approver bahwa revisi telah selesai diperbaiki oleh PIC dan siap ditinjau ulang pada panel Approval. |
| 9 | `VERSION_APPROVED` | `VERSION` | `project_id`, `application_id`, `version_id` | **Workspace Versi — Panel / Tab Approval (Timeline Tier)** | `/projects/:project_id/applications/:application_id/versions/:version_id?tab=approval` | PIC melihat progres bahwa versinya telah lolos salah satu tier (misal lolos `TEAM_LEADER` dan sedang menunggu `MANAGER`). |
| 10 | `VERSION_REJECTED` | `VERSION` | `project_id`, `application_id`, `version_id` | **Workspace Versi — Banner Catatan Revisi & Tab Approval** | `/projects/:project_id/applications/:application_id/versions/:version_id?tab=approval` | PIC dan anggota tim langsung melihat alasan penolakan (`comments`) dari approver dan bisa langsung mengedit seksi yang perlu direvisi. |
| 11 | `VERSION_PUBLISHED` | `VERSION` | `project_id`, `application_id`, `version_id` | **Halaman Versi Aktif (Read-Only Snapshot)** | `/projects/:project_id/applications/:application_id/versions/:version_id` | Menampilkan dokumentasi versi yang telah resmi berstatus `PUBLISHED` (`is_active = true`) beserta kode pengesahan (`approval_code`). |
| 12 | `SECURITY_TAMPER_ALERT` | `VERSION` | `project_id`, `application_id`, `version_id` | **Workspace Versi — Tab Verifikasi Kriptografi (`verify`)** | `/projects/:project_id/applications/:application_id/versions/:version_id?tab=verify` | Super Admin & jajaran manajemen langsung diarahkan ke panel inspeksi `GET /approvals/:versionId/verify` untuk melihat perbandingan `live_content_hash` vs `recorded_content_hash` dan daftar file fisik yang bermasalah. |

---

### B. Ready-to-Use Frontend Router Helper (`src/utils/notification-router.ts`)

Below is the standard helper pattern for the Vue 3 (`vue-router`) Frontend to handle notification clicks cleanly:

```typescript
import type { RouteLocationRaw, Router } from 'vue-router';

export interface NotificationItemDto {
  id: string;
  user_id: string;
  type:
    | 'APPROVAL_REQUIRED'
    | 'VERSION_RESUBMITTED'
    | 'VERSION_APPROVED'
    | 'VERSION_REJECTED'
    | 'VERSION_PUBLISHED'
    | 'VERSION_DRAFT_CREATED'
    | 'DOCUMENT_UPLOADED_BY_MEMBER'
    | 'PROJECT_ASSIGNED'
    | 'APPLICATION_ASSIGNED'
    | 'RESOURCE_UNASSIGNED'
    | 'APPLICATION_STATUS_CHANGED'
    | 'SECURITY_TAMPER_ALERT';
  title: string;
  message: string;
  reference_type: 'PROJECT' | 'APPLICATION' | 'VERSION' | null;
  reference_id: string | null;
  project_id: string | null;
  application_id: string | null;
  version_id: string | null;
  is_read: boolean;
  read_at: string | null;
  actor: {
    id: string;
    name: string;
    job_title: string | null;
  } | null;
  created_at: string;
}

/**
 * Menentukan target route Vue Router berdasarkan tipe notifikasi dan UUID referensi.
 * Mengembalikan `null` jika tidak perlu pindah halaman (atau cukup ke halaman katalog).
 */
export function resolveNotificationRoute(notif: NotificationItemDto): RouteLocationRaw | null {
  // 1. Kasus khusus: Akses dicabut (RESOURCE_UNASSIGNED)
  // Jangan arahkan ke detail resource karena user sudah tidak punya akses (akan terkena 403 Forbidden)
  if (notif.type === 'RESOURCE_UNASSIGNED') {
    return {
      path: notif.reference_type === 'PROJECT' ? '/projects' : '/applications'
    };
  }

  // 2. Kasus Level VERSION (lengkap dengan deep-link query ?tab=...)
  if (notif.reference_type === 'VERSION' && notif.project_id && notif.application_id && notif.version_id) {
    const basePath = `/projects/${notif.project_id}/applications/${notif.application_id}/versions/${notif.version_id}`;

    switch (notif.type) {
      case 'DOCUMENT_UPLOADED_BY_MEMBER':
        return { path: basePath, query: { tab: 'documents' } };

      case 'APPROVAL_REQUIRED':
      case 'VERSION_RESUBMITTED':
      case 'VERSION_APPROVED':
      case 'VERSION_REJECTED':
        return { path: basePath, query: { tab: 'approval' } };

      case 'SECURITY_TAMPER_ALERT':
        return { path: basePath, query: { tab: 'verify' } };

      case 'VERSION_DRAFT_CREATED':
        return { path: basePath, query: { tab: 'about' } };

      case 'VERSION_PUBLISHED':
      default:
        return { path: basePath };
    }
  }

  // 3. Kasus Level APPLICATION (Penugasan anggota baru aplikasi / perubahan status aplikasi)
  if (notif.reference_type === 'APPLICATION' && notif.project_id && notif.application_id) {
    return {
      path: `/projects/${notif.project_id}/applications/${notif.application_id}`
    };
  }

  // 4. Kasus Level PROJECT (Penugasan anggota baru proyek / Team Leader / Manager / VP)
  if (notif.reference_type === 'PROJECT' && notif.project_id) {
    return {
      path: `/projects/${notif.project_id}`
    };
  }

  return null;
}

/**
 * Handler saat item notifikasi diklik pada dropdown lonceng notifikasi.
 */
export async function handleNotificationClick(
  notif: NotificationItemDto,
  router: Router,
  markAsReadApi: (id: string) => Promise<void>
) {
  if (!notif.is_read) {
    await markAsReadApi(notif.id);
    notif.is_read = true;
  }

  const targetRoute = resolveNotificationRoute(notif);
  if (targetRoute) {
    await router.push(targetRoute);
  }
}
```

### C. Real-Time SSE Subscription (`EventSource`) in Frontend

```typescript
const sse = new EventSource(`${import.meta.env.VITE_API_BASE_URL}/notifications/stream`, {
  withCredentials: true // Wajib agar HttpOnly cookie kms_token ikut terkirim
});

sse.addEventListener('notification', (event: MessageEvent) => {
  const newNotif: NotificationItemDto = JSON.parse(event.data);
  notificationStore.prependIncomingNotification(newNotif);
});
```
