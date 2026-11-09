# Catatan Teknis & Perilaku Khusus Backend (`KNOWN-ISSUES.md`)

Dokumen ini mencatat temuan teknis, ketidaksinkronan kecil (antara spesifikasi/Swagger dengan kode aktual), serta perilaku khusus backend KMS. Tujuannya agar developer frontend **tidak bingung atau berasumsi salah** saat mengintegrasikan endpoint.

---

## 1. [RESOLVED / FIXED] Permission Edit Nama Role (`PUT /roles/:roleId`) Memakai `ROLE_UPDATE`
- **Lokasi Kode:** `src/constants/permissions.ts:56`, `src/routes/role.routes.ts:37`, `prisma/seed.ts:62`
- **Status:** **SUDAH DIPERBAIKI (v2.0.0-PROD)**
- **Perubahan:** Konstanta granular permission `ROLE_UPDATE` telah ditambahkan secara formal ke katalog master PBAC dan dipasang pada rute `PUT /roles/:roleId`. Setelah penghapusan `PROJECT_ASSIGN_USER` (karena anggota tim ditugaskan murni per aplikasi), total permission granular KMS kini berjumlah **43 kode**.
- **Dampak ke Frontend:** User wajib memiliki permission `ROLE_UPDATE` (atau `ROLE_SUPER_ADMIN`) untuk mengedit nama dan deskripsi peran.
- **Saran UI:** Tampilkan tombol edit role jika `can('ROLE_UPDATE')`.

---

## 2. [RESOLVED / FIXED] Kategori Status Dashboard Mengandung Key `'RETIRED'`
- **Lokasi Kode:** `src/services/dashboard.service.ts:140`
- **Status:** **SUDAH DIPERBAIKI (v2.0.0-PROD)**
- **Perubahan:** Default keys pada `ApprovalMapper.mapGroupByCount` telah diselaraskan 100% dengan enum resmi sistem `DEVELOPMENT_STATUS`: `['DEVELOPMENT', 'PRODUCTION', 'MAINTENANCE', 'DEPRECATED']`.
- **Dampak ke Frontend:** Response `data.distributions.applications_by_development_status` kini selalu menyertakan 4 key resmi tersebut dengan nilai default `0` jika belum ada aplikasi pada status terkait. Key `'RETIRED'` telah dihapus.
- **Saran UI:** Render grafik donut menggunakan key resmi: `DEVELOPMENT`, `PRODUCTION`, `MAINTENANCE`, `DEPRECATED`.

---

## 3. [DESAIN VALID] Perbedaan Alur Upload Banner Proyek vs Ikon Aplikasi
- **Lokasi Kode:** `src/routes/application.routes.ts:36` vs `src/routes/project.routes.ts:28, 64`
- **Temuan:**
  - `POST /applications` **sudah memasang middleware Multer** (`uploadImage('app-icon').single('icon')`) langsung di endpoint create utama. Artinya create aplikasi dan upload ikon bisa dalam 1 request `multipart/form-data`.
  - `POST /projects` **hanya menerima JSON murni**. Untuk mengunggah gambar banner proyek, frontend **wajib** melakukan 2 langkah: panggil `POST /projects` terlebih dahulu untuk mendapatkan `projectId`, lalu panggil `POST /projects/:projectId/upload-image` dengan `multipart/form-data` (field `image`).
- **Dampak ke Frontend:** Jangan mencoba mengirim `FormData` langsung ke `POST /projects`.

---

## 4. [Severity: MEDIUM] Batas Ukuran File Upload Berbeda Antara Gambar dan Dokumen
- **Lokasi Kode:** `src/middlewares/upload.middleware.ts:70, 84`
- **Temuan:**
  - Seluruh upload gambar (`uploadImage` untuk banner proyek, icon aplikasi, screen mockup, dan flow diagram) memiliki batas **10 MB** (`fileSize: 10 * 1024 * 1024`).
  - Upload dokumen teknis Section 10 (`uploadDocument`) memiliki batas **25 MB** (`fileSize: 25 * 1024 * 1024`).
- **Dampak ke Frontend:** Jika frontend mengizinkan upload gambar > 10 MB, backend akan mengembalikan `400 FILE_TOO_LARGE`.
- **Saran UI:** Validasi ukuran `file.size` di sisi klien sesuai peruntukannya (10 MB untuk image, 25 MB untuk dokumen Section 10).

---

## 5. [Severity: LOW] Batch Replace Section 4 Roles (`PUT .../roles`) Wajib Menyertakan `id`
- **Lokasi Kode:** `src/services/documentation.service.ts:168-208`
- **Temuan:** Pada Section 4 (Application Roles), jika frontend menggunakan metode batch replace `PUT .../roles`, backend memisahkan item yang memiliki `id` (di-upsert) dan item tanpa `id` (dibuat baru). Item yang ada di DB tetapi tidak disertakan di array `items` akan di-`deleteMany`. Jika role yang terhapus tersebut sudah terhubung ke fitur di Section 5 (`role_feature_access`), relasi pivot tersebut bisa ikut terhapus.
- **Saran UI:** Saat memanggil `PUT .../roles`, selalu sertakan field `id` untuk role yang sebelumnya sudah tersimpan.

---

## 6. [Severity: INFO] Versi `REJECTED` Bisa Langsung Diedit dan Diajukan Ulang Tanpa Buat Versi Baru
- **Lokasi Kode:** `src/helpers/version.helper.ts:23` & `src/services/version.service.ts:206`
- **Temuan:** Fungsi `VersionHelper.verifyEditableVersion` secara eksplisit memeriksa:
  ```ts
  if (version.status !== VERSION_STATUS.DRAFT && version.status !== VERSION_STATUS.REJECTED) {
    throw AppError.unprocessable('IMMUTABLE_VERSION', ...);
  }
  ```
  Dan `VersionService.submitForReview` mengizinkan submit jika status `DRAFT` atau `REJECTED`.
- **Dampak ke Frontend:** Jika suatu versi ditolak (`REJECTED`), frontend **tidak perlu** memaksa user membuat versi baru (`addVersion`). User bisa langsung mengedit seksi yang keliru pada versi tersebut, lalu menekan tombol **"Resubmit for Review"** (`POST .../submit`). Notifikasi ke approver otomatis diset bertipe `VERSION_RESUBMITTED`.

---

## 7. [Severity: INFO] Perubahan Role/Divisi User Memerlukan Relogin untuk Memperbarui Payload Cookie JWT
- **Lokasi Kode:** `src/services/user.service.ts:280` & `src/middlewares/auth.middleware.ts:33`
- **Temuan:** Token JWT di dalam cookie `kms_token` membawa klaim `{ userId, email, name, roleId, roleCode, functionId }`. Jika Admin mengubah `role_id` atau `function_id` user via `PUT /users/:userId`, data di database ter-update seketika, namun isi token JWT di browser user tersebut masih membawa nilai lama sampai cookie tersebut expired (24 jam) atau user relogin.
- **Pengecualian:** Status `ACTIVE` / `INACTIVE` dan perubahan hak akses permission pada suatu role (`PUT /roles/:roleId/permissions`) langsung berlaku instan (0 ms) tanpa perlu relogin karena divalidasi langsung melalui memori RAM `PermissionCache`.
- **Saran UI:** Jika user mengedit profil/role akunnya sendiri atau admin mengedit role akun yang sedang login, sarankan untuk logout dan login kembali agar klaim JWT tersinkronisasi sempurna.
