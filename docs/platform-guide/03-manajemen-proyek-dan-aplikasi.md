---
title: "Panduan Fitur: Manajemen Proyek dan Aplikasi"
allowed_roles: ["SUPER_ADMIN", "VP", "MANAGER", "PIC_PROJECT", "DEVELOPER"]
target_route: "/projects"
---

# Panduan Fitur: Manajemen Proyek dan Aplikasi

## 1. Hierarki Organisasi KMS
KMS menstrukturkan repositori dokumentasi ke dalam 4 tingkatan:
1. **Function (Divisi)**: Entitas tertinggi organisasi (contoh: IT Digital, Finance, Human Capital).
2. **Project**: Wadah kumpulan aplikasi di bawah satu divisi, dipimpin oleh **PIC Project**, **Manager**, dan **Vice President (VP)**.
3. **Application**: Entitas sistem teknis spesifik dengan **PIC Utama** dan anggota pengembang (`user_applications`).
4. **Application Version**: Snapshot versi dokumentasi (`DRAFT` -> `IN_REVIEW` -> `PUBLISHED` atau `REJECTED`).

## 2. Tata Cara Membuat Proyek Baru
Kewenangan akses: pengguna dengan izin `PROJECT_CREATE` (seperti Super Admin atau Manager di divisinya). Peran di bawah VP hanya dapat membuat atau memindahkan proyek di dalam `function_id` divisinya sendiri.

1. Buka menu **"Projects & Apps"** (`/projects`) pada sidebar.
2. Klik tombol **"+ Buat Proyek Baru"**.
3. Lengkapi formulir:
   - **Nama Proyek**: Nama resmi proyek.
   - **Deskripsi**: Ringkasan cakupan dan tujuan proyek.
   - **Function (Divisi)**: Divisi pemilik proyek.
   - **PIC Project**: Penanggung jawab teknis proyek (Approver Tier 2).
   - **Manager**: Manajer fungsional peninjau proyek (Approver Tier 3).
   - **Vice President (VP)**: Pimpinan divisi untuk persetujuan akhir (Approver Tier 4).
   - **Banner Proyek**: Unggah gambar sampul proyek dengan format **JPG, PNG, atau WEBP** (maksimal **10 MB**, tidak mendukung SVG).
4. Klik **"Simpan Proyek"** (`POST /projects`).

## 3. Tata Cara Mengedit Proyek
1. Buka halaman detail proyek (`/projects/:id`).
2. Klik tombol **"Edit Proyek"**.
3. Perbarui nama, deskripsi, penugasan pemimpin proyek (PIC Project, Manager, VP), atau unggah banner baru (JPG/PNG/WEBP, maks. **10 MB**).
4. Klik **"Simpan Perubahan"** (`PUT /projects/:projectId`).

## 4. Tata Cara Menambahkan Aplikasi Baru
Kewenangan akses: pengguna dengan izin `APPLICATION_CREATE` (seperti Super Admin, Manager, atau PIC Project sesuai cakupan).

Aplikasi **tidak** dibuat dari menu sidebar terpisah, melainkan melalui halaman Detail Proyek:
1. Buka menu **"Projects & Apps"** (`/projects`), lalu klik proyek induk yang diinginkan (`/projects/:id`).
2. Klik tombol **"+ Tambah Aplikasi Baru"**.
3. Lengkapi formulir aplikasi:
   - **Nama Aplikasi**: Nama unik aplikasi teknis (misal: "KMS Core API").
   - **Tipe Aplikasi (`application_type`)**: Pilih salah satu — `WEB_APPLICATION`, `MOBILE_APPLICATION`, `BACKEND_SERVICE`, atau `INTEGRATION_SYSTEM`.
   - **PIC Utama (`pic_id`)**: Pilih Lead Developer penanggung jawab aplikasi (Approver Tier 1).
   - **Target Approval Tier (`approval_tier_target`)**: Batas akhir persetujuan versi sebelum otomatis `PUBLISHED` — `PIC`, `PIC_PROJECT`, `MANAGER`, atau `VP`.
   - **Status Pengembangan (`development_status`)**: Pilih `DEVELOPMENT`, `PRODUCTION`, `MAINTENANCE`, atau `DEPRECATED`.
   - **Deskripsi Singkat**: Ringkasan fungsionalitas utama aplikasi.
   - **Ikon Aplikasi**: Unggah gambar ikon aplikasi (format JPG/PNG/WEBP, maks. **10 MB**).
4. Klik **"Buat Aplikasi"** (`POST /applications`).
5. **Inisialisasi Otomatis Backend**:
   - Aplikasi dibuat secara atomik bersama **Versi `1.0.0`** berstatus **DRAFT** lengkap dengan 10 seksi awal.
   - `pic_id` otomatis didaftarkan ke `user_applications` sehingga memperoleh hak kelola penuh (*Contextual PIC*).

## 5. Mengelola Hak Akses Anggota Aplikasi ("Kelola Anggota")
Manajemen akses pengguna ke aplikasi dilakukan melalui tombol **"Kelola Anggota"** (`AppMembersModal`), **bukan** melalui Tab 9 Team:
- **Tab 9 Team** hanya berisi daftar dokumentasi anggota tim untuk kebutuhan laporan/SDD.
- **Tombol "Kelola Anggota"** di header halaman Detail Aplikasi (`/applications/:id`) mengatur daftar `user_applications` yang memberi hak akses nyata (*Assignment-Driven Scoping*).

Langkah menambahkan anggota aplikasi:
1. Buka halaman Detail Aplikasi (`/applications/:id`).
2. Klik tombol **"Kelola Anggota"**.
3. Pilih pengguna yang akan ditambahkan ke aplikasi dan simpan perubahan.
4. Pengguna yang ditambahkan otomatis dapat melihat proyek induk dan hanya aplikasi yang ditugaskan kepadanya, serta dapat ikut mengajukan versi untuk ditinjau (`Submit for Review`).
