# 🎨 KMS Frontend Workspace

Selamat datang di ruang kerja pengembangan antarmuka (**Frontend**) untuk **Knowledge Management System (KMS) — Enterprise Digital Platform Pertamina**.

Ruang kerja ini disediakan sebagai *workspace* mandiri bagi pengembang frontend. Anda memiliki kebebasan penuh dalam menentukan arsitektur UI, library, CSS framework, maupun framework utama (misalnya Next.js, Vite/React, Vue/Nuxt, Svelte, Angular, dsb.).

---

## 🚀 Memulai

Silakan inisialisasi atau tempatkan proyek frontend Anda langsung di dalam direktori ini:

```bash
cd frontend
# Jalankan scaffolding tool atau pasang framework pilihan Anda di folder ini
```

---

## 🔌 Spesifikasi Koneksi Backend API

Backend API KMS berjalan di port `5000` dengan spesifikasi sebagai berikut:

| Parameter | Nilai Konfigurasi | Keterangan |
|:---|:---|:---|
| **API Base URL** | `http://localhost:5000/api/v1` | Prefix seluruh REST endpoint |
| **Interactive Swagger UI** | `http://localhost:5000/api-docs` | Dokumentasi & pengujian API interaktif |
| **Real-Time Notification (SSE)** | `GET http://localhost:5000/api/v1/notifications/stream` | Stream notifikasi Server-Sent Events |
| **Penyimpanan Upload Publik** | `http://localhost:5000/storage/public/{subfolder}/{file}` | Aset publik (logo aplikasi, dsb.) |

---

## ⚠️ Aturan Kritis Integrasi Backend

### 1. Autentikasi Berbasis HttpOnly Cookie
Backend KMS mengamankan sesi pengguna menggunakan **HttpOnly Cookie** (`access_token`). 
- **Tidak perlu** menyimpan token secara manual di `localStorage` atau menyisipkan header `Authorization: Bearer <token>`.
- **Wajib**: Setiap HTTP request dari frontend harus mengaktifkan pengiriman cookie kredensial:
  - **Axios**: `withCredentials: true`
  - **Fetch API**: `credentials: 'include'`

### 2. Notifikasi Real-Time (Server-Sent Events)
Untuk menerima notifikasi instan (approval, reject, publish, delegasi peran, dll):
- Hubungkan client ke `GET /api/v1/notifications/stream` menggunakan `EventSource` dengan opsi kredensial cookie diaktifkan (`withCredentials: true`).

### 3. Mutasi Peran Terpadu (*Unified All-in-One*)
Pada pengelolaan Role & Permission:
- Pembaruan role (`PUT /roles/:roleId`) dan pembuatan role baru (`POST /roles`) mendukung pembaruan nama role, deskripsi, dan daftar izin (`permission_codes`) sekaligus dalam satu request payload.

### 4. Batasan Ukuran Upload File
- **Dokumen Teknis**: Maksimal **25 MB** (Format: PDF, DOCX, XLSX, ZIP).
- **Gambar / Logo**: Maksimal **10 MB** (Format: JPG, PNG, WEBP).

---

## 📚 Pusat Dokumentasi & Spesifikasi Lengkap

Seluruh dokumentasi rinci terkait endpoint, alur antarmuka pengguna, format payload DTO, dan matriks hak akses telah tersedia di direktori **[`docs/frontend/`](../docs/frontend/README.md)**:

1. **[`00-api-client-setup.md`](../docs/frontend/00-api-client-setup.md)** — Panduan konfigurasi HTTP client, penanganan sesi, dan interceptor.
2. **[`01-conventions.md`](../docs/frontend/01-conventions.md)** — Konvensi format respons API (`success`, `data`, `message`, pagination).
3. **[`permissions-matrix.md`](../docs/frontend/permissions-matrix.md)** — Matriks 44 izin (*granular permissions*) untuk logika *conditional rendering* elemen UI.
4. **[`endpoints/`](../docs/frontend/endpoints/)** — Spesifikasi 14 controller REST API KMS.
5. **[`flows/`](../docs/frontend/flows/)** — 11 alur sequence integrasi UI (Login, PBAC, Approval bertingkat, Dokumen, SSE, Mindmap, dll.).
6. **[`KNOWN-ISSUES.md`](../docs/frontend/KNOWN-ISSUES.md)** — Catatan resolusi issue dan perubahan terbaru pada backend.

---
*Dokumentasi interaktif dapat diuji coba langsung melalui Swagger UI di `http://localhost:5000/api-docs` saat backend dijalankan.*
