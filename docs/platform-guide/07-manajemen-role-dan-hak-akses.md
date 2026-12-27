---
title: "Panduan Fitur: Manajemen Pengguna, Role, dan Hak Akses (RBAC)"
allowed_roles: ["SUPER_ADMIN"]
target_route: "/roles"
---

# Panduan Fitur: Manajemen Pengguna, Role, dan Hak Akses (RBAC)

## 1. Arsitektur 2-Tier Dynamic RBAC
KMS mengimplementasikan kontrol akses berbasis peran dinamis dua tingkat (*2-Tier Dynamic RBAC*):
1. **Tier 1 — Master Roles**:
   - Peran bawaan sistem: `ROLE_SUPER_ADMIN`, `ROLE_VP`, `ROLE_MANAGER`, `ROLE_PIC_PROJECT`, dan `ROLE_DEVELOPER`.
   - Administrator dapat menambahkan peran kustom baru (misalnya `ROLE_INTERN` atau `ROLE_AUDITOR`).
2. **Tier 2 — Granular Permissions (39 Permission Aktif)**:
   - Izin aksi eksplisit yang dipetakan ke role (39 permission aktif di Role Management, antara lain `PROJECT_*`, `APPLICATION_*`, `FUNCTION_*`, `APPROVAL_VIEW_LOGS`, `APPROVAL_VERIFY_INTEGRITY`, `ROLE_*`, `USER_*`).
   - Endpoint PBAC dilindungi oleh middleware `requirePermission()`.
   - *Catatan:* Aksi persetujuan 4-tier (`Approve` / `Reject`) **tidak** diatur melalui Role Management, melainkan ditentukan secara hardcoded berdasarkan penugasan eksplisit (`pic_id`, `pic_project_id`, `manager_id`, `vp_id`) dengan prinsip Strict Audit (tanpa bypass Super Admin).

## 2. In-Memory PermissionCache (0 ms Action Guard)
- Pemetaan role dan izin aksi disimpan di memori server (`PermissionCache`) sehingga validasi berlangsung dalam **0 milidetik**.
- Setiap kali administrator membuat atau mengubah role (`POST /roles`, `PUT /roles/:roleId`), cache otomatis diperbarui setelah transaksi database berhasil di-commit.

## 3. Tata Cara Mengelola Role dan Hak Akses
Khusus **Super Admin**:
1. Buka menu **"Role Management"** (`/roles`).
2. **Membuat Role Baru**:
   - Klik **"+ Tambah Role Baru"**.
   - Isi kode peran unik (contoh: `ROLE_TECH_WRITER`) dan nama tampilan.
   - Centang izin granular yang diperlukan dari 39 permission yang tersedia.
   - Klik **"Simpan Role"** (`POST /roles`).
3. **Mengedit Role**:
   - Klik tombol edit pada baris role (`PUT /roles/:roleId`), perbarui nama atau daftar izin, lalu simpan. Cache diperbarui seketika.

## 4. Contextual PIC Engine & Assignment-Driven Scoping
- Pengguna ber-role `ROLE_DEVELOPER` (atau role kustom) yang ditunjuk sebagai **PIC Utama** (`applications.pic_id`) otomatis memperoleh hak penuh PIC atas aplikasi tersebut (mengubah metadata aplikasi, mengelola anggota lewat **Kelola Anggota**, menambah/menghapus versi, mengedit 10 seksi `DRAFT`/`REJECTED`, mengajukan review, serta menjadi Approver Tier 1 `PIC`).
- Pengguna yang ditugaskan di `user_applications` otomatis dapat melihat proyek induk dan hanya aplikasi yang ditugaskan kepadanya, serta dapat mengajukan versi untuk ditinjau (`Submit for Review`).
- `ROLE_MANAGER` terisolasi ketat pada divisi (`function_id`) miliknya sendiri.

## 5. Tata Cara Mengelola Pengguna dan Status Akun
1. Buka menu **"User Management"** (`/users`).
2. **Menambah Pengguna Baru** (`POST /users`):
   - Klik **"+ Tambah Pengguna"**.
   - Lengkapi formulir:
     - **Nama Lengkap**
     - **Email Korporat**
     - **Password Awal**
     - **Divisi (Function)**
     - **Role (Master Role)**
     - **Jabatan** *(opsional, maks. 100 karakter)*
     - **Penugasan Aplikasi** *(opsional, menetapkan `user_applications`)*
   - Pengguna baru otomatis berstatus **`ACTIVE`**.
3. **Mengedit Pengguna, Role, Divisi, atau Status Akun** (`PUT /users/:userId`):
   - Klik tombol edit pada baris pengguna untuk mengubah data akun, mengganti password, mengganti Role, mengganti Divisi, atau mengubah status menjadi **`INACTIVE` (Non-Aktif)**.
   - **Pencabutan Sesi Seketika**:
     - Mengubah status menjadi **`INACTIVE`** langsung memutus akses pengguna (*0 ms revocation*).
     - Mengubah **Role** atau **Divisi (Function)** langsung membatalkan sesi aktif pengguna tersebut (`401 SESSION_INVALIDATED`), sehingga pengguna wajib login kembali untuk memuat cakupan hak akses terbaru.
