# 🎨 KMS Frontend Workspace

Selamat datang di area kerja pengembangan antarmuka (**Frontend**) untuk **Knowledge Management System (KMS) — Enterprise Digital Platform Pertamina**.

Ruang kerja ini disiapkan khusus untuk rekan pengembang frontend agar dapat membangun antarmuka web secara bebas dan terisolasi dari kode backend, namun tetap terhubung harmonis dengan backend API.

---

## 🚀 Memulai (Quickstart)

Kamu bebas menggunakan framework frontend modern apa pun yang kamu kuasai (misal **React + Vite**, **Next.js**, **Vue 3**, dll).

### Rekomendasi Setup (Vite + React + TypeScript + Tailwind CSS)
Jalankan perintah berikut langsung di dalam direktori `frontend/`:

```bash
# 1. Masuk ke direktori frontend
cd frontend

# 2. Inisialisasi Vite di folder saat ini
npm create vite@latest . -- --template react-ts

# 3. Instal dependensi & Tailwind CSS
npm install
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p

# 4. Jalankan development server
npm run dev
```

---

## 🔌 Spesifikasi Koneksi Backend API

Backend API KMS berjalan di port `5000`.

| Parameter | Nilai Konfigurasi |
|:---|:---|
| **API Base URL** | `http://localhost:5000/api/v1` |
| **Interactive Swagger UI** | `http://localhost:5000/api-docs` |
| **Real-Time Notification SSE** | `GET http://localhost:5000/api/v1/notifications/stream` |
| **Penyimpanan Upload Publik** | `http://localhost:5000/storage/public/{subfolder}/{file}` |

---

## ⚠️ Aturan Kritis Integrasi (Wajib Diperhatikan!)

### 1. Autentikasi Menggunakan HttpOnly Cookie
Backend KMS **TIDAK** menggunakan Header `Authorization: Bearer <token>` manual. Autentikasi dikelola secara aman oleh browser melalui **HttpOnly Cookie** (`access_token`).

Oleh karena itu, setiap HTTP request dari frontend **WAJIB** menyertakan opsi kredensial:

#### A. Jika Menggunakan Axios:
```typescript
import axios from 'axios';

export const apiClient = axios.create({
  baseURL: 'http://localhost:5000/api/v1',
  withCredentials: true, // <-- WAJIB: agar cookie session dikirim otomatis
  headers: {
    'Content-Type': 'application/json',
  },
});
```

#### B. Jika Menggunakan Native Fetch:
```typescript
const response = await fetch('http://localhost:5000/api/v1/auth/me', {
  method: 'GET',
  credentials: 'include', // <-- WAJIB: agar cookie session disertakan
});
```

---

### 2. Real-Time Server-Sent Events (SSE)
Untuk menerima notifikasi real-time (12 pemicu notifikasi seperti approval, reject, publish, delegasi peran, dll), buka koneksi SSE:

```typescript
const eventSource = new EventSource('http://localhost:5000/api/v1/notifications/stream', {
  withCredentials: true, // WAJIB: otentikasi via cookie
});

eventSource.onmessage = (event) => {
  const notification = JSON.parse(event.data);
  console.log('Notifikasi baru:', notification);
  // Tampilkan toast / perbarui badge notifikasi di header UI
};

eventSource.onerror = (err) => {
  console.error('SSE Error:', err);
};
```

---

### 3. Mutasi Peran Terpadu (*Unified All-in-One*)
Pada halaman **Role & Permission Management**:
- **Edit Role**: Gunakan satu endpoint `PUT /roles/:roleId`. Payload dapat memperbarui `role_name`, `description`, dan `permission_codes` sekaligus:
  ```json
  {
    "role_name": "Senior Reviewer",
    "description": "Dapat meninjau dokumentasi aplikasi",
    "permission_codes": [
      "APP_VIEW",
      "APPROVAL_REQUEST_REVIEW",
      "APPROVAL_REQUEST_APPROVE"
    ]
  }
  ```
- **Add Role**: Gunakan `POST /roles` dengan struktur payload yang sama.

---

### 4. Batas Upload File
- **Dokumen Aplikasi** (`POST /applications/:appId/versions/:versionId/docs`):
  - Maksimal **25 MB** (Format: PDF, DOCX, XLSX, ZIP).
- **Logo Aplikasi / Gambar Seksi** (`POST /upload` atau direct multipart):
  - Maksimal **10 MB** (Format: JPG, PNG, WEBP).

---

## 📚 Pusat Panduan & Dokumentasi Frontend

Seluruh spesifikasi API, format JSON respons, matriks perizinan, dan sequence diagram telah disusun sangat detail di folder **[`docs/frontend/`](../docs/frontend/README.md)**:

1. **Setup & Konvensi**:
   - [`00-api-client-setup.md`](../docs/frontend/00-api-client-setup.md) — Panduan lengkap inisialisasi Axios, Error Interceptor, & Session Handling.
   - [`01-conventions.md`](../docs/frontend/01-conventions.md) — Standar respons JSON API KMS.
   - [`permissions-matrix.md`](../docs/frontend/permissions-matrix.md) — Matriks 44 izin (*granular permissions*) untuk conditional rendering tombol UI.
2. **Katalog Endpoint API (14 Controllers)**:
   - Berada di folder [`docs/frontend/endpoints/`](../docs/frontend/endpoints/).
3. **Alur Integrasi Layar UI (11 Flows)**:
   - Berada di folder [`docs/frontend/flows/`](../docs/frontend/flows/) (Login, PBAC, Approval sequential, Upload dokumen, SSE, Mindmap, dll.).
4. **Catatan Perbaikan & Bug Fixes**:
   - [`KNOWN-ISSUES.md`](../docs/frontend/KNOWN-ISSUES.md) — Catatan resolusi issue penting.

---
*Semoga lancar mengembangkan UI KMS Pertamina! Jika ada kendala terkait API atau endpoint, silakan buka Swagger UI di `http://localhost:5000/api-docs` atau periksa `docs/frontend/`.*
