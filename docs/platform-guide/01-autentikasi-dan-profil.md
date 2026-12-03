---
title: "Panduan Fitur: Autentikasi, Login, dan Profil Pengguna"
allowed_roles: ["ALL"]
target_route: "/login"
---

# Panduan Fitur: Autentikasi, Login, dan Profil Pengguna

## 1. Ikhtisar Autentikasi KMS
Knowledge Management System (KMS) menerapkan sistem keamanan berbasis sesi token JWT yang disimpan secara aman di dalam cookie browser dengan atribut **HttpOnly**, **Secure**, dan **SameSite=Lax**. Arsitektur ini memastikan sesi pengguna terlindungi sepenuhnya dari ancaman pencurian skrip sisi klien (Cross-Site Scripting / XSS).

## 2. Tata Cara Login ke Sistem
Untuk masuk ke dalam platform KMS:
1. Buka browser dan navigasikan ke halaman login aplikasi KMS (biasanya pada alamat `/login`).
2. Masukkan kredensial Anda pada form login:
   - **NIK / Username**: Masukkan Nomor Induk Karyawan atau nama pengguna terdaftar Anda.
   - **Password**: Masukkan kata sandi akun Anda.
3. Klik tombol **"Masuk"** atau **"Login"**.
4. Sistem akan memverifikasi kredensial Anda ke backend:
   - Jika kredensial valid dan akun berstatus **ACTIVE**, server akan menerbitkan HttpOnly cookie dan mengarahkan Anda ke Dashboard Utama (`/dashboard`).
   - Jika akun berstatus **INACTIVE (Non-Aktif)**, login akan ditolak secara instan dengan pesan bahwa akun Anda sedang dinonaktifkan oleh administrator.
   - Jika kombinasi username atau password salah, sistem akan menampilkan pesan kesalahan otentikasi.

## 3. Status Pengguna: Akun Aktif vs Non-Aktif
- **ACTIVE (Aktif)**: Pengguna memiliki hak penuh untuk mengakses KMS sesuai izin peran (role) yang dimilikinya.
- **INACTIVE (Non-Aktif)**: Akses pengguna dibekukan secara menyeluruh. In-Memory `PermissionCache` di backend melakukan validasi 0 ms pada setiap permintaan API. Jika pengguna dinonaktifkan saat sedang login, seluruh permintaan berikutnya langsung ditolak dengan kode status HTTP 403 Forbidden tanpa harus menunggu masa berlaku cookie JWT habis.

## 4. Melihat Profil dan Peran Pengguna
Setelah berhasil masuk, Anda dapat melihat informasi akun Anda:
1. Perhatikan sudut kanan atas bilah navigasi (Header) aplikasi KMS.
2. Anda akan melihat nama lengkap, foto avatar/inisial, serta label peran utama Anda (misalnya: *Super Admin*, *VP*, *Manager*, *PIC Project*, atau *Developer*).
3. Klik pada menu profil atau avatar untuk melihat rincian informasi akun, alamat email korporat, NIK, dan daftar hak akses fungsional yang Anda miliki.

## 5. Tata Cara Keluar (Logout)
Untuk mengakhiri sesi kerja Anda dengan aman:
1. Klik pada menu profil di pojok kanan atas layar.
2. Pilih opsi **"Keluar"** atau **"Logout"**.
3. Sistem akan memanggil endpoint `POST /auth/logout` yang secara otomatis menghapus cookie sesi HttpOnly dari browser Anda.
4. Anda akan langsung dialihkan kembali ke halaman `/login`.
