---
title: "Panduan Fitur: Autentikasi, Login, dan Profil Pengguna"
allowed_roles: ["ALL"]
target_route: "/login"
---

# Panduan Fitur: Autentikasi, Login, dan Profil Pengguna

## 1. Ikhtisar Autentikasi KMS
Knowledge Management System (KMS) menerapkan autentikasi berbasis token JWT yang disimpan aman di cookie browser dengan atribut **HttpOnly**, **Secure**, dan **SameSite=Lax**. Mekanisme ini melindungi sesi pengguna dari pencurian skrip sisi klien (XSS).

## 2. Tata Cara Login ke Sistem
1. Buka halaman login KMS (`/login`).
2. Masukkan kredensial akun korporat Anda:
   - **Email**: Masukkan alamat email korporat yang terdaftar (contoh: `nama@kms.local`).
   - **Kata Sandi**: Masukkan kata sandi akun Anda.
3. Klik tombol **"Masuk"**.
4. Sistem memverifikasi kredensial Anda:
   - Jika valid dan berstatus **ACTIVE**, server menerbitkan cookie HttpOnly dan mengarahkan Anda ke `/dashboard`.
   - Jika akun berstatus **INACTIVE (Non-Aktif)**, login ditolak dengan pesan akun dinonaktifkan oleh administrator.
   - Jika email atau kata sandi tidak sesuai, pesan kesalahan autentikasi ditampilkan di form.

## 3. Status Pengguna & Invalidasi Sesi Otomatis
- **ACTIVE (Aktif)**: Pengguna dapat mengakses KMS sesuai peran dan penugasannya.
- **INACTIVE (Non-Aktif)**: Akses dibekukan seketika (*0 ms revocation*) melalui In-Memory `PermissionCache`. Permintaan berikutnya dari sesi aktif akan langsung ditolak (HTTP 403) tanpa menunggu cookie JWT kedaluwarsa.
- **Perubahan Role atau Divisi (`401 SESSION_INVALIDATED`)**: Jika administrator mengubah **Role** atau **Divisi (Function)** akun Anda saat Anda sedang login, sesi lama otomatis tidak valid dan API mengembalikan `401 SESSION_INVALIDATED`. Anda akan diminta masuk kembali agar hak akses dan cakupan divisi terbaru langsung diterapkan.

## 4. Melihat Profil, Mengganti Password, dan Mereset Panduan
Klik menu profil (nama dan inisial Anda) di sudut kanan atas header untuk melihat:
- Nama lengkap, alamat email korporat, peran aktif, dan divisi.
- **Ganti Password** (`PATCH /auth/change-password`):
  1. Klik **"Ganti Password"** pada dropdown profil.
  2. Masukkan kata sandi lama, kata sandi baru, dan konfirmasi kata sandi baru.
  3. Simpan perubahan. Jika kata sandi lama sesuai, password langsung diperbarui tanpa mengganggu tata kelola akun lain.
- **Reset Semua Panduan** (`PATCH /auth/tour-progress`):
  1. Klik **"Reset Semua Panduan"** pada dropdown profil.
  2. Status seluruh panduan interaktif (Product Tour) yang pernah selesai akan diatur ulang, dan panduan halaman yang sedang dibuka akan langsung dimulai kembali.

## 5. Tata Cara Keluar (Logout)
1. Klik menu profil di pojok kanan atas header.
2. Pilih **"Keluar dari Akun"**.
3. Sistem memanggil `POST /auth/logout` untuk menghapus cookie sesi HttpOnly dan mengarahkan Anda kembali ke halaman `/login`.
