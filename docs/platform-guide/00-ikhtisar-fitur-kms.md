---
title: "Panduan Fitur: Ikhtisar Lengkap Fitur dan Fungsi Aplikasi KMS"
allowed_roles: ["ALL"]
target_route: "/"
---

# Panduan Fitur: Ikhtisar Lengkap Fitur dan Fungsi Aplikasi KMS

## 1. Mengenal Aplikasi KMS Pertamina
Knowledge Management System (KMS) adalah platform enterprise arsitektur dan dokumentasi sistem terpadu di lingkungan Pertamina. Sistem ini dirancang untuk mendokumentasikan, mengelola, meninjau, dan mendistribusikan pengetahuan teknis aplikasi lintas divisi secara terstruktur, aman, dan dapat diaudit secara kriptografis.

## 2. Daftar Fitur Utama Aplikasi KMS
Platform KMS menyediakan fitur-fitur utama yang saling terintegrasi:

### 1. Autentikasi, Ganti Password, dan Profil Pengguna (`/login`)
- Masuk ke sistem menggunakan **Email korporat** dan **Password**.
- Keamanan sesi berbasis cookie JWT **HttpOnly**, **Secure**, dan **SameSite=Lax** yang terlindungi dari serangan XSS.
- Manajemen status pengguna: **ACTIVE** (aktif) dan **INACTIVE** (non-aktif dengan pencabutan akses seketika / *0 ms revocation* via `PermissionCache`).
- Pencabutan sesi otomatis (`401 SESSION_INVALIDATED`) apabila role atau divisi pengguna diubah oleh administrator.
- Fitur **Ganti Password** (`PATCH /auth/change-password`) dan **Reset Semua Panduan** (`PATCH /auth/tour-progress`) langsung dari menu profil di header.

### 2. Omnibox Global Search (`Ctrl + K` / `Cmd + K`)
- Mesin pencari cepat di bagian atas layar atau melalui pintasan keyboard `Ctrl + K` (`Cmd + K` di macOS).
- Mencari secara paralel di 4 entitas: Proyek, Aplikasi, Fitur teknis, dan Dokumen resmi.

### 3. Virtual Mindmap Interaktif (Tab Aplikasi)
- Visualisasi struktur pengetahuan aplikasi yang dihitung dinamis (*on-the-fly*) dari data versi Published aktif tanpa tabel database fisik.
- Diakses langsung melalui tab **Mindmap** di halaman Detail Aplikasi (`/applications/:id?tab=mindmap`). Tidak terdapat menu Mindmap terpisah di sidebar (rute `/mindmap` otomatis mengarahkan ke tab tersebut).
- Menampilkan 4 cabang pengetahuan: **Users**, **Features**, **Technology**, dan **Documents**.

### 4. Manajemen Proyek & Aplikasi (`/projects`)
- Pengelolaan proyek di bawah Divisi/Function korporat (misal: IT Digital, Finance, HC) melalui menu sidebar **"Projects & Apps"** (`/projects`).
- Penetapan pimpinan proyek berjenjang: **PIC Project**, **Manager**, dan **Vice President (VP)**.
- Penambahan aplikasi teknis langsung dari halaman Detail Proyek (`/projects/:id`), lengkap dengan pilihan `application_type`, `approval_tier_target`, `development_status`, dan PIC Utama.
- **Inisialisasi Otomatis**: Saat aplikasi dibuat, sistem secara atomik membuat Versi `1.0.0` berstatus **DRAFT** dan mendaftarkan PIC Utama ke daftar anggota aplikasi (`user_applications`).

### 5. Pengelolaan Dokumentasi 10 Seksi Standar Industri
Setiap versi aplikasi memuat 10 seksi dokumentasi lengkap:
1. **About**: Gambaran umum, latar belakang, tujuan bisnis, dan ruang lingkup aplikasi.
2. **Information**: Metadata operasional, demografi, kodifikasi PREMCO (SDD/RFC/WO), akses jaringan, dan checklist keamanan.
3. **Links**: Tautan repositori Git, CI/CD, staging, production, Swagger API, dan desain.
4. **Roles**: Matriks peran pengguna serta galeri **Use Case Diagram** (`role-usecases`).
5. **Features**: Daftar fitur, modul bisnis, activity/flow diagram, dan screenshot UI.
6. **Architecture**: Layer arsitektur serta galeri **Architecture Diagrams** (`architecture-diagrams`: ERD, System, Component).
7. **Technology**: Rincian bahasa pemrograman, framework, database, cloud, dan tools.
8. **History**: Catatan rilis (Changelog) dan riwayat pembaruan.
9. **Team**: Daftar anggota tim pengembang beserta perannya (terpisah dari hak akses aplikasi **Kelola Anggota**).
10. **Documents**: Manajemen berkas resmi (`.pdf`, `.docx`, `.doc`, `.xlsx`, `.xls`, `.zip`, `.png`, `.jpg`, `.jpeg`, maks. `100 MB`) disertai checksum **SHA-256**.

### 6. Siklus Versi, Deep-Cloning, dan Perbandingan Versi
- Siklus status formal: `DRAFT` (pengeditan) -> `IN_REVIEW` (peninjauan) -> `PUBLISHED` (aktif permanen dan read-only) atau `REJECTED` (dapat langsung diedit & diajukan ulang tanpa membuat versi baru).
- Aturan Invarian: Satu aplikasi hanya boleh memiliki maksimal 1 versi non-published (`DRAFT` atau `IN_REVIEW`).
- **Tambah Versi (Deep-Cloning)**: Mengkloning seluruh isi 10 seksi (termasuk `role_use_cases` dan `architecture_diagrams`) dari versi `PUBLISHED` aktif secara atomik ke draf versi baru.
- **Perbandingan Versi (`VersionDiffBanner`)**: Membandingkan perubahan antar versi (`+Baru`, `~Diubah`, `-Dihapus`) langsung per seksi di halaman Detail Aplikasi.

### 7. Alur Persetujuan 4-Tier Strict Assignment (`/approvals` & `/approvals/audit`)
- Pengajuan review (`DRAFT`/`REJECTED` -> `IN_REVIEW`) tidak otomatis menyetujui Tier 1 (`PIC`) dan tidak memiliki bypass Super Admin.
- Peninjauan berurutan sesuai penugasan eksplisit pada aplikasi/proyek:
  1. **Tier 1 — PIC Utama** (`app.pic_id`)
  2. **Tier 2 — PIC Project** (`project.pic_project_id`)
  3. **Tier 3 — Manager** (`project.manager_id`)
  4. **Tier 4 — Vice President / VP** (`project.vp_id`)
- Proses berhenti otomatis di `approval_tier_target` aplikasi dan langsung mempublikasikan versi (`PUBLISHED`).
- Setiap persetujuan dibubuhi tanda tangan digital **HMAC-SHA256** dan hash snapshot Canonical JSON, dengan pemeriksaan integritas pra-persetujuan pada Tier 2+ serta halaman **Audit & Verifikasi Kriptografi** (`/approvals/audit`).

### 8. Auto Document Generator, Impor SolDes, dan Export 10 Seksi
- **Auto-Generate SDD & UAT dari Source Code**: Analisis repositori GitHub atau berkas ZIP (Monorepo/Multi-Repo) untuk menyusun dokumen `.docx` PREMCO beserta bundel `.drawio.zip` dan mengisi 10 seksi KMS (`SMART_MERGE` atau `OVERWRITE`).
- **Impor SolDes**: Ekstraksi berkas `.pdf` atau `.docx` (maks. `100 MB`) ke pratinjau 10 seksi dan pemetaan gambar sebelum diterapkan ke versi draf.
- **Export SDD/UAT dari 10 Seksi KMS**: Ekspor langsung melalui mode `AI_ENRICHED` (SDD/UAT) atau `DIRECT_EXPORT` (khusus SDD, tanpa AI), termasuk mode baca (*read-only*) pada versi `PUBLISHED` / `IN_REVIEW`.

### 9. Manajemen Role dan Hak Akses Dinamis (`/roles` & `/users`)
- Arsitektur **2-Tier Dynamic RBAC** dengan Master Roles dan 39 permission aktif di Role Management (aksi persetujuan 4-tier ditentukan secara hardcoded berdasarkan penugasan eksplisit, bukan Role Management).
- Validasi 0 ms via In-Memory `PermissionCache` dan dukungan **Contextual PIC Engine**.

### 10. Pusat Notifikasi Real-Time (`/notifications`)
- Notifikasi instan ke browser via **Server-Sent Events (SSE)** (`/notifications/stream`) yang tersimpan persisten di MySQL.
- Mencakup 12 pemicu resmi (persetujuan, revisi, publikasi, penugasan, dokumen, perubahan status aplikasi, dan peringatan tamper keamanan) dengan navigasi *deep-link* langsung ke tujuan.

### 11. Panduan Interaktif (Product Tour Driver.js)
- Tur interaktif kontekstual sesuai peran pengguna di tiap halaman utama KMS.
- Dapat diputar ulang lewat ikon bantuan (`?`) di header atau direset seluruhnya melalui **Reset Semua Panduan** di menu profil.

### 12. AI Knowledge Assistant (Chatbot RAG)
- Asisten AI melayang (*Floating Widget*) yang menjawab pertanyaan teknis aplikasi berstatus `PUBLISHED` dan panduan penggunaan KMS secara faktual (*closed-book*).
- Menampilkan streaming teks real-time beserta sitasi rujukan interaktif yang dapat diklik untuk membuka halaman/tab terkait.
