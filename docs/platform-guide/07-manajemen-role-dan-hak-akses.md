---
title: "Panduan Fitur: Manajemen Pengguna, Role, dan Hak Akses (RBAC)"
allowed_roles: ["SUPER_ADMIN"]
target_route: "/roles"
---

# Panduan Fitur: Manajemen Pengguna, Role, dan Hak Akses (RBAC)

## 1. Arsitektur 2-Tier Dynamic RBAC
KMS mengimplementasikan sistem kontrol akses berbasis peran dinamis dua tingkat (*2-Tier Dynamic RBAC*):
1. **Tier 1 — Master Roles (Peran Utama)**:
   - Peran bawaan sistem yang terstandarisasi: `ROLE_SUPER_ADMIN`, `ROLE_VP`, `ROLE_MANAGER`, `ROLE_PIC_PROJECT`, dan `ROLE_DEVELOPER`.
   - Administrator juga dapat mendefinisikan peran kustom tambahan (misalnya: `ROLE_INTERN`, `ROLE_AUDITOR`).
2. **Tier 2 — Granular Permissions (Izin Aksi Berbutir Halus / PBAC)**:
   - Izin aksi eksplisit yang dipetakan ke role (39 permission aktif di Role Management, misal: `PROJECT_CREATE`, `PROJECT_UPDATE`, `APPLICATION_DELETE`, `APPROVAL_VIEW_LOGS`, `APPROVAL_VERIFY_INTEGRITY`, `ROLE_*`, `USER_*`).
   - Setiap endpoint PBAC dilindungi oleh middleware `requirePermission()` yang memeriksa izin aksi spesifik.
   - *Catatan:* Aksi persetujuan 4-tier (`Approve/Reject`) di **Approval Inbox** tidak diatur melalui Role Management, melainkan ditentukan secara hardcoded oleh penugasan pejabat struktural (`pic_id`, `pic_project_id`, `manager_id`, `vp_id`) dengan prinsip Strict Audit (tanpa bypass Super Admin).

## 2. In-Memory PermissionCache (0 ms Action Guard)
Untuk mencegah overhead kueri database berulang pada setiap panggilan API:
- Seluruh pemetaan role dan izin aksi dimuat ke dalam cache memori server (`PermissionCache`).
- Pengecekan izin aksi berlangsung dalam waktu **0 milidetik**.
- Saat administrator membuat atau memperbarui role, sistem secara otomatis me-refresh cache (`PermissionCache.refresh()`) segera setelah transaksi database berhasil di-commit.

## 3. Tata Cara Mengelola Role dan Hak Akses
Fitur ini khusus diperuntukkan bagi pengguna dengan peran **Super Admin**:
1. Masuk ke menu **"Role Management"** (`/roles`).
2. **Membuat Role Baru**:
   - Klik tombol **"+ Tambah Role Baru"**.
   - Masukkan kode peran unik (misal: `ROLE_TECH_WRITER`) dan nama tampilan peran.
   - Pada matriks izin akses, centang izin-izin aksi yang ingin Anda berikan untuk peran tersebut (dikelompokkan per modul: Projects, Applications, Versions, Sections, Approvals, Users, Roles).
   - Klik **"Simpan Role"** (`POST /roles`).
3. **Mengedit Role**:
   - Klik tombol edit pada baris role yang ingin dimodifikasi (`PUT /roles/:roleId`).
   - Perbarui nama peran atau sesuaikan centang izin aksi granular yang diinginkan.
   - Klik **"Simpan Perubahan"**. Sistem akan memperbarui database dan menyegarkan cache memori secara instan.

## 4. Mekanisme Contextual PIC Engine & Member Submit
KMS memiliki logika kontekstual untuk memberdayakan pengembang aplikasi:
- Meskipun seorang pengguna hanya memiliki peran dasar `ROLE_DEVELOPER`, jika ia ditugaskan sebagai **PIC (Person in Charge)** pada suatu aplikasi (`applications.pic_id === user.userId`), sistem secara kontekstual memberikan hak penuh PIC (mengubah metadata aplikasi, mengelola anggota tim, menambah/menghapus versi, mengedit 10 seksi versi DRAFT, mengajukan review, serta menyetujui/menolak tahap Tier 1 `PIC`).
- Anggota pengembang yang ditugaskan pada aplikasi (`user_applications`) juga dapat ikut mengedit seksi sesuai izin role-nya serta mengajukan versi untuk ditinjau (`Submit for Review`), sebelum ditinjau lebih lanjut oleh PIC dan pimpinan proyek.

## 5. Tata Cara Mengelola Pengguna dan Status Akun
1. Buka menu **"User Management"** (`/users`).
2. **Menambah Pengguna Baru**:
   - Klik **"+ Tambah Pengguna"** (`POST /users`).
   - Isi NIK, Nama Lengkap, Email Korporat, Username, dan Password awal.
   - Pilih Master Role yang ditetapkan. Pengguna baru secara otomatis berstatus **ACTIVE**.
3. **Mengubah Status Akun (Aktif / Non-Aktif)**:
   - Klik tombol edit pada pengguna yang bersangkutan (`PUT /users/:userId`).
   - Anda dapat mengubah informasi akun, mengganti role, atau mengubah status akun menjadi **INACTIVE (Non-Aktif)** jika karyawan cuti, mutasi, atau mengundurkan diri.
   - Mengubah status ke INACTIVE akan langsung memutus sesi kerja pengguna tersebut di seluruh sistem secara seketika (*0 ms revocation*).
