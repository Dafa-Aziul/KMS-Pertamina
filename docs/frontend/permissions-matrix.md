# Matriks Hak Akses & Tombol UI (Permissions Matrix)

KMS menerapkan **Dynamic Permission-Based Access Control (PBAC)** dengan **39 kode granular aktif** di Role Management ditambah **Contextual PIC Engine (`app.user_access`)** per aplikasi serta **Strict Assignment Approval** (hardcoded tanpa Role Management). Halaman ini memetakan setiap kode permission terhadap:
1. **Peran Bawaan Sistem (Default Seed Roles)**
2. **Endpoint Backend yang Dilindungi**
3. **Komponen UI / Tombol Aksi yang Terpengaruh** (untuk menyembunyikan/menonaktifkan tombol di frontend via helper `can(code)` dan `app.user_access`)

> [!NOTE]
> - `ROLE_SUPER_ADMIN` memiliki hak akses wildcard penuh (`["*"]`) ke seluruh permission PBAC (tetapi **tidak** bypass persetujuan 4-tier di `POST /approvals/:versionId/action` — Strict Audit).
> - **Contextual PIC & Member (`app.pic_id` & `user_applications`)**: Jabatan PIC bukanlah role statis di tabel `roles`, melainkan penunjukan pada `applications.pic_id`. Pegawai dengan `ROLE_DEVELOPER` (atau role apa pun) yang ditunjuk sebagai `pic_id` pada Aplikasi A otomatis mendapat hak penuh PIC (`APPLICATION_UPDATE`, `APPLICATION_ASSIGN_USER`, `VERSION_CREATE`, `VERSION_DELETE`) khusus di Aplikasi A (`app.user_access`), sedangkan anggota `user_applications` juga berhak menekan **Submit for Review** (`can_submit_version: true`).
> - Role custom (seperti `ROLE_INTERN`) dapat dikonfigurasi secara dinamis melalui menu Roles ([flows/08-role-permission.md](./flows/08-role-permission.md)).

---

## 1. Modul Function / Divisi

| Permission Code | Modul | Tipe | Default Seed Roles | Endpoint Terkait | Elemen UI / Tombol Frontend |
|---|---|---|---|---|---|
| `FUNCTION_VIEW` | `FUNCTION` | `READ` | `SUPER_ADMIN`, `VP`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `GET /functions`, `GET /functions/:id` | Menu sidebar **Divisi / Functions** & dropdown divisi |
| `FUNCTION_CREATE` | `FUNCTION` | `WRITE` | `SUPER_ADMIN` | `POST /functions` | Tombol **"Tambah Divisi"** pada halaman Functions |
| `FUNCTION_UPDATE` | `FUNCTION` | `WRITE` | `SUPER_ADMIN` | `PUT /functions/:id` | Tombol **"Edit Divisi"** pada tabel/detail divisi |
| `FUNCTION_DELETE` | `FUNCTION` | `WRITE` | `SUPER_ADMIN` | `DELETE /functions/:id` | Tombol **"Hapus Divisi"** (hanya aktif jika tidak ada proyek/user) |

---

## 2. Modul Proyek (Project)

| Permission Code | Modul | Tipe | Default Seed Roles | Endpoint Terkait | Elemen UI / Tombol Frontend |
|---|---|---|---|---|---|
| `PROJECT_VIEW` | `PROJECT` | `READ` | `SUPER_ADMIN`, `VP`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `GET /projects`, `GET /projects/:id` | Menu sidebar **Proyek** & kartu proyek |
| `PROJECT_CREATE` | `PROJECT` | `WRITE` | `SUPER_ADMIN`, `MANAGER` | `POST /projects` | Tombol **"Buat Proyek Baru"** |
| `PROJECT_UPDATE` | `PROJECT` | `WRITE` | `SUPER_ADMIN`, `MANAGER` | `PUT /projects/:id`, `POST /projects/:id/upload-image` | Tombol **"Edit Proyek"** & ganti banner sampul |
| `PROJECT_DELETE` | `PROJECT` | `WRITE` | `SUPER_ADMIN` | `DELETE /projects/:id` | Tombol **"Hapus Proyek"** |

---

## 3. Modul Aplikasi (Application)

| Permission Code | Modul | Tipe | Default Seed Roles | Endpoint Terkait | Elemen UI / Tombol Frontend |
|---|---|---|---|---|---|
| `APPLICATION_VIEW` | `APPLICATION` | `READ` | `SUPER_ADMIN`, `VP`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `GET /applications`, `GET /applications/:id`, `GET .../mindmap` | Menu sidebar **Aplikasi**, detail aplikasi, dan tab Mindmap |
| `APPLICATION_CREATE` | `APPLICATION` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER` | `POST /applications` | Tombol **"Buat Aplikasi Baru"** |
| `APPLICATION_UPDATE` | `APPLICATION` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER` *(+ Contextual PIC)* | `PUT /applications/:id`, `POST /applications/:id/upload-icon` | Tombol **"Edit Metadata Aplikasi"** & ganti icon (`app.user_access.can_update_application`) |
| `APPLICATION_DELETE` | `APPLICATION` | `WRITE` | `SUPER_ADMIN` | `DELETE /applications/:id` | Tombol **"Hapus Aplikasi"** (hanya jika belum ada versi `PUBLISHED`) |
| `APPLICATION_ASSIGN_USER` | `APPLICATION` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER` *(+ Contextual PIC)* | `POST /applications/:id/users`, `DELETE /applications/:id/users/:userId` | Tombol **"Tambah / Hapus Anggota Tim / Intern"** (`app.user_access.can_manage_members`) |

---

## 4. Modul Versi Dokumentasi (Version Lifecycle)

| Permission Code | Modul | Tipe | Default Seed Roles | Endpoint Terkait | Elemen UI / Tombol Frontend |
|---|---|---|---|---|---|
| `VERSION_VIEW` | `VERSION` | `READ` | `SUPER_ADMIN`, `VP`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `GET .../versions`, `GET .../versions/:id`, `GET .../sections` | Dropdown versi & tampilan halaman dokumentasi |
| `VERSION_CREATE` | `VERSION` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER` *(+ Contextual PIC)* | `POST .../versions` | Tombol **"Add New Version"** (`app.user_access.can_create_version`) |
| `VERSION_SUBMIT` | `VERSION` | `ACTION` | *(Digantikan oleh Contextual Access)* | `POST .../versions/:id/submit` | Tombol **"Submit for Review"** (`app.user_access.can_submit_version` — otomatis aktif untuk PIC, Member aplikasi, Team Leader, dan Super Admin) |
| `VERSION_DELETE` | `VERSION` | `WRITE` | `SUPER_ADMIN` *(+ Contextual PIC)* | `DELETE .../versions/:id` | Tombol **"Hapus Versi Draft"** (`app.user_access.can_delete_version`) |

---

## 5. Modul Persetujuan & Jejak Audit (Approval Engine)

> [!IMPORTANT]
> **4-Tier Approval Actions Tidak Diatur di Role Management (Hardcoded via Assignment):**
> Empat permission lama (`APPROVAL_ACTION_PIC`, `APPROVAL_ACTION_ASST_MGR`, `APPROVAL_ACTION_MGR`, `APPROVAL_ACTION_VP`) telah dihapus dari Role Management & seed. Menu **Approval Inbox** (`/approvals`) selalu tampil bagi semua user yang login dan antrean serta tombol **Setujui / Tolak** ditentukan **murni oleh penugasan eksplisit** (`app.pic_id`, `project.team_leader_id`, `project.manager_id`, `project.vp_id`) tanpa bypass `ROLE_SUPER_ADMIN`.

| Permission Code | Modul | Tipe | Default Seed Roles | Endpoint Terkait | Elemen UI / Tombol Frontend |
|---|---|---|---|---|---|
| `APPROVAL_VIEW_LOGS` | `APPROVAL` | `READ` | `SUPER_ADMIN`, `VP`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `GET /approvals` | Menu sidebar **Audit & Verifikasi** (`/approvals/audit`) & tab **"Riwayat Log Persetujuan"** |
| `APPROVAL_VERIFY_INTEGRITY` | `APPROVAL` | `READ` | `SUPER_ADMIN`, `VP`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `GET /approvals/:versionId/verify` | Tombol **"Verifikasi Keaslian Kriptografi (Audit)"** |

---

## 6. Modul Seksi Dokumentasi (10 Sections)
*Catatan: Seluruh tombol edit di bawah ini hanya aktif jika versi berstatus **`DRAFT`** atau **`REJECTED`**.*

| Permission Code | Modul | Tipe | Default Seed Roles | Endpoint Terkait | Elemen UI / Tombol Frontend |
|---|---|---|---|---|---|
| `DOC_SECTION_ABOUT_EDIT` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `PUT .../about` | Tombol **"Edit About"** (Tab 1) |
| `DOC_SECTION_INFO_EDIT` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `PUT .../information` | Tombol **"Edit Information"** (Tab 2) |
| `DOC_SECTION_LINKS_EDIT` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `POST`/`PUT`/`DELETE .../links` | Tombol **"Tambah / Edit / Hapus Link"** (Tab 3) |
| `DOC_SECTION_ROLES_EDIT` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `POST`/`PUT`/`DELETE .../roles` | Tombol **"Tambah / Edit / Hapus Role Aplikasi"** (Tab 4) |
| `DOC_SECTION_FEATURES_EDIT` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `POST`/`PUT`/`DELETE .../features` (+ flows & screens) | Tombol **"Tambah / Edit Fitur, Upload Flow Diagram, Upload Screen Mockup"** (Tab 5) |
| `DOC_SECTION_ARCH_EDIT` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `POST`/`PUT`/`DELETE .../architecture` | Tombol **"Tambah / Edit / Hapus Layer Arsitektur"** (Tab 6) |
| `DOC_SECTION_TECH_EDIT` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `POST`/`PUT`/`DELETE .../tech-stacks` | Tombol **"Tambah / Edit / Hapus Tech Stack"** (Tab 7) |
| `DOC_SECTION_HISTORY_EDIT` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `POST`/`PUT`/`DELETE .../history` | Tombol **"Tambah / Edit / Hapus Riwayat Rilis"** (Tab 8) |
| `DOC_SECTION_TEAM_EDIT` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `POST`/`PUT`/`DELETE .../team` | Tombol **"Tambah / Edit / Hapus Tim Pengembang"** (Tab 9) |
| `DOC_SECTION_FILES_UPLOAD` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `POST .../documents` | Tombol **"Unggah Dokumen Teknis (FSD/BRD/SOP)"** (Tab 10) |
| `DOC_SECTION_FILES_DELETE` | `DOCS` | `WRITE` | `SUPER_ADMIN`, `MANAGER`, `TEAM_LEADER`, `DEVELOPER` | `DELETE .../documents/:docId` | Tombol **"Hapus Dokumen Teknis"** (Tab 10) |

---

## 7. Modul Pengguna & Manajemen Role (RBAC)

| Permission Code | Modul | Tipe | Default Seed Roles | Endpoint Terkait | Elemen UI / Tombol Frontend |
|---|---|---|---|---|---|
| `USER_VIEW` | `RBAC` | `READ` | `SUPER_ADMIN` | `GET /users`, `GET /users/:id` | Menu sidebar **Manajemen Pengguna (Users)** & tabel user *(Catatan: `GET /users/options` tidak butuh permission ini)* |
| `USER_CREATE` | `RBAC` | `WRITE` | `SUPER_ADMIN` | `POST /users` | Tombol **"Tambah Pengguna Baru"** |
| `USER_UPDATE` | `RBAC` | `WRITE` | `SUPER_ADMIN` | `PUT /users/:id`, `POST /users/:id/applications` | Tombol **"Edit Profil / Role / Divisi"**, switch **Active / Inactive**, dan sinkronisasi penugasan aplikasi |
| `USER_DELETE` | `RBAC` | `WRITE` | `SUPER_ADMIN` | `DELETE /users/:id` | Tombol **"Hapus Pengguna"** (otomatis beralih ke nonaktif jika ada jejak audit) |
| `ROLE_VIEW` | `RBAC` | `READ` | `SUPER_ADMIN` | `GET /roles`, `GET /roles/:id`, `GET /roles/permissions` | Menu sidebar **Manajemen Role & Hak Akses** & katalog permission |
| `ROLE_CREATE` | `RBAC` | `WRITE` | `SUPER_ADMIN` | `POST /roles` | Tombol **"Buat Role Baru"** |
| `ROLE_UPDATE` | `RBAC` | `WRITE` | `SUPER_ADMIN` | `PUT /roles/:id` | Tombol **"Edit Nama & Deskripsi Role"** |
| `ROLE_UPDATE_PERMISSIONS` | `RBAC` | `WRITE` | `SUPER_ADMIN` | `PUT /roles/:id/permissions` | Tombol **"Simpan Matriks Permission"** pada role |
| `ROLE_DELETE` | `RBAC` | `WRITE` | `SUPER_ADMIN` | `DELETE /roles/:id` | Tombol **"Hapus Role"** (hanya untuk non-sistem & 0 user) |
