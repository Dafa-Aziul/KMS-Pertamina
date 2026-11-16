---
title: "Panduan Fitur: Pengelolaan Dokumentasi 10 Seksi Aplikasi"
allowed_roles: ["SUPER_ADMIN", "VP", "MANAGER", "TEAM_LEADER", "DEVELOPER"]
target_route: "/applications"
---

# Panduan Fitur: Pengelolaan Dokumentasi 10 Seksi Aplikasi

## 1. Ikhtisar 10 Seksi Dokumentasi KMS
Setiap versi aplikasi di KMS memuat 10 seksi dokumentasi standar industri untuk memastikan kelengkapan informasi sistem:

| No | Seksi | Deskripsi & Cakupan Data |
|---|---|---|
| 1 | **About** | Gambaran umum sistem, latar belakang, tujuan bisnis, dan cakupan aplikasi. |
| 2 | **Information** | Detail operasional: PIC utama, status lingkungan, platform, repository Git, dan CI/CD pipeline. |
| 3 | **Links** | Tautan eksternal esensial (Environment Staging, Production, Swagger API Docs, Figma, Jira). |
| 4 | **Roles** | Matriks peran pengguna internal dan eksternal, hak akses fitur, dan kewenangan operasional. |
| 5 | **Features** | Rincian modul bisnis, fitur fungsional sistem, input/output, dan batasan alur kerja. |
| 6 | **Architecture** | Diagram arsitektur teknis, topologi server/cloud, diagram jaringan, dan interaksi komponen. |
| 7 | **Technology** | Rincian tech stack: Bahasa pemrograman, runtime, framework frontend/backend, database, dan cache. |
| 8 | **History** | Catatan riwayat versi (Changelog), daftar perbaikan bug, fitur baru, dan breaking changes. |
| 9 | **Team** | Struktur tim pengembang, nama kontributor, peran teknis (Frontend, Backend, QA, DevOps), dan kontak. |
| 10 | **Documents** | Manajemen berkas dokumen resmi (PDF, DOCX, diagram) disertai hash verifikasi SHA-256. |

## 2. Aturan Ketat Immutabilitas Versi (Read-Only)
- **Hanya Versi DRAFT yang Dapat Diedit**: Anda hanya dapat menambah, mengubah, atau menghapus konten pada 10 seksi jika versi aplikasi berstatus **DRAFT**.
- **Versi IN_REVIEW & PUBLISHED Bersifat Terkunci (Immutable)**: Ketika versi diajukan untuk review atau telah disetujui/terpublikasi, seluruh 10 seksi langsung dikunci secara permanen di tingkat middleware backend (`validateVersionDraftState`). Pengguna hanya dapat membaca (*read-only*).

## 3. Tata Cara Mengisi dan Memperbarui Dokumentasi Seksi
1. Buka menu **"Applications"** (`/applications`) dan pilih aplikasi yang bersangkutan.
2. Pastikan Anda sedang melihat versi yang berstatus **DRAFT**. Jika aplikasi saat ini hanya memiliki versi PUBLISHED, Anda perlu membuat versi draft baru terlebih dahulu melalui fitur **"Tambah Versi"** (Add Version).
3. Pilih tab seksi yang ingin Anda perbarui (misalnya: *Features*, *Tech Stacks*, atau *Architecture*).
4. Klik tombol **"Edit Seksi"** di bagian atas tab yang aktif.
5. Lengkapi atau ubah konten:
   - Kolom deskripsi dan catatan mendukung format **Markdown** standar (headings, bold, bullet points, code blocks, dan tabel).
6. Klik tombol **"Simpan Perubahan"**. Sistem akan memvalidasi payload dan memperbarui data seksi di database.

## 4. Tata Cara Mengunggah dan Mengelola Dokumen (Seksi 10)
Seksi ke-10 (Documents) memungkinkan Anda mengunggah dokumen teknis pendukung:
1. Buka tab **"Documents"** pada halaman detail versi DRAFT aplikasi.
2. Klik tombol **"+ Unggah Dokumen"**.
3. Isi informasi dokumen:
   - **Nama Dokumen**: Nama resmi dokumen (misal: "Dokumen Arsitektur Sistem 2026").
   - **Kategori**: Pilih kategori (misal: Arsitektur, Panduan Pengguna, Desain UI/UX, Skema Database).
   - **Versi Dokumen**: Masukkan nomor versi dokumen internal (misal: "v1.0").
   - **Ringkasan**: Keterangan singkat isi dokumen.
   - **File Dokumen**: Pilih berkas yang akan diunggah (mendukung format `.pdf`, `.docx`, `.doc`, `.xlsx`, `.pptx`, `.txt`, `.md`, `.zip`, maksimal 50MB).
4. Klik tombol **"Unggah Dokumen"**.
5. **Mekanisme Otomatis Backend**:
   - Sistem menyimpan berkas ke dalam direktori terstruktur berdasarkan hierarki proyek dan aplikasi.
   - Sistem secara otomatis menghitung nilai **Checksum SHA-256** dari berkas yang diunggah untuk menjamin integritas file terhadap manipulasi di masa mendatang.
   - Teks dari dokumen PDF/DOCX yang diunggah akan diekstraksi secara otomatis untuk dijadikan basis pengetahuan asisten AI saat versi nantinya dipublikasikan.
