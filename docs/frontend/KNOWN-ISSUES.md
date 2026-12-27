# Catatan Teknis & Perilaku Khusus Backend (`KNOWN-ISSUES.md`)

Dokumen ini mencatat temuan teknis, ketidaksinkronan kecil (antara spesifikasi/Swagger dengan kode aktual), serta perilaku khusus backend KMS. Tujuannya agar developer frontend **tidak bingung atau berasumsi salah** saat mengintegrasikan endpoint.

---

## 1. [RESOLVED / FIXED] Permission Edit Nama Role (`PUT /roles/:roleId`) Memakai `ROLE_UPDATE`
- **Lokasi Kode:** `src/constants/permissions.ts:56`, `src/routes/role.routes.ts:37`, `prisma/seed.ts:62`
- **Status:** **SUDAH DIPERBAIKI (v2.0.0-PROD)**
- **Perubahan:** Konstanta granular permission `ROLE_UPDATE` telah ditambahkan secara formal ke katalog master PBAC dan dipasang pada rute `PUT /roles/:roleId`. Setelah penghapusan `PROJECT_ASSIGN_USER` serta 4 permission lama `APPROVAL_ACTION_*` (karena approval 4-tier kini hardcoded berbasis assignment), total permission granular aktif KMS kini berjumlah **39 kode**.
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

## 3. [RESOLVED / FIXED] Upload Multipart Banner Proyek & Ikon Aplikasi Kini Terpadu
- **Lokasi Kode:** `src/routes/project.routes.ts` & `src/routes/application.routes.ts`
- **Status:** **SUDAH DIPERBAIKI**
- **Perubahan:**
  - Kedua endpoint `POST/PUT /projects` (field `image`) dan `POST/PUT /applications` (field `icon`) kini langsung memasang middleware `uploadImage` dan menerima `application/json` maupun `multipart/form-data` dalam 1 request tunggal (pre-generate UUID sebelum Multer menyimpan file pada `POST`).
  - Endpoint legacy `POST /projects/:projectId/upload-image` dan `POST /applications/:appId/upload-icon` telah **dihapus**.
- **Dampak ke Frontend:** Kirim `FormData` langsung ke `POST /projects` / `PUT /projects/:projectId` (field `image`) atau `POST /applications` / `PUT /applications/:appId` (field `icon`).

---

## 4. [Severity: MEDIUM] Batas Ukuran & Format File Upload Berbeda per Kategori
- **Lokasi Kode:** `src/middlewares/upload.middleware.ts`
- **Temuan:**
  - `uploadImage` (banner proyek, icon aplikasi, screen mockup, dan flow diagram): maks **10 MB**, hanya **JPEG, PNG, WEBP** (**tanpa `.svg`**), disimpan di Public `/storage/public/...`.
  - `uploadRoleUseCaseFiles` (`POST .../role-usecases`, field `files` maks 10) & `uploadArchitectureDiagramFiles` (`POST .../architecture-diagrams`, field `files` maks 10): maks **15 MB/file**, format **PNG, JPG, WEBP, PDF**, disimpan di Public `/storage/public/...`.
  - `uploadDocument` (`POST .../documents`, field `file`): maks **100 MB**, format `.pdf, .docx, .doc, .xlsx, .xls, .zip, .png, .jpg, .jpeg`, disimpan di Private `/storage/private/...`.
  - `uploadSoldesTemp` (`POST .../soldes/parse`, field `file`): maks **100 MB**, format `.docx, .pdf`, disimpan sementara di Private `/storage/private/_tmp/soldes/`.
- **Dampak ke Frontend:** Jika frontend mengizinkan upload melebihi batas atau mengirim `.svg` ke `uploadImage`, backend akan mengembalikan `400 FILE_TOO_LARGE` atau `400 INVALID_FILE_FORMAT`.
- **Saran UI:** Validasi ukuran `file.size` dan MIME/ekstensi di sisi klien sesuai kategori upload di atas.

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

## 7. [RESOLVED / FIXED] Perubahan Role, Divisi, atau Password User Langsung Menginvalidasi JWT Lama
- **Lokasi Kode:** `src/services/user.service.ts`, `src/services/auth.service.ts`, `src/utils/permission-cache.ts`, `src/middlewares/auth.middleware.ts`
- **Status:** **SUDAH DIPERBAIKI**
- **Perubahan:** Ketika Admin mengubah `role_id`, `function_id`, atau password user melalui `PUT /users/:userId` (atau menghapus akun / saat user logout / saat user mengganti password), server memanggil `PermissionCache.invalidateUserSession(userId)`. Pada request berikutnya, `authGuard` mengecek `PermissionCache.isTokenStale(decoded.userId, decoded.iat)` secara 0 ms; token lama langsung ditolak dengan **`401 SESSION_INVALIDATED`** dan cookie `kms_token` dihapus.
- **Pengecualian:** Perubahan hak akses permission pada suatu role (`PUT /roles/:roleId/permissions`) dan perubahan status `ACTIVE`/`INACTIVE` tetap langsung berlaku instan (0 ms) melalui `PermissionCache` tanpa perlu relogin (status `INACTIVE` menghasilkan `403 ACCOUNT_DEACTIVATED`). Saat user mengganti password sendiri via `PATCH /auth/change-password`, server otomatis menerbitkan cookie baru agar tab saat ini tetap login sementara sesi lama di perangkat lain langsung dicabut.
- **Saran UI:** Tangani `401 SESSION_INVALIDATED` di API client global dengan menghapus state lokal dan mengarahkan user kembali ke `/login`.
