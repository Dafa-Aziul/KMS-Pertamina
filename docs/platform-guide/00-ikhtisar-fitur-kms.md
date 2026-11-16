---
title: "Panduan Fitur: Ikhtisar Lengkap Fitur dan Fungsi Aplikasi KMS"
allowed_roles: ["ALL"]
target_route: "/"
---

# Panduan Fitur: Ikhtisar Lengkap Fitur dan Fungsi Aplikasi KMS

## 1. Mengenal Aplikasi KMS Pertamina
Knowledge Management System (KMS) adalah platform enterprise arsitektur dan dokumentasi sistem terpadu di lingkungan Pertamina. Sistem ini dirancang untuk mendokumentasikan, mengelola, meninjau, dan mendistribusikan pengetahuan teknis aplikasi lintas divisi secara terstruktur, aman, dan dapat diaudit secara kriptografis.

## 2. Daftar Fitur Utama Aplikasi KMS
Platform KMS menyediakan 11 modul dan fitur utama yang saling terintegrasi:

### 1. Autentikasi dan Profil Pengguna (`/login`)
- Masuk ke sistem menggunakan NIK atau Username dan Password.
- Keamanan tingkat tinggi berbasis sesi cookie JWT **HttpOnly**, **Secure**, dan **SameSite=Lax** yang kebal dari serangan XSS.
- Manajemen status pengguna: **ACTIVE** (aktif dapat menggunakan sistem) dan **INACTIVE** (non-aktif dengan pencabutan akses seketika / *0 ms revocation* via `PermissionCache`).
- Melihat profil pengguna, peran aktif, dan keluar (logout) secara aman.

### 2. Omnibox Global Search (`Ctrl + K` / `Cmd + K`)
- Mesin pencari cepat terpadu di bagian atas layar atau melalui shortcut keyboard `Ctrl + K`.
- Menemukan informasi secara paralel di 4 entitas: Proyek, Aplikasi, Fitur teknis, dan Dokumen resmi (PDF/DOCX).

### 3. Virtual Mindmap Interaktif (`/mindmap`)
- Visualisasi struktur pengetahuan sistem yang dihitung secara dinamis (*on-the-fly*) dari data versi Published aktif tanpa tabel database fisik.
- Menampilkan 4 cabang pengetahuan:
  - **Users**: PIC pengembang, tim proyek, dan matriks peran pengguna.
  - **Features**: Modul bisnis dan fitur fungsional aplikasi.
  - **Technology**: Tech stack lengkap (Frontend, Backend, Database, Cloud, Cache).
  - **Documents**: Dokumen resmi dan spesifikasi teknis.
- Mendukung fitur zoom, pan, perluasan node, serta tautan langsung ke seksi terkait.

### 4. Manajemen Proyek (`/projects`)
- Pengelolaan wadah proyek di bawah Divisi/Function korporat (misal: IT Digital, Finance, HC).
- Penetapan struktur pimpinan proyek berjenjang: **Team Leader**, **Manager**, dan **Vice President (VP)**.
- Unggah langsung gambar banner/sampul proyek via single-endpoint.

### 5. Manajemen Aplikasi (`/applications`)
- Pendaftaran entitas aplikasi teknis di bawah proyek induk.
- Penetapan **PIC (Person in Charge)** atau Lead Developer utama.
- Unggah berkas ikon logo aplikasi.
- **Inisialisasi Otomatis**: Saat aplikasi dibuat, sistem secara atomik membuat Versi 1.0.0 berstatus **DRAFT** dan mendaftarkan PIC ke tabel hak akses aplikasi.

### 6. Pengelolaan Dokumentasi 10 Seksi Standar Industri
Setiap aplikasi mendokumentasikan 10 aspek teknis lengkap:
1. **About**: Latar belakang, tujuan, dan sasaran bisnis.
2. **Information**: Operasional, repositori Git, platform, dan CI/CD.
3. **Links**: Tautan staging, production, Swagger API, dan Figma.
4. **Roles**: Matriks hak akses peran pengguna internal/eksternal.
5. **Features**: Daftar fitur, modul bisnis, dan alur kerja fungsional.
6. **Architecture**: Diagram arsitektur teknis dan topologi jaringan server.
7. **Technology**: Rincian framework, bahasa pemrograman, database, dan tools.
8. **History**: Catatan rilis (Changelog), bug fixing, dan riwayat pembaruan.
9. **Team**: Anggota tim pengembang dan perannya.
10. **Documents**: Unggah berkas pendukung (PDF, DOCX, diagram) disertai kalkulasi otomatis Checksum SHA-256 untuk bukti keaslian file.

### 7. Siklus Versi dan Deep-Cloning (`addVersion`)
- Siklus status formal: `DRAFT` (pengeditan) -> `IN_REVIEW` (peninjauan) -> `PUBLISHED` (resmi aktif dan permanen read-only) atau `REJECTED` (perbaikan).
- Aturan Invarian: Satu aplikasi hanya boleh memiliki maksimal 1 versi non-published (`DRAFT` atau `IN_REVIEW`).
- Fitur **Tambah Versi (Deep-Cloning)**: Menduplikasi seluruh isi 10 seksi dari versi Published sebelumnya ke draf versi baru secara atomik dalam transaksi database berkecepatan tinggi.

### 8. Alur Persetujuan Berjenjang (Sequential Multi-Tier Approval `/approvals`)
- PIC mengajukan review versi DRAFT yang sudah lengkap.
- Peninjauan berurutan 3 tingkatan kepemimpinan:
  - **Tier 1 — Team Leader**: Pemeriksaan teknis dan fitur.
  - **Tier 2 — Manager**: Pemeriksaan keselarasan proses bisnis dan integrasi.
  - **Tier 3 — Vice President (VP)**: Otorisasi final eksekutif.
- Setiap persetujuan dibubuhi tanda tangan digital **HMAC-SHA256** dan hash snapshot Canonical JSON.
- **Auto-Publish Transition**: Begitu approver tingkat terakhir (VP) menyetujui, versi langsung terpublikasi resmi (*PUBLISHED*), mengarsipkan versi lama, dan memicu pengindeksan AI.

### 9. Manajemen Role dan Hak Akses Dinamis (2-Tier Dynamic RBAC `/admin/roles`)
- Kombinasi Master Roles (`SUPER_ADMIN`, `VP`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER`) dan izin aksi berbutir halus (PBAC granular).
- **In-Memory PermissionCache**: Validasi hak akses berlangsung dalam 0 milidetik.
- **Contextual PIC Engine**: PIC aplikasi secara otomatis mendapatkan hak kelola penuh atas aplikasi yang ditugaskan kepadanya.

### 10. Pusat Notifikasi Real-Time (Server-Sent Events)
- Notifikasi langsung ke browser tanpa refresh via protokol SSE (`/notifications/stream`).
- 12 pemicu notifikasi otomatis (giliran review, persetujuan, penolakan revisi, auto-published, penugasan tim, upload dokumen, dll).
- Fitur tandai sudah dibaca, tandai semua dibaca, soft-delete, dan pemulihan.
- Navigasi pintar (*Deep-Linking*) langsung menuju tab tujuan (`?tab=approval`, `?tab=documents`, dll).

### 11. AI Knowledge Assistant (Chatbot RAG)
- Asisten AI pintar dengan antarmuka melayang (*Floating Widget*) Pertamina Corporate UI.
- Menjawab pertanyaan dokumentasi teknis aplikasi berstatus Published dan panduan tata cara penggunaan fitur KMS secara faktual (*Closed-Book*).
- Menampilkan aliran teks kata demi kata (*Real-Time SSE Streaming*) serta kartu sitasi rujukan interaktif `[1]`, `[2]` yang dapat diklik langsung untuk berpindah ke halaman/fitur terkait.
- Merespons sapaan percakapan sederhana secara ramah dan instan (0 ms).
