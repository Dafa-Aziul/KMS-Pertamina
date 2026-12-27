---
title: "Panduan Fitur: Auto-Doc Generator, Impor SolDes, Export SDD/UAT, Version Compare, dan Panduan Interaktif"
allowed_roles: ["ALL"]
target_route: "/projects"
---

# Panduan Fitur: Auto-Doc Generator, Impor SolDes, Export SDD/UAT, Version Compare, dan Panduan Interaktif

## 1. Auto-Generate SDD & UAT dari Source Code
Fitur ini menganalisis repositori aplikasi untuk menyusun dokumen **SDD (System Design Document)** dan **UAT (User Acceptance Test)** berformat `.docx` standar **PREMCO** beserta bundel diagram `.drawio.zip`, sekaligus membantu mengisi 10 seksi dokumentasi versi **`DRAFT`** atau **`REJECTED`**.

1. **Membuka Fitur**:
   - Buka halaman Detail Aplikasi (`/applications/:id`) pada versi yang dapat diedit (`DRAFT` / `REJECTED`).
   - Buka modal **Auto-Doc / Generate SDD & UAT** lalu pilih tab sumber **Source Code**.
2. **Pemeriksaan Kesiapan (Hard-Gate vs Soft-Warning)**:
   - **Hard-Gate (Wajib Terpenuhi)**: PIC Utama Aplikasi, PIC Project / Lead Coordinator, Manager / Business Process Owner, VP / Application Requestor, serta minimal 1 Developer pada Section 9 Team (atau anggota aplikasi).
   - **Soft-Warning (Opsional namun Disarankan)**: IT Solution Analyst, Design UI/UX, No. SDD/RFC, estimasi pengguna & area cakupan, serta checklist keamanan. Anda dapat melengkapinya langsung melalui panel **Quick-Fill** metadata PREMCO di dalam modal.
3. **Sumber Kode & Mode Repositori**:
   - Mendukung tautan **GitHub** (opsional personal token untuk repositori privat) atau unggah arsip **ZIP**.
   - Mendukung **Monorepo** (satu repositori dengan subfolder opsional) maupun **Multi-Repo** (beberapa repositori diberi tag peran seperti Backend/API, Frontend Web, Mobile App, atau Microservice).
4. **Pilihan Output & Sinkronisasi**:
   - Dokumen output: **SDD**, **UAT**, atau **SDD & UAT (`BOTH`)**.
   - Opsi pengisian otomatis 10 seksi dengan mode:
     - **`SMART_MERGE`**: Menambahkan data baru dan melengkapi kolom kosong tanpa menimpa isian manual yang sudah ada.
     - **`OVERWRITE`**: Mengganti konten seksi terkait dengan hasil analisis terbaru.
   - Opsi menyertakan paket diagram sumber **`.drawio.zip`** ke Section 10.
5. **Hasil**: Berkas `.docx` (beserta `.drawio.zip` jika diaktifkan) disimpan otomatis ke Section 10 lengkap dengan checksum **SHA-256** dan siap diunduh.

## 2. Impor SolDes (`.pdf` / `.docx`)
Jika tim sudah memiliki dokumen **Solution Design (SolDes)**, Anda dapat mengimpornya untuk mempercepat pengisian 10 seksi pada versi `DRAFT` atau `REJECTED`:

1. Buka modal **Impor SolDes** pada halaman Detail Aplikasi (`/applications/:id`).
2. Unggah berkas berformat **`.pdf`** atau **`.docx`** dengan ukuran maksimal **100 MB**.
3. Sistem mengekstrak isi dokumen secara asinkron dan menampilkan langkah **Preview**:
   - Tinjau hasil ekstraksi untuk setiap seksi (1 sampai 10).
   - Centang hanya seksi yang ingin diterapkan ke versi draf.
   - Untuk gambar yang terdeteksi di dalam dokumen, atur **kategori pemetaan** (Section 4 Use Case Diagram, Section 5 Activity/Flow atau Mockup UI, Section 6 System Architecture / ERD / Component, atau **Lewati**), judul, deskripsi, serta kaitannya dengan nama fitur.
4. Pilih mode penggabungan: **`SMART_MERGE`** atau **`OVERWRITE`**.
5. Klik terapkan. Jika Section 10 dicentang, berkas SolDes asli otomatis dilampirkan ke Section 10 sebagai kategori **FSD** dengan checksum **SHA-256**.

## 3. Export SDD & UAT dari 10 Seksi KMS
Fitur ini mencetak dokumen resmi `.docx` langsung dari data 10 seksi yang sudah tersimpan di KMS:

1. **Kesiapan Data**: Sistem memeriksa kelengkapan **9 seksi wajib** (About, Information, Links, Roles, Features, Architecture, Tech Stacks, History, Team) serta **Hard-Gate pejabat persetujuan/developer**. Jika ada yang belum lengkap, tersedia tautan langsung untuk melompat ke tab terkait.
2. **Pilihan Metode Penyusunan**:
   - **`AI_ENRICHED` (Disarankan)**: Merapikan narasi PREMCO, Use Case, skenario UAT, serta membantu melengkapi diagram yang masih kosong. Mendukung output **SDD**, **UAT**, atau **SDD & UAT (`BOTH`)**.
   - **`DIRECT_EXPORT` (0 AI, Khusus SDD)**: Mencetak langsung data 10 seksi dan gambar yang ada di KMS tanpa pemrosesan AI.
3. **Perilaku Berdasarkan Status Versi**:
   - Pada **`DRAFT` / `REJECTED`**: Tersedia opsi menyimpan diagram AI yang masih kosong ke Section 4/5/6 dan melampirkan `.drawio.zip` ke Section 10. Dokumen `.docx` hasil export juga disimpan ke Section 10 (SHA-256).
   - Pada **`IN_REVIEW` / `PUBLISHED` (Read-Only Export)**: Dokumen `.docx` dibuat dan langsung dapat diunduh **tanpa mengubah** data versi yang sudah terkunci.

## 4. Perbandingan Versi (Version Compare)
Untuk meninjau perubahan dokumentasi antar versi pada halaman Detail Aplikasi (`/applications/:id`):

1. Pilih versi pembanding melalui dropdown **Compare / Bandingkan Versi**.
2. Banner perbandingan (**`VersionDiffBanner`**) akan menampilkan:
   - Nomor versi dasar (`base`) dan versi target (`target`).
   - Jumlah ringkasan perubahan: **`+Baru`**, **`~Diubah`**, dan **`-Dihapus`**.
   - Daftar tombol *pill* untuk melompat cepat ke seksi yang berubah.
   - Rincian nilai lama (*coret merah*) vs nilai baru (*hijau*) langsung di bawah tab yang sedang aktif.
3. Gunakan tombol tukar untuk membalik arah perbandingan atau klik **"Tutup"** untuk keluar dari mode perbandingan.

## 5. Panduan Interaktif (Product Tour)
KMS menyediakan panduan layar interaktif (*Product Tour* berbasis Driver.js) yang otomatis menyesuaikan peran dan hak akses pengguna:

- **Memulai Ulang Panduan Halaman Aktif**: Klik ikon tanda tanya (**`?`**) di header atas (*Panduan Halaman Ini*).
- **Halaman yang Didukung**: Dashboard (`/dashboard`), daftar Proyek (`/projects`), Detail Proyek (`/projects/:id`), Detail Aplikasi (`/applications/:id`), Approval Inbox (`/approvals`), Audit & Verifikasi Kriptografi (`/approvals/audit`), Functions (`/functions`), Role Management (`/roles`), dan User Management (`/users`).
- **Reset Semua Panduan**: Klik menu profil di pojok kanan atas header, lalu pilih **"Reset Semua Panduan"** (`PATCH /auth/tour-progress`). Status seluruh panduan diatur ulang dan panduan untuk halaman yang sedang dibuka langsung dimulai kembali.
