---
title: "Panduan Fitur: Notifikasi Real-Time dan Pusat Pemberitahuan"
allowed_roles: ["ALL"]
target_route: "/"
---

# Panduan Fitur: Notifikasi Real-Time dan Pusat Pemberitahuan

## 1. Ikhtisar Pusat Notifikasi KMS
KMS dilengkapi dengan mesin notifikasi *hybrid real-time* yang memadukan penyimpanan data persisten di database MySQL (`notifications` table) dengan transmisi instan ke browser menggunakan protokol **Server-Sent Events (SSE)** via endpoint `/notifications/stream`.

## 2. Mengakses Pusat Notifikasi
1. Perhatikan ikon lonceng pada bilah navigasi bagian atas (Header) aplikasi KMS.
2. Jika ada notifikasi baru yang belum dibaca, ikon lonceng akan menampilkan badge merah berisi jumlah notifikasi (*unread count*).
3. Klik ikon lonceng untuk membuka panel dropdown notifikasi terkini:
   - Panel menampilkan ringkasan judul, pesan, waktu tiba, dan status keterbacaan setiap notifikasi.
   - Anda juga dapat mengklik tautan **"Lihat Semua Notifikasi"** untuk membuka halaman penuh pusat notifikasi.

## 3. 12 Pemicu Notifikasi Otomatis di Sistem
Sistem secara otomatis mengirimkan notifikasi untuk 12 jenis kejadian penting berikut:
1. **Pemberitahuan Giliran Approval (Review Turn)**: Dikirimkan ke approver yang sedang aktif (Team Leader, Manager, atau VP) ketika sebuah versi diajukan atau telah disetujui oleh tier sebelumnya.
2. **Pemberitahuan Persetujuan Parsial**: Dikirimkan ke PIC saat salah satu tier menyetujui versi aplikasi.
3. **Pemberitahuan Penolakan Versi**: Dikirimkan ke PIC jika salah satu approver menolak versi, lengkap dengan catatan revisi penolakannya.
4. **Pemberitahuan Publikasi Resmi (Auto-Published)**: Dikirimkan ke seluruh anggota tim aplikasi dan proyek saat versi telah disetujui penuh oleh VP dan resmi tayang.
5. **Penugasan PIC Aplikasi**: Dikirimkan ke pengguna ketika ia ditunjuk sebagai PIC Lead Developer dari suatu aplikasi baru.
6. **Penugasan Tim Pengembang**: Dikirimkan ke pengembang ketika ia dimasukkan ke dalam tim aplikasi tertentu.
7. **Perubahan Kepemimpinan Proyek**: Dikirimkan kepada pejabat terkait saat terjadi perubahan penugasan Team Leader, Manager, atau VP pada suatu proyek.
8. **Dokumen Baru Diunggah**: Pemberitahuan kepada tim saat ada berkas dokumen teknis baru yang diunggah ke aplikasi.
9. **Versi Baru Dibuat (Add Version)**: Pemberitahuan saat PIC memulai pembuatan draf versi baru melalui proses deep-cloning.
10. **Perubahan Status Akun Pengguna**: Notifikasi sistem jika status keanggotaan atau akun pengguna diaktifkan atau dinonaktifkan.
11. **Pembaruan Role & Hak Akses**: Notifikasi kepada pengguna jika administrator mengubah peran atau hak akses granular akunnya.
12. **Pengingat Batas Waktu Approval (SLA Reminder)**: Pengingat otomatis bagi approver yang memiliki antrean persetujuan tertunda.

## 4. Fitur Interaksi Notifikasi
Pengguna dapat mengelola daftar notifikasi dengan tindakan berikut:
- **Tandai Sudah Dibaca Per Item**: Klik pada notifikasi atau klik ikon centang pada baris notifikasi (`PATCH /notifications/:id/read`). Indikator unread akan langsung berkurang secara real-time.
- **Tandai Semua Sebagai Sudah Dibaca**: Klik tombol **"Tandai Semua Dibaca"** pada bagian atas panel notifikasi (`PATCH /notifications/read-all`). Seluruh badge unread akan segera di-reset ke angka 0.
- **Hapus Notifikasi (Soft Delete)**: Klik ikon tempat sampah pada notifikasi untuk menyembunyikannya dari daftar aktif (`DELETE /notifications/:id`). Notifikasi tidak dihapus permanen melainkan ditandai `deleted_at`.
- **Pulihkan Notifikasi**: Jika Anda tidak sengaja menghapus notifikasi, Anda dapat mengakses tab sampah dan mengklik tombol pulihkan (`PATCH /notifications/:id/restore`).

## 5. Navigasi Cerdas Terpandu (Deep-Linking)
Setiap item notifikasi di KMS membawa metadata referensi UUID eksplisit:
- `reference_type` (`PROJECT`, `APPLICATION`, atau `VERSION`).
- `reference_id`, `project_id`, `application_id`, dan `version_id`.

Saat Anda mengklik sebuah notifikasi, antarmuka aplikasi secara otomatis mengarahkan rute peramban ke halaman spesifik dan langsung membuka tab yang relevan, misalnya:
- Notifikasi approval akan langsung membuka tab persetujuan: `/approvals?tab=pending`.
- Notifikasi dokumen akan membuka tab dokumen aplikasi: `/applications/:appId?tab=documents`.
- Notifikasi versi akan membuka tab riwayat versi aplikasi: `/applications/:appId?tab=history`.
