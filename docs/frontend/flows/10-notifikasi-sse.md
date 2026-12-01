# Flow 10 · Integrasi Real-Time Notifikasi (DB + SSE)

## 1. Tujuan & Aktor
Menjelaskan arsitektur **Hybrid Real-Time Notifications** di KMS yang memadukan penyimpanan database MySQL (`notifications` table) dengan siaran langsung menggunakan **Server-Sent Events (SSE)** melalui `SseManager`.

- **Aktor:** Seluruh pengguna terautentikasi (menerima pembaruan status versi, antrean review, penugasan proyek/aplikasi, dan alert keamanan secara instan).

## 2. 12 Tipe Pemicu Notifikasi (Trigger Types)

Setiap aksi backend yang relevan memicu penulisan notifikasi ke DB sekaligus push SSE secara otomatis pasca-transaksi:

| No | Kode Tipe (`type`) | Kapan Terjadi | Siapa Penerimanya |
|---|---|---|---|
| **1** | `APPROVAL_REQUIRED` | Versi diajukan (`submit`) atau lolos ke tier berikutnya | Saat submit: **Tier 1 (`PIC`)**; saat approve tier: pejabat eksplisit pada tier berikutnya |
| **2** | `VERSION_RESUBMITTED` | Versi yang pernah ditolak selesai direvisi & diajukan lagi | **Tier 1 (`PIC`)** & penolak sebelumnya (jika di luar Tier 1) |
| **3** | `VERSION_APPROVED` | Suatu tier berhasil disetujui (sebelum tier akhir) | PIC Utama & pembuat versi |
| **4** | `VERSION_REJECTED` | Versi ditolak oleh approver tier mana pun | PIC Utama, author, anggota app, dan approver sebelumnya |
| **5** | `VERSION_PUBLISHED` | Versi berhasil disetujui di tier akhir | PIC, PIC Project, Manager, VP, dan semua anggota aplikasi |
| **6** | `VERSION_DRAFT_CREATED` | Versi draft baru dibuka via `addVersion` | PIC, PIC Project, dan anggota tim aplikasi |
| **7** | `DOCUMENT_UPLOADED_BY_MEMBER` | Anggota/intern mengunggah berkas di Section 10 | PIC Utama aplikasi |
| **8** | `PROJECT_ASSIGNED` | Ditugaskan sebagai anggota atau pejabat proyek | Pengguna yang baru ditugaskan |
| **9** | `APPLICATION_ASSIGNED` | Ditugaskan sebagai anggota atau PIC aplikasi | Pengguna yang baru ditugaskan |
| **10** | `RESOURCE_UNASSIGNED` | Dicabut dari keanggotaan proyek atau aplikasi | Pengguna yang dicabut aksesnya |
| **11** | `APPLICATION_STATUS_CHANGED` | Status pengembangan aplikasi diubah (mis. ke `PRODUCTION`) | Seluruh stakeholder aplikasi |
| **12** | `SECURITY_TAMPER_ALERT` | Terdeteksi modifikasi ilegal berkas fisik / snapshot | Seluruh Super Admin & pimpinan proyek |

## 3. Diagram Alur Siklus Hidup SSE

```mermaid
sequenceDiagram
    actor U as User
    participant FE as Frontend Browser
    participant API as KMS SSE Stream
    participant SseMgr as SseManager (RAM)

    U->>FE: Buka aplikasi / Selesai Login
    FE->>API: new EventSource('/api/v1/notifications/stream', { withCredentials: true })
    API->>SseMgr: Daftarkan connection response ke user_id
    API-->>FE: event: connected { unread_count: X }

    loop Heartbeat tiap 25 detik
        SseMgr-->>FE: : keep-alive <timestamp>
    end

    Note over API,FE: Ketika ada Event Baru (misal ada yang submit review)
    SseMgr-->>FE: event: notification { id, type, title, message, reference_type, reference_id, project_id, application_id, version_id }
    FE->>FE: 1. Update angka badge (+1)<br/>2. Tampilkan Toast Pop-up<br/>3. Bunyikan suara notifikasi (opsional)

    Note over U,FE: Ketika User Menandai Dibaca di Salah Satu Tab
    U->>FE: Klik notifikasi / Mark All Read
    FE->>API: PATCH /api/v1/notifications/read-all
    API->>SseMgr: emitToUser('unread_count_updated', { unread_count: 0 })
    SseMgr-->>FE: event: unread_count_updated (Semua tab browser otomatis update angka 0)
```

## 4. Cara Menghubungkan `EventSource` di Frontend

Gunakan standar Web API `EventSource` dengan opsi `withCredentials: true` agar cookie `kms_token` ikut terkirim:

```ts
class NotificationSSEClient {
  private eventSource: EventSource | null = null;

  connect() {
    if (this.eventSource) return;

    // Hubungkan ke endpoint stream SSE backend
    this.eventSource = new EventSource('http://localhost:5000/api/v1/notifications/stream', {
      withCredentials: true, // WAJIB untuk HttpOnly Cookie
    });

    // 1. Event inisialisasi koneksi
    this.eventSource.addEventListener('connected', (e) => {
      const data = JSON.parse(e.data);
      console.log('[SSE] Connected to notification stream:', data);
      notificationStore.setUnreadCount(data.unread_count);
    });

    // 2. Event notifikasi baru
    this.eventSource.addEventListener('notification', (e) => {
      const notif = JSON.parse(e.data);
      console.log('[SSE] New notification arrived:', notif);
      
      // Update store lokal
      notificationStore.addNotification(notif);
      notificationStore.incrementUnreadCount();

      // Tampilkan toast ke user
      toast.info(notif.title, {
        description: notif.message,
        onClick: () => {
          const targetRoute = resolveNotificationRoute(notif);
          if (targetRoute) router.push(targetRoute);
        }
      });
    });

    // 3. Event pembaruan angka unread lintas tab
    this.eventSource.addEventListener('unread_count_updated', (e) => {
      const data = JSON.parse(e.data);
      notificationStore.setUnreadCount(data.unread_count);
    });

    // Error handling & auto reconnect (bawaan browser EventSource)
    this.eventSource.onerror = (err) => {
      console.warn('[SSE] Connection lost, reconnecting...', err);
    };
  }

  disconnect() {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }
}

export const sseClient = new NotificationSSEClient();
```

## 5. Matriks Navigasi Rute Frontend Berdasarkan Reference UUIDs (12 Tipe Notifikasi)

Backend **tidak** meng-hardcode path URL di dalam database. Setiap item notifikasi menyediakan konteks UUID eksplisit (`reference_type`, `reference_id`, `project_id`, `application_id`, `version_id`) agar Frontend bebas menentukan rute dan tab tujuan:

| No | `type` | `reference_type` | UUID yang Tersedia | Rekomendasi Halaman / Rute Frontend |
|---|---|---|---|---|
| **1–5** | `VERSION_SUBMITTED`, `VERSION_RESUBMITTED`, `APPROVAL_REQUIRED`, `VERSION_APPROVED`, `VERSION_REJECTED` | `VERSION` | `project_id`, `application_id`, `version_id` | `/applications/${application_id}/versions/${version_id}?tab=approval` |
| **6–7** | `VERSION_PUBLISHED`, `VERSION_DRAFT_CREATED` | `VERSION` | `project_id`, `application_id`, `version_id` | `/applications/${application_id}/versions/${version_id}` |
| **8** | `DOCUMENT_UPLOADED` | `DOCUMENT` | `project_id`, `application_id`, `version_id`, `reference_id` (docId) | `/applications/${application_id}/versions/${version_id}?tab=documents` |
| **9** | `PROJECT_ASSIGNED` | `PROJECT` | `project_id` | `/projects/${project_id}` |
| **10** | `APPLICATION_ASSIGNED`, `APPLICATION_STATUS_CHANGED` | `APPLICATION` | `project_id`, `application_id` | `/applications/${application_id}` |
| **11** | `PROJECT_UNASSIGNED`, `APPLICATION_UNASSIGNED` | `PROJECT` / `APPLICATION` | `project_id`, `application_id` | **Jangan redirect ke detail** (user sudah kehilangan akses dan akan terkena `403 FORBIDDEN_RESOURCE`). Cukup tandai dibaca atau arahkan ke `/projects` / `/applications`. |
| **12** | `SECURITY_TAMPER_ALERT` | `VERSION` | `project_id`, `application_id`, `version_id` | `/applications/${application_id}/versions/${version_id}?tab=verify` |

```ts
export function resolveNotificationRoute(notif: NotificationItemDto): string | null {
  switch (notif.type) {
    case 'PROJECT_UNASSIGNED':
      return '/projects';
    case 'APPLICATION_UNASSIGNED':
      return '/applications';
    case 'PROJECT_ASSIGNED':
      return notif.project_id ? `/projects/${notif.project_id}` : '/projects';
    case 'APPLICATION_ASSIGNED':
    case 'APPLICATION_STATUS_CHANGED':
      return notif.application_id ? `/applications/${notif.application_id}` : '/applications';
    case 'DOCUMENT_UPLOADED':
    case 'DOCUMENT_UPLOADED_BY_MEMBER':
      return notif.application_id && notif.version_id
        ? `/applications/${notif.application_id}/versions/${notif.version_id}?tab=documents`
        : null;
    case 'SECURITY_TAMPER_ALERT':
      return notif.application_id && notif.version_id
        ? `/applications/${notif.application_id}/versions/${notif.version_id}?tab=verify`
        : '/approvals';
    case 'VERSION_SUBMITTED':
    case 'VERSION_RESUBMITTED':
    case 'APPROVAL_REQUIRED':
    case 'VERSION_APPROVED':
    case 'VERSION_REJECTED':
      return notif.application_id && notif.version_id
        ? `/applications/${notif.application_id}/versions/${notif.version_id}?tab=approval`
        : '/approvals';
    case 'VERSION_PUBLISHED':
    case 'VERSION_DRAFT_CREATED':
      return notif.application_id && notif.version_id
        ? `/applications/${notif.application_id}/versions/${notif.version_id}`
        : null;
    default:
      return null;
  }
}
```

## 6. Sinkronisasi Aksi Baca, Hapus, & Restore Notifikasi

Saat user berinteraksi dengan notifikasi:
1. **Menandai Dibaca:** Panggil `PATCH /notifications/:notificationId/read` (atau `PATCH /notifications/read-all`). Backend menyiarkan event SSE `unread_count_updated`.
2. **Menghapus Notifikasi (Soft Delete):** Panggil `DELETE /notifications/:notificationId`. Data di database ditandai `deleted_at = NOW()`, dan event SSE `unread_count_updated` (`deleted_notification_id`) dipancarkan ke seluruh tab aktif.
3. **Membatalkan Penghapusan (Undo / Restore):** Panggil `PATCH /notifications/:notificationId/restore`. Data dipulihkan kembali (`deleted_at = null`), dan event SSE `unread_count_updated` (`restored_notification_id`) dipancarkan.
4. **Navigasi Konten:** Gunakan `resolveNotificationRoute(notification)` berdasarkan `type` dan Reference UUIDs.

## 7. Checklist Implementasi FE
- [ ] Buka `EventSource` dengan `{ withCredentials: true }` setelah user login / bootstrap berhasil.
- [ ] Dengarkan 3 nama event: `connected`, `notification`, dan `unread_count_updated`.
- [ ] Panggil `sseClient.disconnect()` saat user melakukan logout.
- [ ] Tangani navigasi berbasis Reference UUIDs (`project_id`, `application_id`, `version_id`) menggunakan `resolveNotificationRoute(notif)`.
