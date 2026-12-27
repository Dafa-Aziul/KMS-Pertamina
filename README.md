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

7. **Hybrid RAG AI Knowledge Assistant (LanceDB + Gemini/OpenRouter + SSE Streaming)**
   - Tanya-jawab cerdas berbasis 10 seksi dokumentasi database, berkas lampiran fisik (PDF/DOCX), dan panduan resmi fitur platform (`docs/platform-guide/*.md`).
   - Keamanan ketat berbasis peran (*Strict Zero-Trust RBAC*): Menjamin 0% kebocoran data antar divisi/aplikasi dengan menyaring vektor via `ResourceScopeHelper`.
   - Aliran teks *real-time* via Server-Sent Events (SSE) dengan kartu sitasi bernomor `[1]`, `[2]` yang dapat diklik langsung (*deep-linked*) menuju tab aplikasi terkait.
   - Pertahanan 3 lapis (*3-Layer Guardrails*): Cosine similarity gate (`>= 0.40` cloud Gemini / `>= 0.05` local fallback), penolakan permintaan koding/OOT, dan mitigasi pembajakan prompt (*XML Sandboxing*).

8. **Auto Document Generator, SolDes Import, & KMS 10-Section Export (`auto_doc/`)**
   - Terintegrasi dengan sidecar Python FastAPI (`auto_doc/`) untuk menghasilkan **SDD & UAT `.docx`** standar PREMCO serta bundel `.drawio.zip` dari repository GitHub/ZIP (`POST .../documents/auto-generate`).
   - **SolDes Import**: Ekstraksi berkas `.pdf`/`.docx` SolDes (maks 100 MB) menjadi preview 10 seksi & pemetaan gambar sebelum diterapkan ke database secara atomik.
   - **KMS 10-Section Export**: Ekspor snapshot 10 seksi KMS ke `.docx` (`AI_ENRICHED` atau `DIRECT_EXPORT` 0-LLM, termasuk unduhan read-only pada versi `PUBLISHED`).

9. **Version Compare & Interactive Product Tour (Driver.js)**
   - Perbandingan perbedaan antarversi secara visual (`GET .../versions/compare` + `VersionDiffBanner.vue`).
   - Tur panduan interaktif RBAC-aware berbasis Driver.js dengan persistensi progres di database (`users.completed_tours` via `PATCH /api/v1/auth/tour-progress`).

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
- **Dokumentasi API**: Swagger UI Express (`swagger-ui-express`, aktif hanya pada `NODE_ENV !== 'production'`)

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
│   ├── tests/                # 6-phase E2E runner (run-phases.ts) + unit/security tests
│   ├── storage/              # Local storage direktori upload (public/ & private/)
│   ├── scripts/              # Build alias resolver (resolve-paths.js)
│   ├── package.json          # Dependencies & build scripts backend
│   ├── tsconfig.json         # Konfigurasi TypeScript backend
│   ├── .env.example          # Template konfigurasi environment backend
│   └── README.md             # Dokumentasi teknis & setup backend
│
├── frontend/                 # Aplikasi SPA Frontend (Nuxt 4 + Vue 3.5 + Tailwind CSS)
│   ├── app/                  # 14 pages, components, 18 composables, middleware, utils
│   ├── tests/                # Frontend unit tests (node --test tests/*.test.ts)
│   ├── nuxt.config.ts        # Konfigurasi Nuxt 4 SPA (ssr: false)
│   └── README.md             # Panduan setup, struktur, & testing frontend
│
├── auto_doc/                 # Python FastAPI Sidecar Auto-Document Generator (SDD, UAT, SolDes Import/Export)
│   ├── app/                  # FastAPI routes, Tree-sitter parser, dual-LLM, BPMN 2.0/PlantUML renderer, templates
│   ├── tools/                # Binary lokal plantuml.jar (di-gitignore)
│   ├── requirements.txt      # Dependencies Python sidecar
│   ├── .env.example          # Template konfigurasi environment sidecar
│   ├── README.md             # Panduan setup & daftar endpoint sidecar
│   └── ARCHITECTURE.md       # Kontrak A/B, DocumentMetadata, & arsitektur renderer
│
├── docs/                     # Pusat Dokumentasi Bersama
│   ├── AI_CHATBOT_ARCHITECTURE.md # Master arsitektur 7-layer RAG & panduan AI Assistant
│   ├── REFACTOR_PLAN.md      # Rencana & status refactoring serta security hardening
│   ├── platform-guide/       # 10 panduan fitur pengguna (di-index oleh AI RAG)
│   └── frontend/             # 36 berkas panduan lengkap integrasi API & UI
│       ├── endpoints/        # Spesifikasi 16 modul REST & SSE API (termasuk ai.md & auto-doc.md)
│       ├── flows/            # 14 alur sequence integrasi (termasuk 12-ai, 13-tour, 14-auto-doc)
│       ├── 00-api-client-setup.md # Setup fetch/useApi (credentials: 'include')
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
- **Opsional (Auto-Doc Sidecar `auto_doc/`)**: Python `3.11+`, Java `17+` (JRE untuk PlantUML), dan Pandoc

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
> - **Email**: `admin@kms.local`
> - **Password**: `AdminPassword123!`
> - **Peran**: `ROLE_SUPER_ADMIN` (Akses penuh ke seluruh modul sistem; divisi `IT Digital Development`)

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

### Setup Auto-Doc Sidecar (Opsional)

Untuk mengaktifkan fitur Auto-Generate SDD/UAT, Import SolDes (`.pdf`/`.docx`), dan Export KMS 10-Section ke `.docx`, jalankan sidecar FastAPI di `auto_doc/` (panduan lengkap di **[`auto_doc/README.md`](auto_doc/README.md)**):

```powershell
cd auto_doc
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env   # Isi minimal ANTHROPIC_API_KEY atau GEMINI_API_KEY
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Pastikan `backend/.env` menyetel `AUTO_DOC_SERVICE_URL="http://127.0.0.1:8000"`.

---

## 📖 Dokumentasi API & Swagger UI

API KMS dilengkapi dengan dokumentasi interaktif **OpenAPI 3.0 / Swagger UI** (aktif pada mode non-produksi, `NODE_ENV !== 'production'`):

👉 **[http://localhost:5000/api-docs](http://localhost:5000/api-docs)**

Fitur Swagger UI:
- **Katalog Izin Lengkap**: Setiap endpoint diberi tag `[Izin: PERMISSION_CODE]` sehingga kebutuhan hak akses langsung terlihat.
- **Try It Out**: Uji coba endpoint langsung dari browser dengan session cookie `kms_token` yang tersimpan otomatis.
- **Upload Specification**: Gambar banner/icon/flow/screen maks **10 MB** (`JPG/PNG/WEBP`, tanpa SVG), lampiran diagram Section 4 & 6 maks **15 MB/file** (`PNG/JPG/WEBP/PDF`, maks 10 file), dan dokumen teknis Section 10 / SolDes maks **100 MB** (`PDF/DOCX/DOC/XLSX/XLS/ZIP/PNG/JPEG`).

---

## 🎨 Area Kerja Frontend

Aplikasi frontend sudah dibangun menggunakan **Nuxt 4 (`^4.6.3`, SPA `ssr: false`)**, **Vue 3 (`^3.5.44`)**, **Tailwind CSS**, **TanStack Vue Query**, **Driver.js**, dan **DOMPurify + Marked**.

```powershell
cd frontend
npm install
npm run dev         # Development server di http://localhost:3000
npm run typecheck   # Validasi tipe TypeScript (vue-tsc)
npm test            # Unit test frontend (node --test tests/*.test.ts)
npm run build       # Build produksi
```

- **Environment Variable:** `NUXT_PUBLIC_API_BASE` (default: `http://localhost:5000/api/v1`)
- **Autentikasi:** Cookie HttpOnly `kms_token` melalui `credentials: 'include'` (ditangani oleh `app/composables/useApi.ts`).
- **Real-Time Notification Stream:** Terhubung ke `GET /api/v1/notifications/stream` menggunakan `EventSource` dengan `{ withCredentials: true }`.
- **Panduan Lengkap:** Lihat **[`frontend/README.md`](frontend/README.md)** dan **[`docs/frontend/README.md`](docs/frontend/README.md)** (16 panduan modul endpoint & 14 panduan alur UI).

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
