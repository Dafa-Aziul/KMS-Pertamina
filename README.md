   # 🏢 Knowledge Management System (KMS) — Pertamina

[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-v20+-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-4.21-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Prisma ORM](https://img.shields.io/badge/Prisma-5.20-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0+-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Swagger](https://img.shields.io/badge/Swagger-OpenAPI%203.0-85EA2D?logo=swagger&logoColor=black)](http://localhost:5000/api-docs)
[![License](https://img.shields.io/badge/License-Proprietary-red)](#)

Enterprise-grade documentation and system architecture platform. Dirancang untuk mengorganisasi, mengamankan, dan mendokumentasikan ekosistem aplikasi lintas divisi dengan tata kelola persetujuan bertingkat (*multi-tier approval*), snapshot versi permanen (*immutable versioning*), audit integritas kriptografis, dan notifikasi *real-time*.

---

## 📑 Daftar Isi

- [Hierarki Organisasi](#-hierarki-organisasi)
- [Fitur Utama](#-fitur-utama)
- [Tech Stack & Arsitektur](#-tech-stack--arsitektur)
- [Struktur Repository](#-struktur-repository)
- [Panduan Memulai (Quickstart)](#-panduan-memulai-quickstart)
  - [Prasyarat](#prasyarat)
  - [Setup Backend](#setup-backend)
  - [Database Migration & Seeding](#database-migration--seeding)
  - [Menjalankan Server & Pengujian](#menjalankan-server--pengujian)
- [Dokumentasi API & Swagger UI](#-dokumentasi-api--swagger-ui)
- [Area Kerja Frontend](#-area-kerja-frontend)
- [Pola Keamanan & RBAC](#-pola-keamanan--rbac)

---

## 🏛 Hierarki Organisasi

KMS mengelola aset digital melalui 4 tingkatan hierarki organisasi yang ketat:

```text
FUNCTION (Divisi: misal IT Digital, Finance, Human Capital)
   │
   ▼ (1:N)
PROJECT (Wadah container aplikasi; di-assign ke PIC Project, Manager, VP)
   │
   ▼ (1:N)
APPLICATION (Entitas teknis aplikasi; di-assign ke Lead Developer / PIC)
   │
   ▼ (1:N)
APPLICATION VERSION (Snapshot container: DRAFT -> IN_REVIEW -> PUBLISHED)
   │
   ▼
10 SEKSI DOKUMENTASI LENGKAP:
   ├── 01. About (Deskripsi umum & tujuan)
   ├── 02. Info (Kategori, status, tanggal rilis)
   ├── 03. Links (Repository, deployment, Figma, dll.)
   ├── 04. Roles (Hak akses internal aplikasi)
   ├── 05. Features (Katalog fitur sistem)
   ├── 06. Architecture (Diagram arsitektur & C4 model)
   ├── 07. Technology (Tech stack: framework, database, tools)
   ├── 08. History (Changelog riwayat rilis)
   ├── 09. Team (Daftar kontributor & pengembang)
   └── 10. Documents (Dokumen teknis + SHA-256 checksum)
```

---

## ✨ Fitur Utama

1. **4-Tier Dynamic PBAC & Scoping Otomatis (39 Granular Permissions Aktif + Strict Approval Assignment)**
   - Akses berbasis izin (*Permission-Based Access Control*) berlatensi 0 ms menggunakan in-memory cache (`PermissionCache`).
   - Cakupan hierarki berbasis penugasan (*Assignment-Driven Scoping*): Manager ketat per divisi (`function_id`), role di bawah VP tidak dapat membuat/memindah proyek ke divisi lain, dan pengguna dengan peran dinamis (misal `ROLE_INTERN`) yang ditugaskan di level aplikasi secara otomatis hanya melihat project induk dan aplikasi terkait.
   - Endpoint terpadu (*Unified All-in-One*): Mutasi nama, deskripsi, dan daftar izin role dalam satu transaksi atomik (`PUT /roles/:roleId` & `POST /roles`).

2. **Mesin Approval Berjenjang (Strict Assignment) & Integritas Kriptografis**
   - Alur persetujuan terstruktur: **DRAFT** ➔ **IN_REVIEW** (`PIC` → `PIC Project` → `Manager` → `VP` s/d `approval_tier_target`) ➔ **PUBLISHED**.
   - Pengajuan (*Submit for Review*) dapat dilakukan oleh PIC, Member aplikasi, PIC Project, atau Super Admin tanpa auto-approve PIC, disertai validasi kelengkapan pejabat rantai persetujuan (`422 INCOMPLETE_APPROVAL_CHAIN`).
   - Wewenang approve/reject per tier bersifat **Strict Assignment & Strict Audit** (berdasarkan `pic_id`, `pic_project_id`, `manager_id`, `vp_id` tanpa bypass `SUPER_ADMIN` dan tanpa permission `APPROVAL_ACTION_*` di Role Management). Menu **Approval Inbox** selalu tersedia bagi semua pengguna yang login dan otomatis menampilkan antrean terkait.
   - Audit trail anti-pemalsuan: Menghasilkan tanda tangan digital HMAC-SHA256 dari *Canonical JSON* data versi pada setiap aksi approval.
   - Begitu berstatus **PUBLISHED**, seluruh 10 seksi dokumentasi bersifat permanen (*read-only*).

3. **Deep-Cloning Versioning (`addVersion`)**
   - Duplikasi 10 seksi dokumentasi dari versi terdahulu ke versi DRAFT baru secara instan dalam satu transaksi database atomik (`prisma.$transaction`) dengan *anti-N+1 batch insertion*.

4. **Virtual Mindmap Aggregation (Tanpa Tabel Fisik)**
   - Mengagregasi relasi sistem secara *on-the-fly* ke dalam 4 cabang utama:
     - 👥 **Users** (Roles & PIC)
     - ⚡ **Features** (Daftar fitur aktif)
     - 🛠 **Technology** (Stack teknologi & database)
     - 📁 **Documents** (Aset dokumen teknis)

5. **Hybrid Real-Time Notifications (MySQL + Server-Sent Events)**
   - Persistensi 12 jenis pemicu notifikasi di tabel MySQL `notifications`.
   - Streaming *real-time* ke frontend melalui Server-Sent Events (`SseManager`) tanpa beban polling.

6. **Omnibox Global Search Engine**
   - Pencarian cepat terpadu secara konkuren melintasi Applications, Projects, Features, dan Documents.

7. **Hybrid RAG AI Knowledge Assistant (LanceDB + Gemini API + SSE Streaming)**
   - Tanya-jawab cerdas berbasis 10 seksi dokumentasi database dan berkas lampiran fisik (PDF/DOCX).
   - Keamanan ketat berbasis peran (*Strict Zero-Trust RBAC*): Menjamin 0% kebocoran data antar divisi/aplikasi dengan menyaring vektor via `ResourceScopeHelper`.
   - Aliran teks *real-time* via Server-Sent Events (SSE) dengan kartu sitasi bernomor `[1]`, `[2]` yang dapat diklik langsung (*deep-linked*) menuju tab aplikasi terkait.
   - Pertahanan 3 lapis (*3-Layer Guardrails*): Cosine similarity gate (`>= 0.55`), penolakan permintaan koding/OOT, dan mitigasi pembajakan prompt (*XML Sandboxing*).

---

## 🛠 Tech Stack & Arsitektur

### Core Backend Stack
- **Runtime**: [Node.js](https://nodejs.org/) (v20+ LTS)
- **Language**: [TypeScript](https://www.typescriptlang.org/) (Strict Mode) dengan path aliases `@/*`
- **Framework**: [Express.js](https://expressjs.com/) (v4.21)
- **Database & ORM**: MySQL 8.0+ & [Prisma ORM](https://www.prisma.io/) (v5.20)
- **AI & Vector Engine**: [Google Gemini API](https://ai.google.dev/) (`@google/genai`), [LanceDB Embedded](https://lancedb.com/) (`@lancedb/lancedb` in-process, zero Docker), `unpdf`, `mammoth`
- **Keamanan**: `bcryptjs` (hashing password), `jsonwebtoken` (HttpOnly JWT Cookie), `helmet`, `cors`, `express-rate-limit`
- **Upload & Hashing**: `multer` dengan verifikasi *streaming SHA-256 checksum*
- **Dokumentasi API**: Swagger UI Express (`swagger-ui-express` & `yamljs`)

### 4-Pillar Clean Architecture
Struktur backend memisahkan tanggung jawab kode secara modular:
- 🎮 **Controllers (`src/controllers/`)**: Tipis (*thin*), murni *parsing request* HTTP dan formatting respons.
- 💼 **Services (`src/services/`)**: Logika bisnis utama dan orkestrasi transaksi atomik (`prisma.$transaction`).
- 🤝 **Helpers (`src/helpers/`)**: Sub-rutin domain khusus (`ApprovalHelper`, `VersionHelper`, `RbacHelper`, `NotificationHelper`).
- 🗺 **Mappers (`src/mappers/`)**: Transformasi entitas Prisma ke *Flat DTO* yang bersih dan aman untuk konsumsi frontend.
- 🔧 **Utils (`src/utils/`)**: Utilitas teknis (`PermissionCache`, `SseManager`, `ResourceScopeHelper`, `file-hash`, `crypto-integrity`).

---

## 📂 Struktur Repository

Repository ini dirancang dengan pendekatan **Simple Monorepo** agar pengembangan backend dan frontend dapat berjalan harmonis berdampingan:

```text
KMS-Pertamina/
├── backend/                  # Source code Backend API (Node.js, Express, Prisma)
│   ├── src/                  # Controllers, Services, Helpers, Mappers, Routes, Middlewares
│   ├── prisma/               # schema.prisma, migrations/, seed.ts
│   ├── tests/                # Automated 6-phase test suite (run-phases.ts)
│   ├── storage/              # Local storage direktori upload (public/ & private/)
│   ├── scripts/              # Build alias resolver (resolve-paths.js)
│   ├── package.json          # Dependencies & build scripts backend
│   ├── tsconfig.json         # Konfigurasi TypeScript backend
│   └── .env.example          # Template konfigurasi environment backend
│
├── frontend/                 # Workspace khusus Frontend (React / Vite / Next.js)
│   └── README.md             # Panduan setup & integrasi frontend untuk rekan developer
│
├── docs/                     # Pusat Dokumentasi Bersama
│   ├── AI_CHATBOT_ARCHITECTURE.md # Master arsitektur 7-layer RAG & panduan AI Assistant
│   └── frontend/             # 32 berkas panduan lengkap integrasi API & UI
│       ├── endpoints/        # Spesifikasi 15 controller REST & SSE API (termasuk ai.md)
│       ├── flows/            # 12 alur sequence integrasi (termasuk 12-ai-chatbot-assistant.md)
│       ├── 00-api-client.md  # Setup Axios/Fetch (credentials: 'include')
│       └── KNOWN-ISSUES.md   # Catatan resolusi bug & pembaruan sistem
│
├── .agents/                  # Manual operasional, aturan tata kelola, dan skills AI
├── AGENTS.md & GEMINI.md     # Governance manual untuk AI Agent & Developers
├── CONTEXT.md                # Dokumentasi arsitektur sistem level tinggi
└── README.md                 # Dokumentasi utama proyek KMS
```

---

## 🚀 Panduan Memulai (Quickstart)

### Prasyarat
- **Node.js**: v20.x atau lebih tinggi
- **MySQL Server**: v8.0 atau MariaDB 10.4+ (aktif di port `3306`)
- **Git**

### Setup Backend

1. **Clone Repository**:
   ```bash
   git clone https://github.com/Dafa-Aziul/KMS-Pertamina.git
   cd KMS-Pertamina/backend
   ```

2. **Instal Dependensi**:
   ```bash
   npm install
   ```

3. **Konfigurasi Environment**:
   Salin berkas `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   Sesuaikan parameter koneksi database Anda di `.env`:
   ```env
   PORT=5000
   NODE_ENV=development
   DATABASE_URL="mysql://root:password_anda@127.0.0.1:3306/kms_db"
   
   JWT_SECRET="pertamina-kms-super-secret-jwt-key-2026"
   JWT_EXPIRES_IN="1d"
   APP_CRYPTO_SECRET="pertamina-kms-hmac-sha256-audit-secret-2026"
   
   UPLOAD_DIR="./storage/documents"
   MAX_FILE_SIZE_MB=25
   CLIENT_URL="http://localhost:3000"
   ```

### Database Migration & Seeding

Pastikan service MySQL Anda sudah berjalan dan database `kms_db` telah dibuat, lalu jalankan:

```bash
# Generate Prisma Client
npm run prisma:generate

# Jalankan Migrasi Skema Database
npm run prisma:migrate

# Jalankan Seeder (Master Roles, 39 Active Permissions, & Super Admin)
npm run prisma:seed
```

> **Akun Default Super Admin (Hasil Seeder):**
> - **Username**: `superadmin`
> - **Password**: `admin123`
> - **Peran**: `SUPER_ADMIN` (Akses penuh ke seluruh modul sistem)

### Menjalankan Server & Pengujian

```bash
# Menjalankan server development (hot-reload dengan tsx)
npm run dev

# Membangun kode produksi (TypeScript compile + alias path resolution)
npm run build

# Menjalankan server produksi
npm run start

# Menjalankan seluruh 6-Phase Automated Integration & E2E Test Suite
npm test
```

Server backend akan aktif di: **`http://localhost:5000`**

---

## 📖 Dokumentasi API & Swagger UI

API KMS dilengkapi dengan dokumentasi interaktif **OpenAPI 3.0 / Swagger UI** yang dapat diakses langsung melalui browser:

👉 **[http://localhost:5000/api-docs](http://localhost:5000/api-docs)**

Fitur Swagger UI:
- **Katalog Izin Lengkap**: Setiap endpoint diberi tag `[Izin: PERMISSION_CODE]` sehingga kebutuhan hak akses langsung terlihat.
- **Try It Out**: Uji coba endpoint langsung dari browser dengan session cookie yang tersimpan otomatis.
- **Upload Specification**: Informasi batas ukuran file dokumen (25MB, format PDF/DOCX/XLSX) dan gambar (10MB, format JPG/PNG/WEBP).

---

## 🎨 Area Kerja Frontend

Bagi rekan pengembang yang bertugas mengembangkan antarmuka (*frontend*):

1. Masuk ke direktori **`frontend/`**:
   ```bash
   cd frontend
   ```
2. Inisialisasi atau pasang framework/stack pilihan Anda (Next.js, Vite/React, Vue/Nuxt, Svelte, dsb.) langsung di direktori ini.
3. **Koneksi Kritis API**:
   - **Base URL API**: `http://localhost:5000/api/v1`
   - **Autentikasi**: Wajib menyertakan opsi kredensial cookie:
     ```typescript
     // Axios
     axios.defaults.withCredentials = true;

     // Native Fetch
     fetch('http://localhost:5000/api/v1/auth/me', { credentials: 'include' });
     ```
   - **Real-Time Notification Stream**: Hubungkan ke `GET /api/v1/notifications/stream` menggunakan `EventSource`.
4. **Panduan Lengkap**: Buka dan pelajari berkas di folder **[`docs/frontend/`](docs/frontend/README.md)** untuk melihat 14 panduan controller dan 11 panduan alur UI.

---

## 🛡 Pola Keamanan & RBAC

1. **HttpOnly Cookie**: Token JWT disimpan pada cookie yang terlindung dari serangan XSS (tidak dapat diakses oleh skrip `document.cookie`).
2. **0 ms Permission Cache**: Pengecekan izin (*action-level guard*) dilakukan menggunakan struktur data in-memory Set/Map yang di-refresh secara otomatis saat ada perubahan role atau permissions.
3. **Audit Log Anti-Tampering**: Setiap riwayat approval dicatat dengan hash SHA-256 data payload yang ditandatangani menggunakan `APP_CRYPTO_SECRET`, menjamin bahwa catatan audit tidak dapat dimanipulasi secara sepihak di database.

---

## 👥 Tim & Kontribusi

Dikembangkan untuk lingkungan **Knowledge Management System (KMS) — Enterprise Digital Platform Pertamina**.

Untuk kontribusi internal:
1. Buat branch baru dari `main` (`git checkout -b feat/nama-fitur`).
2. Lakukan perubahan kode sesuai standar [Clean Architecture](.agents/rules/07-clean-code-and-dry.md).
3. Pastikan `npx tsc --noEmit` dan `npm test` lolos tanpa error.
4. Buat Pull Request dengan format pesan commit [Conventional Commits](https://www.conventionalcommits.org/).
