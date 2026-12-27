---
title: "Panduan Fitur: Pengelolaan Dokumentasi 10 Seksi Aplikasi"
allowed_roles: ["SUPER_ADMIN", "VP", "MANAGER", "PIC_PROJECT", "DEVELOPER"]
target_route: "/projects"
---

# Panduan Fitur: Pengelolaan Dokumentasi 10 Seksi Aplikasi

## 1. Ikhtisar 10 Seksi Dokumentasi KMS
Setiap versi aplikasi memuat 10 seksi dokumentasi standar industri:

| No | Seksi | Deskripsi & Cakupan Data |
|---|---|---|
| 1 | **About** | Gambaran umum sistem, latar belakang, tujuan bisnis, dan cakupan aplikasi. |
| 2 | **Information** | Status operasional, tanggal pengembangan/pembaruan, kodifikasi standar **PREMCO** (No. SDD, RFC, Work Order, klasifikasi dokumen, Business Relationship/IT Solution, Value Chain, Application Landscape, Business Requestor/User, estimasi pengguna, Value Rp, area cakupan), akses jaringan (Internal/Internet), dan checklist keamanan (Penetration Test, Secure Coding, Reverse Proxy). Tersedia toggle tampilan **Card / Tabel**. |
| 3 | **Links** | Tautan eksternal esensial termasuk **repositori Git**, **CI/CD pipeline**, Environment Staging/Production, Swagger API Docs, dan Figma. |
| 4 | **Roles** | Matriks peran pengguna internal/eksternal serta galeri **Use Case Diagram** (`role-usecases`). |
| 5 | **Features** | Rincian modul bisnis, fitur fungsional, activity/flow diagram, dan mockup/screenshot UI. |
| 6 | **Architecture** | Layer arsitektur teknis serta galeri **Architecture Diagrams** (`architecture-diagrams`: System Architecture, ERD, Component Integration). Tersedia toggle tampilan **Card / Tabel**. |
| 7 | **Technology** | Rincian tech stack: bahasa pemrograman, runtime, framework, database, cache, dan infrastruktur. |
| 8 | **History** | Catatan riwayat rilis (Changelog), perbaikan bug, dan perubahan fitur. |
| 9 | **Team** | Dokumentasi struktur tim pengembang dan peran teknis (Frontend, Backend, QA, Analyst, UI/UX). *Catatan: hak akses aplikasi diatur lewat tombol **"Kelola Anggota"**, bukan tab ini.* |
| 10 | **Documents** | Berkas dokumen resmi (SDD, UAT, FSD, dll.) disertai checksum otomatis **SHA-256**. |

## 2. Aturan Immutabilitas Versi
- **Dapat Diedit pada `DRAFT` dan `REJECTED`**: Anda dapat menambah, mengubah, atau menghapus konten pada 10 seksi selama versi berstatus **`DRAFT`** atau **`REJECTED`**.
- **Terkunci pada `IN_REVIEW` dan `PUBLISHED`**: Begitu versi diajukan untuk ditinjau (`IN_REVIEW`) atau telah terpublikasi (`PUBLISHED`), seluruh 10 seksi bersifat *read-only* (terkunci permanen untuk `PUBLISHED`).

## 3. Tata Cara Mengisi dan Memperbarui Seksi
1. Buka menu **"Projects & Apps"** (`/projects`), pilih proyek lalu aplikasi terkait (`/applications/:id`).
2. Pastikan versi aktif yang Anda pilih berstatus **`DRAFT`** atau **`REJECTED`**. Jika hanya tersedia versi `PUBLISHED`, klik **"Tambah Versi"** terlebih dahulu.
3. Pilih tab seksi yang ingin diubah (pada Seksi 2 *Information* dan Seksi 6 *Architecture*, Anda dapat beralih antara tampilan **Card** dan **Tabel**).
4. Klik tombol **"Edit"** atau tambah item pada tab tersebut, isi data (mendukung Markdown untuk kolom deskripsi panjang), lalu simpan.

## 4. Galeri Use Case Diagram (Seksi 4) & Architecture Diagrams (Seksi 6)
- **Seksi 4 — Use Case Diagram (`role-usecases`)**:
  - Unggah diagram use case di area *dropzone* pada tab **Roles** (mendukung unggah banyak berkas sekaligus).
  - Format yang didukung: **PNG, JPG/JPEG, WEBP, atau PDF**.
  - Batas ukuran: maksimal **15 MB per berkas**, hingga **10 berkas** sekaligus.
- **Seksi 6 — Architecture Diagrams (`architecture-diagrams`)**:
  - Pilih kategori diagram (System Architecture, ERD / Skema Database, atau Component Integration), lalu unggah di area *dropzone* pada tab **Architecture**.
  - Format yang didukung: **PNG, JPG/JPEG, WEBP, atau PDF**.
  - Batas ukuran: maksimal **15 MB per berkas**, hingga **10 berkas** sekaligus.
  - Diagram pada Seksi 4 dan 6 juga dapat terisi otomatis melalui fitur **Auto-Generate SDD/UAT dari Source Code** atau **Impor SolDes**.

## 5. Mengunggah Dokumen Resmi (Seksi 10)
1. Buka tab **"Documents"** pada versi **`DRAFT`** atau **`REJECTED`**.
2. Klik **"+ Unggah Dokumen"**, lalu lengkapi nama dokumen, kategori, versi dokumen, ringkasan, dan berkas.
3. **Format yang diizinkan**: `.pdf`, `.docx`, `.doc`, `.xlsx`, `.xls`, `.zip`, `.png`, `.jpg`, `.jpeg`.
4. **Ukuran maksimal**: **100 MB** per berkas.
5. Backend otomatis menghitung checksum **SHA-256** untuk verifikasi integritas fisik berkas dan mengindeks isi PDF/DOCX ke AI Knowledge Assistant setelah versi dipublikasikan.

## 6. Percepatan Pengisian dengan Impor SolDes & Auto-Doc / Export
Untuk mengisi 10 seksi lebih cepat atau mengekspor dokumen resmi `.docx` berstandar PREMCO, Anda dapat menggunakan:
- **Impor SolDes** (`.pdf` / `.docx`, maks. 100 MB) untuk mengekstrak teks dan gambar langsung ke draf versi.
- **Auto-Generate SDD & UAT dari Source Code** atau **Export SDD/UAT dari 10 Seksi KMS**.

Lihat panduan lengkapnya pada dokumen [Panduan Auto-Doc Generator, Impor SolDes, dan Export KMS](./09-auto-doc-dan-soldes.md).
