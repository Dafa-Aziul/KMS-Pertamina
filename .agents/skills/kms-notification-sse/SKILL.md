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

## 3. Complete Catalog of the 12 Notification Types (`src/helpers/notification.helper.ts`)

### A. Approval & Version Lifecycle Notifications

1. **`APPROVAL_REQUIRED`** (`notifyVersionSubmitted` & `notifyNextTierApprovers`)
   - **When**:
     - PIC submits a version for the first time (`POST /applications/:appId/versions/:versionId/submit`) $\rightarrow$ notifies Tier 2 (`TEAM_LEADER`).
     - An approver approves a version on Tier 2 or Tier 3 (`POST /approvals/:versionId/action`) $\rightarrow$ notifies the next tier (`MANAGER` or `VP`).
   - **Title**: `"Menunggu Persetujuan Tier <NEXT_TIER>: <AppName> v<Ver>"`
   - **Message**:
     - Initial submit: `"PIC (<Actor>) mengajukan Versi <Ver> aplikasi '<AppName>' ke tahap peninjauan. Silakan periksa dan berikan persetujuan Anda."`
     - Next tier handoff: `"Versi <Ver> aplikasi '<AppName>' telah disetujui pada Tier <PrevTier> oleh <Actor> dan kini menunggu persetujuan Tier <NextTier> Anda."`
   - **Reference URL**: `"/applications/<appId>/versions/<versionId>"`

2. **`VERSION_RESUBMITTED`** (`notifyVersionSubmitted` when `wasRejectedBefore === true`)
   - **When**: A version previously in `REJECTED` status is revised and re-submitted by the PIC.
   - **Recipients & Messages**:
     - To **Tier 2 (`TEAM_LEADER`)**: `"PIC (<Actor>) telah menyelesaikan revisi pada Versi <Ver> aplikasi '<AppName>' (sebelumnya ditolak oleh <Rejector> pada Tier <RejectTier>) dan kini menunggu persetujuan Tier TEAM_LEADER Anda."`
     - To **Previous Rejector** (if rejected at `MANAGER` or `VP`): `"PIC (<Actor>) telah memperbaiki Versi <Ver> aplikasi '<AppName>' sesuai catatan penolakan Anda dan kini sedang dalam proses peninjauan ulang."`
   - **Reference URL**: `"/applications/<appId>/versions/<versionId>"`

3. **`VERSION_APPROVED`** (`notifyNextTierApprovers`)
   - **When**: A version passes an intermediate tier (e.g., `TEAM_LEADER` or `MANAGER`) and advances to the next tier.
   - **Recipients**: Application `pic_id` and Version `created_by`.
   - **Title**: `"Lolos Tier <ExecutedTier>: <AppName> v<Ver>"`
   - **Message**: `"<Actor> menyetujui Versi <Ver> aplikasi '<AppName>' pada Tier <ExecutedTier>. Giliran selanjutnya: Tier <NextTier>."`
   - **Reference URL**: `"/applications/<appId>/versions/<versionId>"`

4. **`VERSION_REJECTED`** (`notifyVersionRejected`)
   - **When**: Any tier (`TEAM_LEADER`, `MANAGER`, or `VP`) rejects a version (`action = 'REJECTED'`).
   - **Recipients**: Application `pic_id`, Version `created_by`, all Application `members` (including interns/collaborators), and any prior-tier approvers who already approved in that cycle.
   - **Title**: `"Versi <Ver> Ditolak pada Tier <ExecutedTier>: <AppName>"`
   - **Message**: `"<Actor> menolak Versi <Ver> aplikasi '<AppName>' pada Tier <ExecutedTier>. Catatan Revisi: \"<Comments>\""`
   - **Reference URL**: `"/applications/<appId>/versions/<versionId>"`

5. **`VERSION_PUBLISHED`** (`notifyVersionPublished`)
   - **When**: The final target tier (`approval_tier_target`) approves the version and it transitions to `PUBLISHED` (`is_active = true`).
   - **Recipients**: Application `pic_id`, Version `created_by`, all Application `members`, and Project `team_leader_id`, `manager_id`, `vp_id`.
   - **Title**: `"Resmi Dipublikasikan (PUBLISHED): <AppName> v<Ver>"`
   - **Message**: `"Versi <Ver> aplikasi '<AppName>' telah menyelesaikan persetujuan final (Tier <FinalTier>) oleh <Actor> dan kini resmi aktif (PUBLISHED)."`
   - **Reference URL**: `"/applications/<appId>/versions/<versionId>"`

6. **`VERSION_DRAFT_CREATED`** (`notifyVersionDraftCreated`)
   - **When**: A new development draft version is deep-cloned via `addVersion` (`POST /applications/:appId/versions`).
   - **Recipients**: All Application `members` (Developers / Interns), Application `pic_id`, and Project `team_leader_id`.
   - **Title**: `"Versi Draft Baru Dibuka: <AppName> v<Ver>"`
   - **Message**: `"<Actor> telah membuka ruang kerja Versi <Ver> (DRAFT) untuk aplikasi '<AppName>'. Silakan perbarui seksi dokumentasi sesuai catatan perubahan."`
   - **Reference URL**: `"/applications/<appId>/versions/<versionId>"`

7. **`DOCUMENT_UPLOADED_BY_MEMBER`** (`notifyDocumentUploadedByMember`)
   - **When**: A team member / intern (other than the PIC) uploads a technical document (`POST /applications/:appId/versions/:versionId/documents`).
   - **Recipients**: Application `pic_id`.
   - **Title**: `"Dokumen Baru Diunggah pada <AppName> v<Ver>"`
   - **Message**: `"<Actor> telah mengunggah dokumen '<DocName>' (Kategori: <Category>) pada Versi <Ver> aplikasi '<AppName>'. Silakan periksa sebelum diajukan ke tahap review."`
   - **Reference URL**: `"/applications/<appId>/versions/<versionId>"`

---

### B. Resource Assignment & Application Lifecycle Notifications

8. **`PROJECT_ASSIGNED`** (`notifyResourceAssignment`)
   - **When**: A user is appointed as `Team Leader Proyek`, `Manager Proyek`, `VP Proyek` (`POST /projects` or `PUT /projects/:projectId`), or assigned as `Anggota Tim Proyek` (`POST /projects/:projectId/users`, `POST /users`, `POST /users/:id/projects`).
   - **Title**: `"Penugasan Proyek Baru: <ProjectName>"`
   - **Message**: `"Anda telah ditugaskan pada proyek '<ProjectName>' sebagai <RoleContext> oleh <Actor>."`
   - **Reference URL**: `"/projects/<projectId>"`

9. **`APPLICATION_ASSIGNED`** (`notifyResourceAssignment`)
   - **When**: A user is appointed as `PIC Utama Aplikasi` (`POST /applications` or `PUT /applications/:appId`) or assigned as `Anggota Tim Aplikasi` (`POST /applications/:appId/users`, `POST /users`, `POST /users/:id/applications`).
   - **Title**: `"Penugasan Aplikasi Baru: <AppName>"`
   - **Message**:
     - On `POST /applications`: `"Anda telah ditugaskan pada aplikasi '<AppName>' sebagai PIC Utama Aplikasi (Versi 1.0.0 DRAFT siap diisi dokumentasinya) oleh <Actor>."`
     - On `PUT /applications/:appId` or member assignment: `"Anda telah ditugaskan pada aplikasi '<AppName>' sebagai <RoleContext>."`
   - **Reference URL**: `"/applications/<appId>"`

10. **`RESOURCE_UNASSIGNED`** (`notifyResourceUnassigned`)
    - **When**:
      - A leadership role (`PIC Utama Aplikasi`, `Team Leader Proyek`, `Manager Proyek`, `VP Proyek`) is handed over to another user in `PUT /applications/:appId` or `PUT /projects/:projectId`.
      - A member is removed via `DELETE /projects/:projectId/users/:userId` or `DELETE /applications/:appId/users/:userId`.
    - **Title**: `"Perubahan Penugasan Proyek/Aplikasi: <ResourceName>"`
    - **Message**: `"Penugasan Anda sebagai <RoleContext> pada <proyek/aplikasi> '<ResourceName>' telah berakhir dan telah dialihkan kepada <NewLeaderName> oleh <Actor>."`
    - **Reference URL**: `"/projects"` or `"/applications"`

11. **`APPLICATION_STATUS_CHANGED`** (`notifyApplicationStatusChanged`)
    - **When**: `development_status` of an application changes in `PUT /applications/:appId` (e.g., from `DEVELOPMENT` to `PRODUCTION`, or retired to `DEPRECATED`).
    - **Recipients**: Application `pic_id`, all Application `members`, and Project `team_leader_id`, `manager_id`, `vp_id`.
    - **Title**: `"Perubahan Status Aplikasi (<NewStatus>): <AppName>"`
    - **Message**: `"Status pengembangan aplikasi '<AppName>' telah diubah dari '<OldStatus>' menjadi '<NewStatus>' oleh <Actor>."`
    - **Reference URL**: `"/applications/<appId>"`

---

### C. Cryptographic Security Alert

12. **`SECURITY_TAMPER_ALERT`** (`notifySecurityTamperAlert`)
    - **When**: On-demand cryptographic verification (`GET /approvals/:versionId/verify`) detects `TAMPER_DETECTED` (mismatch in Canonical JSON `content_hash`, HMAC-SHA256 `signature_hash`, or physical file SHA-256).
    - **Recipients**: All active `ROLE_SUPER_ADMIN` users, Application `pic_id`, and Project `team_leader_id`, `manager_id`, `vp_id`.
    - **Title**: `"PERINGATAN KEAMANAN (TAMPER DETECTED): <AppName> v<Ver>"`
    - **Message**: `"Terdeteksi ketidaksesuaian sidik jari kriptografi (SHA-256 / HMAC-SHA256) pada snapshot atau berkas fisik Versi <Ver> aplikasi '<AppName>'. Segera lakukan audit keamanan!"`
    - **Reference URL**: `"/applications/<appId>/versions/<versionId>"`
