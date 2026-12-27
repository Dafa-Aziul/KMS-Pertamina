# Endpoints · Hybrid Real-Time Notifications (`/api/v1/notifications`)

Modul notifikasi hybrid yang menggabungkan penyimpanan persisten di MySQL (`notifications` table) dengan push real-time via **Server-Sent Events (SSE)** (`SseManager`). Semua endpoint hanya membutuhkan `authGuard` (tidak memerlukan kode permission khusus karena setiap user berhak mengelola kotak masuk notifikasinya sendiri). Lihat panduan integrasi `EventSource` di [flows/10-notifikasi-sse.md](../flows/10-notifikasi-sse.md).

## Ringkasan Endpoint

| Method | Path | Guard | Fungsi |
|---|---|---|---|
| `GET` | `/notifications/stream` | `authGuard` *(bebas rate limit)* | Buka koneksi live stream **Server-Sent Events (`text/event-stream`)** |
| `GET` | `/notifications` | `authGuard` | Ambil daftar notifikasi user (paginated) beserta `unread_count` |
| `PATCH` | `/notifications/read-all` | `authGuard` | Tandai seluruh notifikasi milik user sebagai sudah dibaca (`is_read: true`) |
| `PATCH` | `/notifications/:notificationId/read` | `authGuard` | Tandai 1 notifikasi sebagai sudah dibaca |
| `PATCH` | `/notifications/:notificationId/restore` | `authGuard` | Pulihkan 1 notifikasi yang sebelumnya terhapus (*Undo / Restore Soft Delete*) |
| `DELETE` | `/notifications/:notificationId` | `authGuard` | Hapus 1 notifikasi dari kotak masuk user (*Soft Delete*) |

---

### `GET /notifications/stream` — Live Stream SSE

- **Tujuan:** Membuka saluran satu arah (`text/event-stream`) dari server ke browser untuk menerima notifikasi baru dan perubahan angka badge `unread_count` secara real-time (0 ms).
- **Auth/Guard:** `authGuard` (wajib membuka `EventSource` dengan `{ withCredentials: true }`).
- **Heartbeat:** Server mengirimkan komentar `: keep-alive <timestamp>\n\n` setiap **25 detik** agar koneksi tidak diputus oleh reverse proxy.

#### Jenis Event SSE yang Dikirim Server

| Nama Event (`event:`) | Kapan Dikirim | Bentuk Payload (`JSON.parse(e.data)`) |
|---|---|---|
| `connected` | Sesaat setelah koneksi SSE berhasil dibuka | `{ "status": "CONNECTED", "user_id": "...", "connected_at": "...", "unread_count": 3 }` |
| `notification` | Saat ada salah satu dari 12 trigger notifikasi baru untuk user tersebut | Objek `NotificationItemDto` lengkap (sama seperti item pada `GET /notifications`) |
| `unread_count_updated` | Saat user menandai baca / hapus / restore notifikasi (berguna untuk sinkronisasi antar tab browser yang terbuka bersamaan) | `{ "unread_count": 2, "read_notification_id"?: "...", "marked_all_read"?: true, "deleted_notification_id"?: "...", "restored_notification_id"?: "..." }` |

---

### `GET /notifications` — Daftar Notifikasi Pengguna

- **Tujuan:** Mengambil daftar riwayat notifikasi milik user yang sedang login (diurutkan dari yang terbaru `created_at: desc`) sekaligus total `unread_count`.
- **Auth/Guard:** `authGuard`

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `page` | `number` | Tidak | Default `1` |
| `limit` | `number` | Tidak | Default `10`, maks `100` |
| `unread_only` | `'true' \| '1'` | Tidak | Jika `true` atau `1`, hanya mengembalikan notifikasi yang belum dibaca (`is_read: false`) |
| `type` | `string` | Tidak | Filter berdasarkan salah satu dari 12 tipe notifikasi (contoh: `APPROVAL_REQUIRED`, `VERSION_PUBLISHED`) |

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Daftar notifikasi berhasil diambil.",
  "data": {
    "unread_count": 2,
    "items": [
      {
        "id": "notif-1111-2222",
        "user_id": "u1111111-1111-1111-1111-111111111111",
        "type": "APPROVAL_REQUIRED",
        "title": "Menunggu Persetujuan Tier PIC_PROJECT: KMS Enterprise Portal v1.1.0",
        "message": "PIC (Andi Pratama) mengajukan Versi 1.1.0 aplikasi 'KMS Enterprise Portal' ke tahap peninjauan. Silakan periksa dan berikan persetujuan Anda.",
        "reference_type": "VERSION",
        "reference_id": "v2222222-3333-4444-5555-666666666666",
        "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
        "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
        "version_id": "v2222222-3333-4444-5555-666666666666",
        "is_read": false,
        "read_at": null,
        "actor": {
          "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
          "name": "Andi Pratama",
          "job_title": "Senior Backend Engineer"
        },
        "created_at": "2026-11-01T11:00:00.000Z"
      }
    ]
  },
  "meta": {
    "page": 1,
    "limit": 10,
    "total_items": 5,
    "total_pages": 1,
    "has_next": false,
    "has_prev": false
  }
}
```

#### Catatan Frontend
- Perhatikan bahwa `data` berisi objek `{ unread_count, items }`, **bukan** langsung array.
- Backend **tidak** mengirim URL yang di-hardcode. Sebagai gantinya, gunakan kombinasi `type`, `reference_type`, `reference_id`, `project_id`, `application_id`, dan `version_id` untuk mengarahkan router di sisi Frontend (lihat tabel matriks rute lengkap di [flows/10-notifikasi-sse.md](../flows/10-notifikasi-sse.md)).

---

### `PATCH /notifications/read-all` — Tandai Semua Sudah Dibaca

- **Tujuan:** Mengubah seluruh notifikasi `is_read: false` milik user menjadi `true` dan memancarkan event SSE `unread_count_updated` (`unread_count: 0`).
- **Auth/Guard:** `authGuard`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Seluruh notifikasi berhasil ditandai sebagai telah dibaca.",
  "data": {
    "marked_count": 2,
    "unread_count": 0
  }
}
```

---

### `PATCH /notifications/:notificationId/read` — Tandai 1 Notifikasi Sudah Dibaca

- **Tujuan:** Menandai satu notifikasi spesifik sebagai telah dibaca dan mengembalikan `unread_count` terbaru.
- **Auth/Guard:** `authGuard`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Notifikasi berhasil ditandai sebagai telah dibaca.",
  "data": {
    "unread_count": 1,
    "notification": {
      "id": "notif-1111-2222",
      "user_id": "u1111111-1111-1111-1111-111111111111",
      "type": "APPROVAL_REQUIRED",
      "title": "Menunggu Persetujuan Tier PIC_PROJECT: KMS Enterprise Portal v1.1.0",
      "message": "...",
      "reference_type": "VERSION",
      "reference_id": "v2222222-3333-4444-5555-666666666666",
      "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
      "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
      "version_id": "v2222222-3333-4444-5555-666666666666",
      "is_read": true,
      "read_at": "2026-11-01T11:05:00.000Z",
      "actor": {
        "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
        "name": "Andi Pratama",
        "job_title": "Senior Backend Engineer"
      },
      "created_at": "2026-11-01T11:00:00.000Z"
    }
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `NOTIFICATION_NOT_FOUND` | Notifikasi tidak ditemukan atau bukan milik user yang sedang login |

---

### `DELETE /notifications/:notificationId` — Hapus 1 Notifikasi (Soft Delete)

- **Tujuan:** Menghapus satu notifikasi dari kotak masuk user menggunakan mekanisme **Soft Delete** (`deleted_at = NOW()`). Data tidak langsung hilang dari database sehingga aman untuk audit dan mendukung fitur *Undo*. Mengembalikan `unread_count` terbaru serta menyiarkan event SSE `unread_count_updated`.
- **Auth/Guard:** `authGuard`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Notifikasi berhasil dihapus.",
  "data": {
    "deleted_id": "notif-1111-2222",
    "unread_count": 1
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `NOTIFICATION_NOT_FOUND` | Notifikasi tidak ditemukan, sudah pernah dihapus, atau bukan milik user yang sedang login |

---

### `PATCH /notifications/:notificationId/restore` — Pulihkan Notifikasi (Undo Soft Delete)

- **Tujuan:** Membatalkan penghapusan (*Undo / Restore*) notifikasi yang sebelumnya telah di-soft-delete dengan mengembalikan `deleted_at = null`. Otomatis mengembalikan angka `unread_count` dan memancarkan event SSE `unread_count_updated`.
- **Auth/Guard:** `authGuard`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Notifikasi berhasil dipulihkan.",
  "data": {
    "restored_id": "notif-1111-2222",
    "unread_count": 2
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `404` | `NOTIFICATION_NOT_FOUND` | Notifikasi yang terhapus tidak ditemukan atau bukan milik user yang sedang login |
