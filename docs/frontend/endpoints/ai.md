# AI Knowledge Assistant Endpoints (`endpoints/ai.md`)

Spesifikasi endpoint untuk fitur **AI Knowledge Assistant (Hybrid RAG Chatbot)** yang mendukung tanya-jawab pintar seputar 10 seksi dokumentasi database dan berkas lampiran (PDF/DOCX) secara *real-time streaming* via Server-Sent Events (SSE).

---

## 📑 Daftar Endpoint

| Method | Endpoint | Guards | Rate Limit | Deskripsi Singkat |
|:---:|---|---|:---:|---|
| `POST` | `/api/v1/ai/chat` | `authGuard` | 15 req/menit | Kirim pertanyaan ke AI, menerima jawaban streaming SSE kata per kata + kartu sitasi interaktif `[1]`, `[2]` |
| `POST` | `/api/v1/ai/reindex` | `authGuard`, `requireSuperAdmin` | `aiReindexLimiter` (5 req/15 menit) | Menjadwalkan sinkronisasi ulang seluruh versi aplikasi `PUBLISHED` aktif ke Vector Store LanceDB (`ROLE_SUPER_ADMIN` only) |
| `POST` | `/api/v1/ai/reindex/:appId` | `authGuard`, `requireResourceAccess('application')`, `requirePermission('APPLICATION_UPDATE')` | `aiReindexLimiter` (5 req/15 menit) | Menjadwalkan sinkronisasi ulang versi `PUBLISHED` aktif untuk satu aplikasi tertentu ke LanceDB |

---

## 1. POST `/api/v1/ai/chat` (SSE Streaming Chat)

Endpoint utama untuk melakukan interaksi tanya-jawab dengan Asisten AI. Endpoint ini **tidak mengembalikan JSON standar sekali selesai**, melainkan membuka koneksi **Server-Sent Events (`text/event-stream`)** yang mengirimkan data potongan kata secara *real-time*.

### 🔒 Autentikasi & Cookie
- **Wajib Login:** Memerlukan HttpOnly Cookie `kms_token`.
- **Frontend Fetch:** Wajib menyertakan opsi `{ credentials: 'include' }`.
- **Isolasi Akses (Strict RBAC):** AI secara otomatis **hanya** mencari pengetahuan dari aplikasi yang boleh diakses pengguna sesuai `ResourceScopeHelper` (VP cross-function, Manager per divisi, PIC Project per proyek, Developer/Intern per penugasan aplikasi).

### 📥 Request Headers
```http
POST /api/v1/ai/chat HTTP/1.1
Host: localhost:5000
Content-Type: application/json
Accept: text/event-stream
```

### 📦 Request Body Schema (Zod Validated)

| Field | Tipe | Wajib? | Aturan Validasi | Keterangan |
|---|---|:---:|---|---|
| `message` | `string` | **Ya** | `min: 2`, `max: 500` karakter | Pertanyaan user saat ini. |
| `history` | `array` | Tidak | Maksimal 6 item (`Sliding Window`) | Riwayat percakapan sebelumnya untuk menjaga konteks kalimat lanjutan. |
| `history[].role` | `string` | **Ya** | `'user' \| 'assistant'` | Pengirim pesan. |
| `history[].content` | `string` | **Ya** | `min: 1`, `max: 2000` karakter | Isi teks pesan riwayat. |

#### Contoh Request Body:
```json
{
  "message": "Aplikasi Portal HC menggunakan database apa dan bagaimana arsitekturnya?",
  "history": [
    {
      "role": "user",
      "content": "Halo, tolong jelaskan tentang aplikasi Portal HC"
    },
    {
      "role": "assistant",
      "content": "Portal HC adalah sistem informasi pengelolaan SDM terpadu..."
    }
  ]
}
```

---

### 📤 Protokol Response SSE (`text/event-stream`)

Setiap baris event dikirim dengan format standar SSE `data: <JSON>\n\n`. Terdapat 4 jenis `type` paket data:

#### A. Paket Event `sources` (Sitasi Rujukan Dokumen Aplikasi)
*Dikirim paling awal begitu pencarian dokumen di LanceDB selesai (hanya untuk dokumen teknis aplikasi resmi: `SECTION` dan `DOCUMENT`). Untuk pertanyaan seputar panduan fitur KMS dan RBAC, sistem mengosongkan sitasi (`citations: []`) sehingga tidak memunculkan kartu sumber).*

```json
data: {"type":"sources","citations":[{"index":1,"reference_type":"SECTION","project_id":"p-101","application_id":"app-202","application_name":"Portal HC","version_id":"ver-303","version_number":"1.0.0","section_tab":"features","document_id":null,"label":"Portal HC v1.0.0 — 5. Features"},{"index":2,"reference_type":"DOCUMENT","project_id":"p-101","application_id":"app-202","application_name":"Portal HC","version_id":"ver-303","version_number":"1.0.0","section_tab":"documents","document_id":"doc-404","label":"SOP_Deployment.pdf"}]}
```

> **Catatan Navigasi Citasi Frontend:**
> - Jika `reference_type === 'SECTION'`: Arahkan ke `/applications/:appId?tab=:section_tab`.
> - Jika `reference_type === 'DOCUMENT'`: Arahkan ke `/applications/:appId?tab=documents` atau buka modal berkas `:document_id`.
> - Panduan Fitur Platform KMS & RBAC tidak menghasilkan kartu sitasi dan dijelaskan langsung secara alami tanpa penomoran sitasi `[1]`, `[2]`.

#### B. Paket Event `chunk` (Aliran Teks Kata per Kata)
*Dikirim berulang kali saat AI sedang menghasilkan respon.*

```json
data: {"type":"chunk","text":"Berdasarkan "}

data: {"type":"chunk","text":"dokumentasi resmi Portal HC (v1.0.0) [1], "}

data: {"type":"chunk","text":"sistem menggunakan database MySQL 8.0..."}
```

#### C. Paket Event `done` (Selesai Mengetik)
*Dikirim ketika seluruh jawaban selesai. Menyertakan daftar indeks sitasi yang benar-benar dikutip oleh AI.*

```json
data: {"type":"done","used_indices":[1,2],"cached":false}
```

#### D. Paket Event `error` (Kegagalan di Tengah Stream)
*Dikirim jika terjadi kegagalan jaringan atau timeout ke model AI.*

```json
data: {"type":"error","message":"Layanan AI sedang sibuk atau mengalami gangguan koneksi. Silakan coba beberapa saat lagi."}
```

---

### 🛑 Penanganan Kasus Khusus (Edge Cases & Contextual Fallbacks)

| Skenario | Respon AI | Log Audit Status |
|---|---|---|
| **Sapaan & Percakapan Santai Ringan** ("halo", "makasih", "kamu siapa", "tes") | Menjawab ramah secara instan (0 ms, hemat kuota token): memperkenalkan peran sebagai asisten KMS atau membalas salam/terima kasih. | `ANSWERED` |
| **Pertanyaan Inkuiri Daftar Aplikasi** ("aplikasi apa saja yang saya miliki?", "daftar aplikasi saya", "aplikasi yang diassign ke saya") | Menjawab instan (0 ms): menampilkan ringkasan aplikasi yang terhubung ke akun user, memisahkan secara jelas antara **Aplikasi Siap Ditanyakan (PUBLISHED)** dan **Aplikasi Dalam Pengembangan / Review (DRAFT / IN_REVIEW)**. | `ANSWERED` |
| **Pertanyaan Tata Cara Penggunaan Fitur KMS (How-To / SOP)** | Menjawab langkah-langkah navigasi menu atau alur operasional KMS (misal: approval, cloning versi, buat proyek) dengan rujukan `PLATFORM_GUIDE`. | `ANSWERED` |
| **User Belum Di-assign ke Aplikasi Mana Pun** | *"Maaf, akun Anda saat ini belum ditugaskan ke aplikasi mana pun di dalam KMS, dan pertanyaan Anda tidak merujuk pada tata cara penggunaan fitur platform KMS. Silakan hubungi PIC Project, Manager, atau Administrator..."* | `BLOCKED_OOT` / `KNOWLEDGE_GAP` |
| **Aplikasi Tersedia tetapi Belum Ada Versi PUBLISHED (Masih DRAFT / IN_REVIEW)** | *"Saat ini belum ada dokumentasi aplikasi yang berstatus PUBLISHED di KMS (aplikasi Anda seperti [App A, App B] masih berada dalam tahap DRAFT atau IN_REVIEW). Asisten KMS hanya dapat menjawab detail teknis dari versi aplikasi yang telah resmi disetujui dan dipublikasikan."* | `KNOWLEDGE_GAP` |
| **Pertanyaan Merujuk ke Aplikasi Tertentu yang Masih DRAFT** | *"Dokumentasi untuk aplikasi **[App Name]** saat ini belum berstatus PUBLISHED (masih dalam tahap pengembangan/DRAFT atau peninjauan/IN_REVIEW)..."* | `KNOWLEDGE_GAP` |
| **Pertanyaan Tidak Ditemukan pada Aplikasi PUBLISHED yang Dimiliki** | *"Maaf, saya tidak menemukan informasi yang relevan pada dokumentasi aplikasi berstatus PUBLISHED yang dapat Anda akses ([App 1, App 2]) maupun pada panduan resmi fitur KMS..."* | `KNOWLEDGE_GAP` / `BLOCKED_OOT` |
| **Pertanyaan Campuran (KMS + Topik di Luar Konteks)** | Menjawab **HANYA** bagian pertanyaan KMS secara akurat, dan **menolak secara tegas namun sopan** seluruh topik/permintaan di luar KMS (seperti permintaan membuat kode program baru, tugas luar/kuliah, esai, pengetahuan umum, resep, atau obrolan santai non-KMS). | `ANSWERED` |
| **Pertanyaan Berulang dalam 15 Menit** | Jawaban langsung diambil dari *In-Memory LRU Cache* dalam waktu `< 5 ms` (`cached: true`). | `ANSWERED (cached)` |
| **Koneksi Dibatalkan Pengguna (Tutup Tab)** | Express mendeteksi `req.on('close')` dan langsung membatalkan request LLM (`AbortController.abort()`). | - |

---

## 2. POST `/api/v1/ai/reindex` (Sync Seluruh Aplikasi PUBLISHED)

Menjadwalkan sinkronisasi ulang seluruh aplikasi yang memiliki versi `PUBLISHED` aktif ke dalam Vector Store LanceDB.

- **Izin Diperlukan:** `ROLE_SUPER_ADMIN` (`requireSuperAdmin`)
- **Rate Limit:** `aiReindexLimiter` (maks 5 request / 15 menit)
- **Request Body:** Kosong (`{}`)

### Contoh Respon Sukses (200 OK):
```json
{
  "success": true,
  "message": "Sinkronisasi AI berhasil dijadwalkan untuk 3 versi aplikasi berstatus PUBLISHED.",
  "data": {
    "enqueued_count": 3,
    "version_ids": [
      "c3d4e5f6-a7b8-4901-8234-567890abcdef",
      "f6a7b8c9-0123-4567-89ab-cdef01234567",
      "7890abcd-ef01-2345-6789-abcdef012345"
    ],
    "queue_length": 3,
    "queue_status": {
      "is_processing": true,
      "pending_jobs": 3
    }
  }
}
```

---

## 3. POST `/api/v1/ai/reindex/:appId` (Sync 1 Aplikasi)

Menjadwalkan sinkronisasi ulang versi `PUBLISHED` aktif milik satu aplikasi spesifik.

- **Izin Diperlukan:** `ROLE_SUPER_ADMIN` (`requireSuperAdmin`)
- **Rate Limit:** `aiReindexLimiter` (maks 5 request / 15 menit) (atau Contextual PIC/PIC Project pada aplikasi tersebut)
- **Path Parameter:** `appId` (UUID aplikasi)

### Contoh Respon Sukses (200 OK):
```json
{
  "success": true,
  "message": "Sinkronisasi pengetahuan AI untuk aplikasi 'KMS Core API' (v1.0.0) telah dijadwalkan.",
  "data": {
    "application_id": "b2c3d4e5-f6a7-4890-8123-456789abcdef",
    "application_name": "KMS Core API",
    "version_id": "c3d4e5f6-a7b8-4901-8234-567890abcdef",
    "version_number": "1.0.0",
    "enqueued": true,
    "queue_status": {
      "is_processing": true,
      "pending_jobs": 1
    }
  }
}
```

### Error Khusus:
- `404 APPLICATION_NOT_FOUND`: Aplikasi tidak ditemukan.
- `422 NO_PUBLISHED_VERSION`: Aplikasi belum memiliki versi berstatus `PUBLISHED` yang aktif untuk di-index.
