# KMS Frontend Developer Hub & API Reference Guide

Selamat datang di repositori dokumentasi integrasi API untuk tim pengembang **Frontend Enterprise Knowledge Management System (KMS)**.

Dokumentasi ini disusun langsung berdasarkan **kode sumber backend aktual** (Express + TypeScript + Prisma ORM) untuk memberikan panduan implementasi yang presisi, bebas tebak-tebakan, dan dilengkapi diagram alur urutan pemanggilan endpoint serta contoh kode framework-agnostic.

---

## 🚀 Panduan Memulai Cepat (Quick Start)

Sebelum memanggil endpoint apa pun, pelajari dua dokumen fondasi berikut:

1. **[00 · Setup API Client (`00-api-client-setup.md`)](./00-api-client-setup.md)**
   - Konfigurasi Base URL (`/api/v1`), CORS, dan HttpOnly Cookie `kms_token`.
   - Setup `fetch` dengan `credentials: 'include'`.
   - Menangani error global (`401`, `401 SESSION_INVALIDATED`, `403 ACCOUNT_DEACTIVATED`, `429`).
2. **[01 · Konvensi API & Standar Data (`01-conventions.md`)](./01-conventions.md)**
   - Amplop response standar (`{ success, message, data, meta }`).
   - Format paginasi, pencarian, dan batas limit maksimal 100.
   - Kamus error code lengkap dan enum siklus hidup sistem.

---

## 🗺️ Panduan Alur Integrasi (User Journey Flows)

Setiap dokumen flow dilengkapi **Sequence Diagram Mermaid**, urutan pemanggilan endpoint, aturan status UI, serta contoh kode:

| No | Dokumen Alur | Topik yang Dibahas |
|:---:|---|---|
| **01** | **[Flow 01 · Autentikasi & Siklus Sesi](./flows/01-auth-session.md)** | Login, persistensi cookie 24 jam, `/auth/me`, auto-logout, dan proteksi akun nonaktif |
| **02** | **[Flow 02 · Bootstrap UI Berbasis Dynamic PBAC](./flows/02-permission-based-ui.md)** | Cara mengevaluasi 39 permission + `app.user_access` kontekstual, menangani wildcard Super Admin `["*"]`, dan menyembunyikan tombol UI |
| **03** | **[Flow 03 · Setup Hierarki Organisasi](./flows/03-setup-organisasi.md)** | Urutan pembuatan `Function` $\rightarrow$ `Project` $\rightarrow$ `Application` + auto-init versi `1.0.0` `DRAFT` |
| **04** | **[Flow 04 · Editor 10 Section Dokumentasi](./flows/04-edit-dokumentasi.md)** | Satu kali bulk load `/sections`, aturan immutability `DRAFT`/`REJECTED`, relasi Roles → Features, lampiran Use Case/Diagram, dan per-tab save |
| **05** | **[Flow 05 · Siklus Versi, Single Pipeline, & Deep-Cloning](./flows/05-versioning.md)** | Aturan 1 active pipeline, deep-cloning `addVersion`, aturan SemVer manual, dan resubmit revisi `REJECTED` |
| **06** | **[Flow 06 · Mesin Persetujuan 4-Tier & Audit Kriptografi](./flows/06-approval.md)** | Sekuensial PIC $\rightarrow$ PIC Project $\rightarrow$ MGR $\rightarrow$ VP, auto-publish tier akhir, tanda tangan HMAC-SHA256, dan verifikasi integritas |
| **07** | **[Flow 07 · Penugasan User, Contextual PIC, & Hierarki Scoping](./flows/07-assignment-scoping.md)** | 4-Tier Scoping + Assignment-Driven (otomatis melihat proyek induk bagi Developer/Intern), `user_access`, dan penugasan aplikasi |
| **08** | **[Flow 08 · Manajemen Role & Dynamic Permissions](./flows/08-role-permission.md)** | Mengatur matriks permission role dinamis tanpa restart server via in-memory `PermissionCache` |
| **09** | **[Flow 09 · Upload Media Publik & Dokumen Privat (SHA-256)](./flows/09-upload-dokumen.md)** | Beda storage public vs private, batas ukuran file (10 MB gambar, 15 MB diagram/use case, 100 MB dokumen/SolDes), streaming SHA-256, dan download berkas |
| **10** | **[Flow 10 · Integrasi Real-Time Notifikasi (DB + SSE)](./flows/10-notifikasi-sse.md)** | Koneksi `EventSource` dengan `withCredentials: true`, 12 tipe trigger notifikasi, Reference UUIDs routing, sinkronisasi unread badge |
| **11** | **[Flow 11 · Omnibox Search, Virtual Mindmap, & Dashboard](./flows/11-search-mindmap-dashboard.md)** | Shortcut `Cmd+K` concurrent search, visualisasi 4 cabang Mindmap *on-the-fly*, dan metrik dashboard |
| **12** | **[Flow 12 · AI Knowledge Assistant (Hybrid RAG + SSE Stream)](./flows/12-ai-chatbot-assistant.md)** | Chatbot cerdas 10 seksi & PDF/DOCX, streaming kata per kata via SSE, kartu sitasi [1], [2], dan riwayat per-user di `sessionStorage` |
| **13** | **[Flow 13 · Interactive Product Tour (Driver.js RBAC-Aware)](./flows/13-product-tour-driverjs.md)** | Onboarding interaktif & panduan kontekstual per halaman berbasis PBAC + `user_access`, auto-start 1x per user, replay `?`, dan tema Pertamina Corporate |
| **14** | **[Flow 14 · Auto-Doc SDD/UAT & SolDes Import](./flows/14-auto-doc-and-soldes.md)** | Generate dokumen SDD/UAT otomatis dari source code (GitHub/ZIP) atau 10 Section KMS, serta impor & preview dokumen SolDes (`.docx`/`.pdf`) |

---

## 📚 Katalog Rinci Endpoint per Modul

Daftar lengkap seluruh endpoint backend beserta aturan validasi Zod, contoh request/response, dan penanganan error:

- **[Auth Endpoints (`endpoints/auth.md`)](./endpoints/auth.md)**: `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/change-password`, `PATCH /auth/tour-progress`.
- **[Users Management (`endpoints/users.md`)](./endpoints/users.md)**: `GET /users/options`, `GET /users`, `GET /users/:id`, `POST /users`, `PUT /users/:id`, `POST /users/:id/applications`, `DELETE /users/:id`.
- **[Roles & Dynamic Permissions (`endpoints/roles.md`)](./endpoints/roles.md)**: `GET /roles/permissions`, `GET /roles`, `GET /roles/:id`, `POST /roles`, `PUT /roles/:id`, `PUT /roles/:id/permissions`, `DELETE /roles/:id`.
- **[Functions / Divisi (`endpoints/functions.md`)](./endpoints/functions.md)**: `GET /functions`, `GET /functions/:id`, `POST /functions`, `PUT /functions/:id`, `DELETE /functions/:id`.
- **[Projects (`endpoints/projects.md`)](./endpoints/projects.md)**: `GET /projects`, `GET /projects/:id`, `POST /projects` *(multipart `image` opsional)*, `PUT /projects/:id` *(multipart `image` opsional)*, `DELETE /projects/:id`.
- **[Applications (`endpoints/applications.md`)](./endpoints/applications.md)**: `GET /applications`, `GET /applications/:id`, `POST /applications` *(multipart `icon` opsional)*, `PUT /applications/:id` *(multipart `icon` opsional)*, `DELETE /applications/:id`, `POST /applications/:id/users`, `DELETE /applications/:id/users/:userId`.
- **[Application Versions (`endpoints/versions.md`)](./endpoints/versions.md)**: `GET .../versions`, `GET .../versions/compare`, `GET .../versions/:id`, `POST .../versions` *(addVersion deep-cloning)*, `POST .../submit` *(pengajuan ke `IN_REVIEW` menunggu Tier 1 `PIC`)*, `DELETE .../versions/:id`.
- **[Documentation Sections 1–5 (`endpoints/documentation-sections-1-5.md`)](./endpoints/documentation-sections-1-5.md)**: `GET .../sections` *(Bulk 1–10)*, `/about`, `/information` *(+ 20 field PREMCO)*, `/links`, `/roles`, `/role-usecases`, `/features`, `/flows`, `/screens`.
- **[Documentation Sections 6–10 (`endpoints/documentation-sections-6-10.md`)](./endpoints/documentation-sections-6-10.md)**: `/architecture`, `/architecture-diagrams`, `/tech-stacks`, `/history`, `/team`, `/documents`, `/documents/:docId/download`.
- **[Auto-Doc & SolDes Import (`endpoints/auto-doc.md`)](./endpoints/auto-doc.md)**: `POST/GET .../documents/auto-generate`, `POST/GET .../soldes/parse`, `POST .../soldes/apply`, `POST/GET .../documents/generate-from-sections`, `GET .../documents/generate-from-sections/:jobId/download`.
- **[Approvals & Cryptographic Audit (`endpoints/approvals.md`)](./endpoints/approvals.md)**: `GET /approvals/pending` *(mode `my_turn` vs `all_in_review`)*, `GET /approvals`, `POST /approvals/:id/action`, `GET /approvals/:id/verify` *(mendukung `?notify=false`)*.
- **[Real-Time Notifications (`endpoints/notifications.md`)](./endpoints/notifications.md)**: `GET /notifications/stream` *(SSE)*, `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `PATCH /notifications/:id/restore`, `DELETE /notifications/:id` *(Soft Delete)*.
- **[Global Omnibox Search (`endpoints/search.md`)](./endpoints/search.md)**: `GET /search?q=...&limit=5`.
- **[Executive Dashboard (`endpoints/dashboard.md`)](./endpoints/dashboard.md)**: `GET /dashboard/summary` (atau `GET /dashboard`).
- **[Virtual Mindmap (`endpoints/mindmap.md`)](./endpoints/mindmap.md)**: `GET /applications/:id/mindmap` & `GET .../versions/:id/mindmap`.
- **[AI Knowledge Assistant (`endpoints/ai.md`)](./endpoints/ai.md)**: `POST /ai/chat` *(SSE Stream & Citations)*, `POST /ai/reindex` *(Super Admin only)*, `POST /ai/reindex/:appId`.

---

## 🛡️ Dokumen Pendukung & Referensi Penting

- **[Matriks Hak Akses & Tombol UI (`permissions-matrix.md`)](./permissions-matrix.md)**: Tabel pemetaan lengkap 39 kode granular permission + `user_access` kontekstual ke peran bawaan (seed roles), route backend, dan elemen UI yang terpengaruh.
- **[Catatan Teknis & Perilaku Khusus (`KNOWN-ISSUES.md`)](./KNOWN-ISSUES.md)**: Dokumentasi temuan teknis penting, batas ukuran file (10 MB / 15 MB / 100 MB), perilaku status `REJECTED`, dan resolusi issue terdahulu.

---

## 💡 Quick Tips untuk Developer Frontend

1. **Selalu aktifkan cookies:** Jangan lupa `{ credentials: 'include' }` pada semua panggilan `fetch`, dan `{ withCredentials: true }` pada `new EventSource(...)`.
2. **Jangan pernah hardcode role di tampilan:** Selalu gunakan helper `can('PERMISSION_CODE')` untuk menentukan visibilitas tombol / menu.
3. **Penyimpanan gambar vs dokumen:** Gambar (`/storage/public/...`) dapat ditampilkan langsung via tag `<img>`, sedangkan berkas dokumen teknis (`/storage/private/...`) wajib diunduh melalui endpoint `/documents/:docId/download`.
