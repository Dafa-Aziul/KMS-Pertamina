---
title: "Panduan Fitur: Manajemen Proyek dan Aplikasi"
allowed_roles: ["SUPER_ADMIN", "VP", "MANAGER", "TEAM_LEADER", "DEVELOPER"]
target_route: "/projects"
---

# Panduan Fitur: Manajemen Proyek dan Aplikasi

## 1. Hierarki Organisasi KMS
KMS menstrukturkan repositori dokumentasi ke dalam tingkatan hierarkis sebagai berikut:
1. **Function (Divisi)**: Entitas tertinggi organisasi (contoh: IT Digital, Finance, Human Capital).
2. **Project**: Wadah kumpulan aplikasi yang saling berhubungan di bawah satu fungsi bisnis. Proyek dipimpin oleh struktur kepemimpinan: Team Leader, Manager, dan Vice President (VP).
3. **Application**: Entitas sistem teknis spesifik yang memiliki PIC Lead Developer dan anggota tim pengembang.
4. **Application Version**: Wadah snapshot versi dokumentasi (Draft -> Review -> Published).

## 2. Tata Cara Membuat Proyek Baru
Kewenangan Akses: Fitur pembuatan proyek baru diperuntukkan bagi pengguna dengan peran **Super Administrator** dan **Department Manager** (memiliki izin `PROJECT_CREATE`). Peran Team Leader, Developer, dan VP dapat melihat dan mengelola aplikasi di dalam proyek yang ditugaskan kepada mereka.

Untuk membuat proyek baru di KMS:
1. Navigasikan ke menu **"Projects"** (`/projects`) pada sidebar navigasi.
2. Klik tombol **"+ Buat Proyek Baru"** di sudut kanan atas tabel atau daftar proyek.
3. Lengkapi formulir pembuatan proyek:
   - **Nama Proyek**: Nama resmi inisiatif proyek.
   - **Deskripsi**: Penjelasan ringkas mengenai sasaran dan cakupan proyek.
   - **Function (Divisi)**: Pilih divisi pemilik proyek dari daftar pilihan.
   - **Team Leader**: Pilih penanggung jawab teknis proyek.
   - **Manager**: Pilih manajer fungsional peninjau proyek.
   - **Vice President (VP)**: Pilih pimpinan divisi untuk persetujuan akhir.
   - **Banner Proyek (Gambar)**: Unggah file gambar sampul proyek (format JPG/PNG/WebP, maksimal 5MB).
4. Klik tombol **"Simpan Proyek"**. Sistem akan membuat proyek dan menyimpan file gambar banner secara terintegrasi pada endpoint `POST /projects`.

## 3. Tata Cara Mengedit Proyek
1. Buka halaman detail proyek yang ingin Anda ubah.
2. Klik tombol **"Edit Proyek"** atau ikon pensil di header halaman proyek.
3. Anda dapat memperbarui informasi nama, deskripsi, mengganti struktur pemimpin proyek (Team Leader, Manager, VP), atau mengunggah gambar banner baru.
4. Klik **"Simpan Perubahan"** (`PUT /projects/:projectId`).

## 4. Tata Cara Menambahkan Aplikasi Baru
Kewenangan Akses: Penambahan aplikasi baru dapat dilakukan oleh **Department Manager**, **Team Leader**, dan **Super Administrator** (memiliki izin `APPLICATION_CREATE`).

Setiap aplikasi bernaung di bawah satu proyek tertentu:
1. Masuk ke halaman detail proyek yang bersangkutan, atau buka menu **"Applications"** (`/applications`).
2. Klik tombol **"+ Tambah Aplikasi Baru"**.
3. Lengkapi formulir aplikasi:
   - **Proyek Induk**: Pilih proyek yang menaungi aplikasi ini.
   - **Nama Aplikasi**: Nama unik dari aplikasi teknis (misal: "KMS Core API", "Mobile Portal Pertamina").
   - **Ringkasan (Summary)**: Deskripsi singkat fungsi aplikasi.
   - **PIC (Person in Charge)**: Pilih Lead Developer yang bertanggung jawab penuh atas aplikasi ini.
   - **Ikon Aplikasi**: Unggah berkas gambar ikon/logo aplikasi (format PNG/JPG/WebP).
4. Klik **"Buat Aplikasi"** (`POST /applications`).
5. **Mekanisme Otomatis Backend**:
   - Sistem secara atomik membuat aplikasi baru.
   - Sistem secara otomatis menginisialisasi **Versi 1.0.0** berstatus **DRAFT** lengkap dengan template 10 seksi dokumentasi awal.
   - Sistem mendaftarkan PIC yang dipilih ke dalam tabel penugasan aplikasi (`user_applications`), memberikan hak kelola penuh (*Contextual PIC*) bagi pengguna tersebut.

## 5. Menugaskan Tim Pengembang ke Aplikasi
Untuk menambahkan kontributor pengembang ke aplikasi:
1. Buka halaman detail aplikasi dan navigasikan ke tab **"Tim Aplikasi"** atau **"Team"**.
2. Klik tombol **"+ Tambah Anggota Tim"**.
3. Pilih pengguna yang ingin ditugaskan dan tentukan peran pengembangannya.
4. Pengembang yang ditugaskan secara otomatis dapat melihat proyek induk dan aplikasi tersebut pada daftar proyek mereka (*Assignment-Driven Scoping*).
