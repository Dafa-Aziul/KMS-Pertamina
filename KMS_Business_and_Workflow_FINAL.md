# Knowledge Management System (KMS)
# Business Requirement & Workflow Specification — FINAL (`KMS_Business_and_Workflow_FINAL.md`)

**Document Identifier:** Enterprise KMS — Master Business & Workflow Specification  
**Version:** 2.0.0-PROD (FINAL)  
**Status:** Approved & Locked for Implementation  
**Audience:** System Architects, Lead Developers, Junior Developers, QA Engineers, & Autonomous AI Agents  
**Language Specification:** Bilingual (Indonesian for Business/Domain Context; English for Technical Terms & Workflow States)  

---

## Lembar Pengesahan & Kontrol Dokumen

| Properti | Detail Spesifikasi |
|---|---|
| **Nama Sistem** | Enterprise Knowledge Management System (KMS) Backend & System Documentation |
| **Versi Dokumen** | 2.0.0-PROD (FINAL CONSOLIDATED) |
| **Basis Arsitektur** | Function $\rightarrow$ Project $\rightarrow$ Application $\rightarrow$ Application Version (Immutable Snapshot) $\rightarrow$ 10 Documentation Sections |
| **Engine Basis Data** | MySQL 8.0+ / MariaDB (UUIDv4 Primary Keys) |
| **Model Hak Akses** | PBAC (39 Active Permissions) + Contextual PIC (`user_access`) + Resource-Level Scoping (`user_applications`) |
| **Prinsip Integritas** | Strict Immutability (`422 IMMUTABLE_VERSION` on `IN_REVIEW`/`PUBLISHED`), Cryptographic Audit Trail (SHA-256 + HMAC-SHA256) |

---

## 1. Overview Sistem & Konteks Bisnis

### 1.1. Latar Belakang Masalah
Dalam ekosistem enterprise modern, dokumentasi sistem informasi sering kali menghadapi berbagai tantangan krusial:
1. **Dokumentasi Tercecer & Usang (*Outdated*):** Informasi arsitektur, API, konfigurasi server, dan kredensial akses tersebar di berbagai platform (Confluence, Google Docs, Notion, Word lokal) tanpa kontrol versi yang jelas.
2. **Ketiadaan Validasi Bertingkat (*Approval Governance*):** Dokumen teknis diperbarui tanpa otorisasi penanggung jawab teknis (PIC), manajer proyek, atau pimpinan divisi (VP), mengakibatkan informasi yang beredar tidak dapat dipertanggungjawabkan keabsahannya.
3. **Risiko Modifikasi Siluman (*Tampering & Repudiation*):** Tidak adanya jejak audit kriptografis memungkinkan data dokumentasi diubah secara sepihak saat terjadi kegagalan audit atau insiden operasional.
4. **Kesulitan Onboarding & Transfer Pengetahuan:** Pengembang baru atau pihak manajemen kesulitan memahami keterhubungan fungsional, modul, peran pengguna, dan tumpukan teknologi dari suatu aplikasi tanpa membaca ratusan halaman dokumen statis.

### 1.2. Solusi & Visi Enterprise KMS
KMS dirancang sebagai **Single Source of Truth** dokumentasi aplikasi perusahaan dengan arsitektur snapshot berbasis versi:
- **Hierarki Organisasi yang Bersih:** Mengorganisir aset digital berdasarkan Divisi (*Function*), Gugus Aplikasi (*Project*), dan Entitas Sistem (*Application*).
- **Snapshot Immutability:** Dokumentasi yang telah terbit (*PUBLISHED*) dikunci secara permanen (*read-only*). Segala pembaruan harus melalui siklus pembuatan versi baru (*Add Version* melalui deep-cloning otomatis) dan verifikasi ulang.
- **Multi-Tier Approval Workflow:** Validasi berjenjang mulai dari Lead Developer (PIC) hingga Vice President (VP), dengan target tingkat persetujuan dinamis sesuai kritikalitas sistem.
- **Cryptographic Audit Trail:** Setiap persetujuan mengkalkulasi sidik jari digital (SHA-256 *content hash*) dari seluruh isi dokumen dan menandatanganinya dengan HMAC-SHA256 berstempel waktu serta metadata penandatangan (IP Address & User-Agent).
- **Virtual Mindmap Dinamis:** Visualisasi hubungan 4 cabang sistem (Users, Features, Tech Stack, Documents) yang digenerasi secara dinamis (*on-the-fly*) tanpa redundansi penyimpanan data.
- **AI Knowledge Assistant (Hybrid RAG):** Asisten AI korporat yang menjawab pertanyaan seputar 10 seksi dokumentasi dan lampiran berkas PDF/DOCX secara streaming real-time via SSE dengan sitasi interaktif dan isolasi hak akses ketat (*Zero Data Leakage*).

---

## 2. Hierarki Organisasi & Struktur Dokumentasi

```
FUNCTION (Divisi: IT Digital, Finance, HC, Procurement, dll.)
   │
   ▼ (1:N)
PROJECT (Container Inisiatif Bisnis; Dikelola PIC Project, Manager, VP)
   │
   ▼ (1:N)
APPLICATION (Entitas Teknis; Dikelola PIC Lead Developer & Tim)
   │
   ▼ (1:N)
APPLICATION VERSION (Wadah Snapshot: DRAFT -> IN_REVIEW -> PUBLISHED / REJECTED)
   │
   ▼ (1:10 Relasi Eksklusif per application_version_id)
10 DOCUMENTATION SECTIONS:
   ├── 1. About (`application_about`: Overview, Objective, Target User)
   ├── 2. Information (`application_information`: Metadata Dasar + 18 Field PREMCO)
   ├── 3. Links (`application_links`: Label, URL, Link Type)
   ├── 4. Roles (`application_roles` + `application_role_attachments`: Aktor & Lampiran Use Case)
   ├── 5. Features (`application_features`, `role_feature_access`, `feature_flows`, `feature_screens`)
   ├── 6. Architecture (`application_architecture_layers` + `application_architecture_diagrams`)
   ├── 7. Technology Stack (`application_technology_stack`: Category, Technology Name, Value)
   ├── 8. Development History (`application_development_history`: Date, Title, Description)
   ├── 9. Team Developers (`application_team_developers`: Role, Name, Contact)
   └── 10. Documents (`application_documents`: File Fisik BRD/FSD/SDD/UAT + SHA-256)
```

### 2.1. Aturan Kepemilikan Dokumentasi
- **Application** adalah entitas induk statis (memiliki identitas global seperti `application_name`, `application_type`, `development_status`, `project_id`, `pic_id`, dan `approval_tier_target`).
- **10 Dokumen Teknis HANYA terikat pada `application_version_id`**, BUKAN langsung pada `application_id`.
- Setiap kali versi baru dibuat, seluruh 10 seksi dokumen (termasuk `application_role_attachments` dan `application_architecture_diagrams`) diduplikasi secara mendalam (*deep-cloned*), memastikan versi lama yang sudah terbit tidak pernah berubah.

---

## 3. Spesifikasi Modul Bisnis Inti

### 3.1. Modul Function (Divisi / Departemen)
- **Tujuan:** Merepresentasikan unit organisasi tingkat tertinggi dalam perusahaan.
- **Atribut:** `id` (UUID), `name` (Unique, e.g., "IT Digital Development"), `description`.
- **Relasi:** 1 Function membawahi banyak Project (1:N). 1 Function memiliki banyak User (1:N).
- **Aturan Bisnis:** Penghapusan Function dicegah jika masih terdapat Project aktif di dalamnya (*Restricted Foreign Key*).

### 3.2. Modul Project
- **Tujuan:** Mengelompokkan aplikasi-aplikasi yang berada di bawah satu inisiatif bisnis atau produk strategis.
- **Atribut:** `id` (UUID), `function_id`, `project_name`, `pic_project_id`, `manager_id`, `vp_id`, `description`, `image_url`.
- **Penugasan & Scoping Akses (4-Tier Hierarchy):**
  - **VP (`ROLE_VP`):** Memiliki akses lintas divisi (*cross-function*), otomatis membuka seluruh Project dan Application di perusahaan.
  - **Manager (`ROLE_MANAGER`):** Otomatis membuka (*unlock*) seluruh Project dan Application yang berada di bawah Divisi/Function miliknya (`project.function_id == user.function_id`), dengan filter terkombinasi `AND` agar parameter `?function_id=` tidak bisa mem-bypass isolasi divisi.
  - **PIC Project (`ROLE_PIC_PROJECT`):** Ditunjuk langsung pada `projects.pic_project_id`, otomatis membuka Project tersebut dan **seluruh Application** di dalamnya. Secara default berstatus **View-Only** pada level Proyek (`PROJECT_VIEW`), sehingga dapat menelusuri katalog proyek tetapi tombol tambah/edit proyek disembunyikan.
  - **Developer / Pegawai Teknis (`ROLE_DEVELOPER`):** Ditugaskan secara granular ke aplikasi tertentu via tabel pivot `user_applications` atau ditunjuk sebagai `applications.pic_id` (Contextual PIC dengan wewenang penuh di aplikasi tersebut via `user_access`). Secara default memiliki akses View-Only ke katalog proyek (`PROJECT_VIEW`).
- **Delegasi Fleksibel:** Super Admin dapat memberikan izin pembuatan/pengubahan proyek (`PROJECT_CREATE`, `PROJECT_UPDATE`) kepada role apa pun secara dinamis.
- **Relasi:** 1 Project membawahi banyak Application (1:N).

### 3.3. Modul Application
- **Tujuan:** Entitas perangkat lunak atau sistem teknologi spesifik yang dibangun dan dipelihara.
- **Atribut:**
  - `id` (UUID)
  - `project_id` (FK ke `projects`)
  - `application_name` (Nama resmi aplikasi)
  - `application_type` (`WEB_APPLICATION`, `MOBILE_APPLICATION`, `BACKEND_SERVICE`, `INTEGRATION_SYSTEM`)
  - `pic_id` (FK ke `users` — Single Responsible Lead Developer)
  - `approval_tier_target` (`PIC`, `PIC_PROJECT`, `MANAGER`, `VP` — batas jenjang persetujuan sebelum otomatis terbit)
  - `description` (Deskripsi ringkas sistem)
  - `development_status` (`DEVELOPMENT`, `PRODUCTION`, `MAINTENANCE`, `DEPRECATED`)
  - `image_url` (Ikon/gambar aplikasi di `storage/public/applications/{app_id}/icon/`)
- **Otomatisasi Pembuatan Aplikasi & Versi Perdana (Auto-Init v1.0.0):**
  - Pembuatan aplikasi baru (`POST /applications`) dieksekusi dalam satu transaksi atomic database (`prisma.$transaction`).
  - Mendukung pengunggahan berkas logo/ikon aplikasi langsung pada saat pembuatan (`multipart/form-data` dengan field `icon`), sehingga gambar langsung tersimpan ke `storage/public/applications/{appId}/icon/` secara instan.
  - Sistem secara otomatis mendaftarkan `pic_id` ke tabel pivot `user_applications` (sehingga PIC langsung memiliki hak akses tanpa perlu di-assign ulang).
  - Sistem secara otomatis menginisialisasi **Versi Perdana `1.0.0` berstatus `DRAFT`** (`is_active = false`, `created_by = pic_id`), sehingga tim pengembang langsung dapat mengisi 10 seksi dokumentasi teknis tanpa langkah manual terpisah.
- **Alur Penugasan Kolaborator Tim (Dual-Directional & Strict Isolation):**
  - **Titik Masuk Utama (Aplikasi):** PIC Project dan PIC dapat menambahkan/melepas anggota tim developer secara mandiri melalui `POST /applications/:appId/users` dan `DELETE /applications/:appId/users/:userId`.
  - **Titik Masuk Onboarding (Pengguna):** Super Admin dapat langsung menugaskan aplikasi saat pendaftaran akun di menu User Management.
  - **Fleksibilitas Lintas Divisi:** Pengguna aktif dari divisi mana pun (misal: developer IT) dapat ditugaskan sebagai kolaborator pada aplikasi divisi lain (misal: Finance atau HC).
  - **Visibilitas Parent Project & Isolasi Aplikasi Saudara:** Kolaborator yang ditugaskan melalui `user_applications` (atau sebagai `applications.pic_id`) **tetap dapat melihat proyek induknya (*parent project*)** di katalog proyek, tetapi di dalamnya **HANYA** dapat mengakses aplikasi yang ditugaskan kepada mereka — aplikasi saudara (*sibling apps*) dalam proyek yang sama tetap terisolasi.
  - **Submitter & Tier 1 PIC:** `applications.pic_id` bertindak sebagai Lead Developer utama sekaligus Tier 1 Approver. Pengajuan versi ke tahap review (`POST .../submit`) diizinkan bagi `ROLE_SUPER_ADMIN`, `applications.pic_id`, `projects.pic_project_id`, serta anggota tim aplikasi (`isMember`).

### 3.4. Modul Application Version
- **Tujuan:** Wadah snapshot siklus hidup dokumentasi sistem.
- **Atribut:**
  - `id` (UUID)
  - `application_id` (FK)
  - `version_number` (String, format semver: `1.0.0`, `1.1.0`, `2.0.0`)
  - `status` (`DRAFT`, `IN_REVIEW`, `PUBLISHED`, `REJECTED`)
  - `is_active` (Boolean — hanya 1 versi per aplikasi yang bernilai `true` sebagai versi terbit aktif)
  - `change_note` (Catatan riwayat perubahan versi)
  - `created_by` (User pencipta)
- **Aturan Unik:** Kombinasi (`application_id`, `version_number`) harus unik.
- **Aturan Single Pipeline (Pencegahan Konflik Dokumen):**
  - Sebuah aplikasi hanya diperbolehkan memiliki **maksimal 1 siklus versi berjalan yang belum terbit (`DRAFT`, `IN_REVIEW`, atau `REJECTED`)** pada satu waktu, dijaga secara atomik dengan penguncian baris MySQL **`SELECT ... FOR UPDATE`** pada tabel `applications` dan `application_versions`.
  - Pembuatan versi baru (`addVersion`) akan ditolak (`400 ACTIVE_DRAFT_EXISTS`) jika masih terdapat versi berstatus `DRAFT`, `IN_REVIEW`, atau `REJECTED` yang belum terbit atau belum dihapus.
- **Input Manual SemVer pada `addVersion`:**
  - Saat memperbarui dokumentasi aplikasi yang telah terbit (`POST /applications/:appId/versions`), PIC/PIC Project memasukkan nomor versi SemVer secara eksplisit (misal: `1.1.0` atau `2.0.0`) disertai `change_note` deskriptif.
- **Integritas Penunjuk Aktif:** Hanya versi berstatus `PUBLISHED` yang diizinkan memiliki `is_active = true`.
- **Aturan Immutability Permanen:** Versi dengan status `PUBLISHED` atau `IN_REVIEW` **DIKUNCI (READ-ONLY)** dan setiap upaya mutasi akan ditolak dengan HTTP **`422 IMMUTABLE_VERSION`**. Segala pembaruan dokumen pasca-terbit harus melalui mekanisme kloning `addVersion` ke versi `DRAFT` baru.

### 3.5. Modul 10 Seksi Dokumentasi Teknis
Seluruh 10 seksi berikut terikat langsung ke `application_version_id`:

#### 1. Application About (`application_about`)
- Snapshot deskripsi mendalam sistem pada versi tertentu.
- Kolom: `id`, `application_version_id`, `overview`, `objective`, `target_user`.

#### 2. Application Information (`application_information`)
- Spesifikasi operasional dasar serta **18 field metadata PREMCO** (Codification, Demographics, Access, & Security Checklist).
- Kolom dasar: `id`, `application_version_id`, `status`, `first_developed`, `last_updated`, `total_users`, `developer`.
- 18 field PREMCO:
  - *Document Identity & Codification*: `solution_design_no`, `rfc_number`, `work_order_number`, `document_classification`, `dev_system_type`, `business_relationship_no`, `business_it_solution_no`, `value_chain`, `application_landscape`.
  - *Demographics*: `business_requestor`, `business_user`, `value_rp`, `coverage_area`.
  - *How to Access & Security Checklist*: `access_internal`, `access_internal_remark`, `access_published_internet`, `access_published_internet_remark`, `security_penetration_test`, `security_secure_coding`, `security_reverse_proxy`.

#### 3. Application Links (`application_links`)
- Katalog tautan pendukung pengembangan dan akses.
- Kolom: `id`, `application_version_id`, `link_type`, `label`, `url`.

#### 4. Application Roles (`application_roles` & `application_role_attachments`)
- Peran aktor fungsional sistem beserta deskripsi kewenangannya dan lampiran use case.
- Kolom `application_roles`: `id`, `application_version_id`, `role_name`, `access_level`, `description`.
- Tabel pendukung `application_role_attachments`: `id`, `application_version_id`, `title`, `file_name`, `file_url`, `mime_type`, `file_size`, `file_hash`. Digunakan sebagai cabang **Users** dalam Virtual Mindmap.

#### 5. Application Features & Modul Fungsional (`application_features`)
- Katalog fitur datar aplikasi (tanpa relasi hierarki `parent_id`).
- Kolom: `id`, `application_version_id`, `feature_name`, `description`, `build_date`, `last_updated`.
- Didukung tabel anak:
  - `role_feature_access` (Matriks akses: `role_id`, `feature_id` — unik per pasangan).
  - `feature_flows` (`flow_name`, `flow_type`, `source_url`, `preview_url`, `description`).
  - `feature_screens` (`screen_name`, `description`, `image_url`).
- Digunakan sebagai cabang **Features** dalam Virtual Mindmap.

#### 6. Architecture (`application_architecture_layers` & `application_architecture_diagrams`)
- Deskripsi lapisan arsitektur perangkat lunak serta galeri diagram arsitektur/ERD.
- Kolom `application_architecture_layers`: `id`, `application_version_id`, `layer_order`, `layer_name`, `layer_type`, `description`.
- Tabel pendukung `application_architecture_diagrams`: `id`, `application_version_id`, `diagram_type` (default `SYSTEM_ARCHITECTURE`), `title`, `file_name`, `file_url`, `mime_type`, `file_size`, `file_hash`.

#### 7. Technology Stack (`application_technology_stack`)
- Rincian tumpukan teknologi yang digunakan.
- Kolom: `id`, `application_version_id`, `category`, `technology_name`, `value`.
- Digunakan sebagai cabang **Technology** dalam Virtual Mindmap.

#### 8. Development History (`application_development_history`)
- Kronologi perubahan teknis, riwayat migrasi, atau rilis fitur.
- Kolom: `id`, `application_version_id`, `history_date`, `title`, `description`.

#### 9. Team Developers (`application_team_developers`)
- Personel tim rekayasa perangkat lunak yang tercatat pada versi ini.
- Kolom: `id`, `application_version_id`, `role`, `name`, `contact`.

#### 10. Documents (`application_documents`)
- Manajemen file fisik dokumen resmi (BRD, FSD, SDD/SolDes, UAT, SOP, Diagram).
- Kolom: `id`, `application_version_id`, `document_name`, `category`, `version_number`, `summary`, `total_pages`, `file_name`, `file_path`, `file_hash` (SHA-256 wajib), `file_extension`, `file_size`, `last_updated`.
- Digunakan sebagai cabang **Documents** dalam Virtual Mindmap.

### 3.6. Modul Manajemen User & Role (Dynamic PBAC & Governance)
- **Tujuan:** Mengelola akun pengguna organisasi, katalog peran (*roles*), dan delegasi izin modular (*granular permissions*) secara dinamis tanpa perlu perubahan kode program.
- **Prinsip Default Lockdown:**
  - Secara default, seluruh modul administratif pengguna (`/users`) dan peran (`/roles`) **DIKUNCI TOTAL** untuk peran di luar Super Admin / Administrator (misal: VP, Manager, PIC Project, dan PIC).
  - Pada sisi **Frontend**, menu navigasi "User Management" dan "Role Management" serta halaman dan rute terkait disembunyikan sepenuhnya.
  - Pada sisi **Backend**, setiap permintaan API langsung ditolak dengan `403 FORBIDDEN` oleh Guard 2 (`requirePermission('USER_VIEW')` / `requirePermission('ROLE_VIEW')`).
- **Delegasi Fleksibel oleh Super Admin:**
  - Super Admin memiliki wewenang penuh untuk memberikan (*grant*) atau mencabut (*revoke*) izin apa pun (seperti `USER_VIEW`, `USER_CREATE`, `USER_UPDATE`, `ROLE_VIEW`, `PROJECT_CREATE`) kepada peran mana pun secara runtime melalui API `PUT /api/v1/roles/:roleId/permissions`.
  - Contoh: Super Admin dapat memberikan izin `USER_VIEW` dan `USER_CREATE` kepada peran HR Specialist atau Department Manager agar mereka dapat mengelola personel tanpa memberikan akses root sistem.
- **Efek Instan (0 ms Latency):**
  - Modifikasi izin pada suatu role memicu `PermissionCache.refresh()` yang seketika memperbarui izin di memori server tanpa perlu restart aplikasi.
- **Kontrak Integrasi Frontend:**
  - Frontend memanggil `GET /api/v1/auth/me` saat inisialisasi aplikasi untuk mendapatkan profil dan daftar izin aktif (`permissions: string[]`).
  - Frontend tidak pernah mengecek hardcode role (`user.role === 'admin'`), melainkan mengecek ketersediaan izin (`permissions.includes('USER_VIEW')`) untuk menampilkan menu, mengaktifkan rute, dan merender tombol aksi.
- **Cakupan Guard:**
  - Modul User dan Role tidak menggunakan Guard 3 (`requireResourceAccess`) karena beroperasi pada tingkat global organisasi, melainkan dijaga murni oleh Guard 1 (`authGuard`) dan Guard 2 (`requirePermission`).

---

## 4. Alur Kerja Bisnis (End-to-End Workflows)

### 4.1. Workflow 1: Pengorganisasian Hierarki Enterprise
Mengatur inisiasi struktur organisasi sebelum aplikasi didokumentasikan.

```mermaid
flowchart TD
    SA[Super Admin] -->|1. Create Function| FN[functions Table: Divisi IT Digital]
    SA -->|2. Create Project| PR[projects Table: Core Banking Modernization]
    PR -->|3. Set Structural Leaders| UP[projects: pic_project_id / manager_id / vp_id]
    MGR[Project Manager / Super Admin] -->|4. Create Application| APP[applications Table: KMS Backend]
    APP -->|5. Set Approval Target| TGT[approval_tier_target: MANAGER]
    APP -->|6. Assign Technical PIC| UA[user_applications: Lead Developer PIC]
    UA -->|7. Generate Initial Version| V1[application_versions: v1.0.0 DRAFT]
```

1. **Super Admin** mendefinisikan Function (`IT Digital`) dan Project (`KMS System`).
2. **Super Admin / Dept Head** menetapkan pejabat struktural pada Project (`pic_project_id`, `manager_id`, `vp_id`).
3. **Manager / Super Admin** mendaftarkan Application baru di bawah Project dan menentukan `approval_tier_target` (misal: `MANAGER`).
4. **Manager** menugaskan PIC Lead Developer ke Application melalui `user_applications`.
5. Sistem secara otomatis membuat entri versi perdana `v1.0.0` berstatus `DRAFT`.

---

### 4.2. Workflow 2: Siklus Hidup Versi (Versioning Lifecycle: Normal Edit vs Add Version)

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Create Application / Add Version (Deep-Clone)
    
    state DRAFT {
        [*] --> Editable : Boleh Ubah 10 Seksi Dokumen
        Editable --> Editable : Normal Edit (Update Draft)
    }

    DRAFT --> IN_REVIEW : PIC Submit Review
    
    state IN_REVIEW {
        [*] --> LockedForReview : Dokumen Terkunci dari Edit
        LockedForReview --> PIC_Review : Tier 1 (PIC)
        PIC_Review --> PIC_PROJECT_Review : Tier 2 (PIC Project)
        PIC_PROJECT_Review --> MANAGER_Review : Tier 3 (Manager)
        MANAGER_Review --> VP_Review : Tier 4 (VP)
    }

    IN_REVIEW --> REJECTED : Ditolak di Salah Satu Tier (Dengan Catatan)
    REJECTED --> DRAFT : PIC Perbaiki Dokumen & Re-submit

    IN_REVIEW --> PUBLISHED : Disetujui Tier Target (Auto-Publish Transisi)
    
    state PUBLISHED {
        [*] --> ReadOnlyPermanen : STRICT IMMUTABILITY
        ReadOnlyPermanen --> [*] : Tidak Boleh Diedit Selamanya
    }

    PUBLISHED --> DRAFT : Add Version (Kloning Seluruh 10 Seksi ke Versi Baru)
```

#### Aturan Immutability & Penguncian Data:
- **Versi `DRAFT` / `REJECTED`**: Terbuka untuk perubahan (*Full Read-Write*) bagi PIC dan kontributor yang ditugaskan. Versi `REJECTED` memungkinkan perbaikan langsung berdasarkan catatan penolakan (`comments`) lalu diajukan ulang (*resubmit*).
- **Versi `IN_REVIEW`**: Terkunci (*Read-Only*) — upaya edit mengembalikan HTTP `422 IMMUTABLE_VERSION`.
- **Versi `PUBLISHED`**: **PERMANEN READ-ONLY**. Sistem menolak segala bentuk mutasi pada 10 tabel seksi turunannya dengan HTTP **`422 IMMUTABLE_VERSION`**.

#### Prosedur Pembaruan Aplikasi Melalui `Add Version`:
Jika aplikasi yang sudah memiliki versi `PUBLISHED` (misal: `v1.0.0`) perlu diperbarui:
1. PIC memanggil endpoint `POST /api/v1/applications/:appId/versions`.
2. Request menyertakan `version_number` (misal: `1.1.0` atau `2.0.0`) dan `change_note`.
3. Backend menjalankan transaksi database atomik (`prisma.$transaction`) dengan penguncian baris `SELECT id FROM applications WHERE id = :appId FOR UPDATE`:
   - Memastikan tidak ada versi `DRAFT`, `IN_REVIEW`, atau `REJECTED` yang masih aktif (`400 ACTIVE_DRAFT_EXISTS`).
   - Membuat baris baru di `application_versions` dengan status `DRAFT` dan `is_active = false`.
   - Mengambil seluruh rekaman dari 10 seksi dokumentasi (termasuk `application_role_attachments` dan `application_architecture_diagrams`) milik versi sumber aktif.
   - Melakukan kloning mendalam (*deep-cloning*) menggunakan UUID yang di-pre-generate dan batch `createMany` (`VersionHelper.deepCloneVersionSections`), serta menyalin berkas fisik ke direktori versi baru (`copyVersionFiles`).
4. PIC kini dapat mengedit draf versi baru tersebut tanpa mengganggu dokumentasi versi `PUBLISHED` yang sedang aktif digunakan organisasi.

---

### 4.3. Workflow 3: Multi-Tier Approval Workflow Engine
Persetujuan bertingkat menjamin tata kelola dokumentasi formal perusahaan.

```mermaid
sequenceDiagram
    autonumber
    actor PIC as Tier 1: PIC Lead Dev
    actor TL as Tier 2: PIC Project
    actor MGR as Tier 3: Manager
    actor VP as Tier 4: Vice President
    participant SVR as KMS Backend Engine
    participant DB as MySQL Database

    Note over PIC,SVR: Versi Berada dalam Status DRAFT (10 Seksi & Pejabat Rantai Approval Lengkap)
    PIC->>SVR: Submit for Review (POST /versions/:id/submit) — PIC/Member/PIC Project/Admin
    SVR->>DB: Validasi 10 Seksi + Kelengkapan Pejabat -> Update status = 'IN_REVIEW' (Tidak Auto-Approve PIC)
    
    alt Approval Target = PIC
        PIC->>SVR: Approve (POST /approvals/:id/action)
        SVR->>DB: Hitung Hash & Sign HMAC -> Catat Log
        SVR->>DB: Auto-Publish -> is_active=true, status='PUBLISHED'
    else Approval Target >= PIC_PROJECT
        PIC->>SVR: Approve Tier 1 (PIC)
        SVR->>DB: Catat approval_logs (Tier: PIC, Action: APPROVED)
        
        TL->>SVR: Approve Tier 2 (PIC_PROJECT)
        SVR->>DB: Catat approval_logs (Tier: PIC_PROJECT, Action: APPROVED)
        
        alt Approval Target == PIC_PROJECT
            SVR->>DB: Auto-Publish Transisi
        else Approval Target >= MANAGER
            MGR->>SVR: Approve Tier 3 (MANAGER)
            SVR->>DB: Catat approval_logs (Tier: MANAGER, Action: APPROVED)
            
            alt Approval Target == MANAGER
                SVR->>DB: Auto-Publish Transisi
            else Approval Target == VP
                VP->>SVR: Approve Tier 4 (VP)
                SVR->>DB: Catat approval_logs (Tier: VP, Action: APPROVED)
                SVR->>DB: Auto-Publish Transisi
            end
        end
    end
    
    opt Alur Penolakan (Rejection)
        Note over TL,SVR: Jika salah satu Approver Menolak
        TL->>SVR: Reject (POST /approvals/:id/action, action: REJECTED, notes: 'Revisi Arsitektur')
        SVR->>DB: Catat approval_logs (Action: REJECTED)
        SVR->>DB: Update application_versions status = 'REJECTED'
        SVR-->>PIC: Notifikasi Ditolak & Tampilkan Catatan Revisi
    end
```

#### Aturan Urutan & Validasi Persetujuan (Strict Assignment & Strict Audit):
1. **Urutan Wajib:** $\text{PIC (Tier 1)} \longrightarrow \text{PIC\_PROJECT (Tier 2)} \longrightarrow \text{MANAGER (Tier 3)} \longrightarrow \text{VP (Tier 4)}$ (berhenti dan auto-publish pada `applications.approval_tier_target`).
2. **Strict Assignment (Tanpa Bypass Super Admin & Tanpa Role Management):** Wewenang approve/reject di-hardcode berdasarkan penugasan eksplisit (`app.pic_id`, `project.pic_project_id`, `project.manager_id`, `project.vp_id`). Tidak ada permission `APPROVAL_ACTION_*` di Role Management, tidak ada fallback role divisi, dan `ROLE_SUPER_ADMIN` hanya memantau *read-only* di tab `mode=all_in_review` Approval Inbox kecuali terpasang langsung pada kolom tier terkait.
3. **Pemeriksaan Prasyarat:** Pejabat di Tier $N$ hanya dapat melakukan tindakan jika Tier $N-1$ telah berstatus `APPROVED`. Sebelum submit (`POST .../submit` oleh `SUPER_ADMIN`, `PIC`, `PIC_PROJECT`, atau `isMember`) berhasil, sistem memvalidasi kelengkapan 10 seksi dan pejabat hingga `approval_tier_target` (`422 INCOMPLETE_APPROVAL_CHAIN`). Submit hanya mengubah status `DRAFT`/`REJECTED -> IN_REVIEW` tanpa auto-approve Tier 1 `PIC`.
4. **Penyelesaian Otomatis (*Auto-Publish Transition*):**
   - Saat tier yang menyetujui cocok dengan nilai `applications.approval_tier_target`, sistem otomatis memicu prosedur publikasi dalam satu transaksi database:
     1. Menonaktifkan versi yang sebelumnya aktif: `UPDATE application_versions SET is_active = false WHERE application_id = :appId AND is_active = true`.
     2. Mengaktifkan versi ini: `UPDATE application_versions SET status = 'PUBLISHED', is_active = true WHERE id = :versionId`.
   - Setelah commit, backend mengantrekan versi terbit tersebut ke `AiIngestionQueue` dan memancarkan notifikasi real-time via SSE.

---

### 4.4. Workflow 4: Alur Kriptografi Integritas Data & On-Demand Audit Trail
Menjamin prinsip *Non-Repudiation* (penyangkalan data) dan mendeteksi perubahan ilegal di tingkat basis data.

```mermaid
flowchart TD
    A[Approver Menyetujui Versi] --> B[Ekstrak Seluruh Data Versi & 10 Seksi]
    B --> C[Urutkan Kunci JSON Secara Deterministik: Canonical JSON]
    C --> D[Hitung SHA-256 Checksum: content_hash]
    D --> E[Sign content_hash dengan APP_CRYPTO_SECRET: signature_hash HMAC-SHA256]
    E --> F[Generate Unique approval_code: APR-YYYYMMDD-HEX8]
    F --> G[Tangkap IP Address & User-Agent Klien]
    G --> H[Simpan ke version_approval_logs dalam Transaksi DB]

    subgraph On-Demand Verification
        V1[Auditor / User Klik 'Verifikasi Keaslian'] --> V2[Backend Ambil Data Terkini dari DB]
        V2 --> V3[Generate Ulang Canonical JSON & SHA-256 Hash Baru]
        V3 --> V4{Hash Baru == stored content_hash?}
        V4 -- MATCH --> V5[Status: INTEGRITY_VALID - Data Murni & Sah]
        V4 -- MISMATCH --> V6[Status: TAMPER_DETECTED - Terdeteksi Manipulasi Basis Data!]
    end
```

#### Komponen Kriptografi dalam `version_approval_logs`:
1. `approval_code`: String unik berformat terstruktur (`APR-YYYYMMDD-XXXXXXXX`, e.g., `APR-20261015-8F334B3C`).
2. `content_hash`: Hash SHA-256 64-karakter heksadesimal yang dihitung dari *Canonical JSON* (seluruh 10 seksi dokumen, termasuk lampiran use case & diagram arsitektur, diurutkan secara deterministik).
3. `signature_hash`: Tanda tangan HMAC-SHA256 yang dibentuk dari `content_hash` menggunakan rahasia server `APP_CRYPTO_SECRET`.
4. `ip_address` & `user_agent`: Metadata lingkungan jaringan penandatangan untuk audit forensik.

#### Paradigma Verifikasi *On-Demand*:
- Sistem **TIDAK** menghitung ulang hash kriptografis pada setiap request baca (*GET*) biasa demi menjaga kecepatan respon dan skalabilitas server.
- Verifikasi integritas dilakukan secara **On-Demand** saat pengguna atau auditor menekan tombol `[ 🛡️ Cek Keaslian Data / Verify Integrity ]` pada UI.

---

### 4.5. Workflow 5: Virtual Mindmap (Derived Dynamic View)
KMS menyajikan visualisasi grafis relasi sistem tanpa menciptakan tabel fisik `application_mindmaps`.

```mermaid
graph TD
    APP[Application Version Node] --> B1[Users Branch: application_roles]
    APP --> B2[Features Branch: application_features]
    APP --> B3[Technology Branch: application_technology_stack]
    APP --> B4[Documents Branch: application_documents]

    B1 --> R1[Role: Administrator]
    B1 --> R2[Role: Field Officer]

    B2 --> F1[Feature: Single Sign-On]
    B2 --> F2[Feature: Payment Gateway]

    B3 --> T1[Category: Language / TypeScript]
    B3 --> T2[Category: Database / MySQL 8.0]
    B3 --> T3[Category: Framework / Express.js]

    B4 --> D1[Doc: System Architecture Diagram.pdf]
    B4 --> D2[Doc: Business Requirement Doc.docx]
```

- Endpoint `GET /api/v1/applications/:appId/mindmap` dan `GET /api/v1/applications/:appId/versions/:versionId/mindmap` memicu query paralel ke 4 tabel:
  1. `application_roles` $\rightarrow$ Cabang Aktor Sistem (*Users*).
  2. `application_features` (beserta `role_accesses`, `flows`, & `screens`) $\rightarrow$ Cabang Fitur.
  3. `application_technology_stack` (dikelompokkan berdasarkan `category`) $\rightarrow$ Cabang Teknologi.
  4. `application_documents` (berisi `document_name`, `category`, `file_size`, dan `file_hash`) $\rightarrow$ Cabang Berkas Resmi.
- Respon disatukan ke dalam struktur pohon JSON standar siap render oleh komponen diagram frontend (D3.js / React Flow / GoJS).

---

### 4.6. Workflow 6: Search & Discovery (Global Omnibox & Multi-Criteria Filtering)
Untuk memudahkan penemuan aset digital perusahaan yang terus bertambah, KMS menyediakan dua mode pencarian:

```mermaid
flowchart LR
    User[Pengguna / Auditor / Developer] --> Mode{Pilih Mode Pencarian}
    Mode -->|Header Omnibox| GSearch[Global Search: GET /search?q=...]
    Mode -->|Halaman Katalog| CSearch[Per-Module Search & Filters]

    GSearch --> PSearch[Pencarian Paralel 4 Entitas Database]
    PSearch --> R1[Kategori Aplikasi]
    PSearch --> R2[Kategori Proyek]
    PSearch --> R3[Kategori Fitur Sistem]
    PSearch --> R4[Kategori Berkas Dokumen]

    CSearch --> MFilter[Filter Multi-Kriteria: Divisi + Status + Tipe]
    MFilter --> MPag[Pagination: page=1&limit=10&sortBy=created_at]
    MPag --> MResult[Tabel Data + Metadata Halaman]
```

1. **Global Omnibox Search (`GET /api/v1/search?q=keyword&limit=5`):**
   - Menjalankan pencarian teks bebas ter-scope RBAC/PBAC secara paralel melintasi hingga **7 entitas**: Aplikasi (`applications`), Proyek (`projects`), Fitur (`application_features`), Dokumen Resmi (`application_documents`), Divisi (`functions`), Peran (`roles` jika `ROLE_VIEW`), dan Pengguna (`users` jika `USER_VIEW`).
   - Menyajikan hasil terkelompok (*grouped categories*) dengan batas aman `limit` (default 5, maks 20 per kategori) beserta metadata untuk *deep-link* navigasi frontend.
2. **Katalog Terfilter & Terpaginasi (*Per-Module Catalog*):**
   - Mendukung pencarian spesifik di tabel data dengan pagination terstandar (`page`, `limit` batas aman maks 100).
   - Mendukung kombinasi pencarian kata kunci dengan multi-filter (contoh: cari aplikasi bernama "KMS" yang bertipe `WEB_APPLICATION` dan berstatus `PRODUCTION`).

---

### 4.7. Workflow 7: AI Knowledge Assistant (Hybrid RAG, Strict RBAC, & Interactive Citations)
Untuk mempercepat temu-balik informasi lintas sistem tanpa harus membuka dan membaca puluhan halaman dokumen satu per satu, KMS mengintegrasikan asisten kecerdasan buatan (*AI Knowledge Assistant*):

```mermaid
flowchart TD
    User[Pengguna / Developer] --> Ask[Ketik Pertanyaan di Floating Chatbot]
    Ask --> AuthCheck[Backend: Validasi HttpOnly Cookie & Rate Limiter 15 req/m]
    AuthCheck --> RBACFilter[ResourceScopeHelper: Saring ID Aplikasi yang Berhak Diakses]
    
    RBACFilter --> CacheCheck{Apakah Ada di LRU Cache < 15 mnt?}
    CacheCheck -->|Ya (Cache Hit)| StreamCached[Kirim Jawaban Langsung: < 5 ms]
    CacheCheck -->|Tidak| VectorQuery[Pencarian Kemiripan di LanceDB: WHERE app_id IN ...]
    
    VectorQuery --> ScoreCheck{Top Similarity Score >= 0.40 cloud / 0.05 local?}
    ScoreCheck -->|Tidak| Refuse[Tolak Sopan: Pengetahuan Tidak Ditemukan / OOT]
    ScoreCheck -->|Ya| Deduplicate[Deduplikasi Sumber & Beri Indeks [1], [2]]
    
    Deduplicate --> LLM[Kirim ke AI Provider (gemini/openrouter/local) + 3-Layer Guardrails]
    LLM --> SSE[Stream Jawaban Kata per Kata via Server-Sent Events]
    SSE --> Citations[Tampilkan Kartu Sitasi: Klik untuk Buka Tab Halaman Asli]
```

1. **Hybrid Knowledge Retrieval (`SECTION` + `DOCUMENT` + `PLATFORM_GUIDE`):**
   - Menghubungkan data terstruktur dari database (Seksi 1–9), berkas lampiran (Seksi 10: `.pdf`, `.docx`, `.txt`, `.md`), dan panduan resmi platform (`PLATFORM_GUIDE` yang difilter sesuai role pengguna).
   - Mendukung 3 mode `AI_PROVIDER` (`gemini` dengan default chat model `gemini-2.5-flash` & embedding `gemini-embedding-001`, `openrouter`, atau `local`).
   - Ambang kemiripan (*similarity threshold*) adaptif: **`>= 0.40`** saat memakai embedding cloud, **`>= 0.05`** saat fallback lokal.
2. **Prinsip Immutability & Event-Driven Sync:**
   - Hanya versi yang berstatus `PUBLISHED` (`is_active = true`) yang di-index ke Vector Store.
   - Setiap kali versi baru selesai disetujui hingga tier target (`auto_published`), sistem secara otomatis menjalankan *background worker* (`AiIngestionQueue`) untuk memperbarui pengetahuan aplikasi terkait. Reindex global (`POST /api/v1/ai/reindex`) khusus `ROLE_SUPER_ADMIN`.
3. **Isolasi Hak Akses Tanpa Kebocoran (*Zero Data Leakage*):**
   - Pertanyaan disaring ketat dengan filter vektor RBAC dan LRU cache keyed oleh `SHA256(normalizedQuery + roleCode + allowedAppIds)` sehingga peran/cakupan berbeda tidak pernah berbagi cache.
4. **Sitasi Interaktif (*Deep-Linked Citations*):**
   - Setiap pernyataan didukung sitasi bernomor `[1]`, `[2]`. Mengklik kartu rujukan langsung mengarahkan pengguna ke tab aplikasi atau dokumen terkait di frontend tanpa menutup jendela percakapan.

---

### 4.8. Workflow 8: Auto-Doc, SolDes Import, & Export `.docx` (Python Sidecar `auto_doc/`)
KMS terintegrasi dengan sidecar Python FastAPI (`auto_doc/`, dikontrol via `AUTO_DOC_SERVICE_URL`) untuk mempercepat penyusunan dan sinkronisasi dokumen resmi PREMCO (SDD/SolDes & UAT):
1. **Auto-Generate SDD & UAT dari Source Code (`POST .../documents/auto-generate`):** Menjalankan analisis repositori secara asinkron (polling status via `GET .../documents/auto-generate/:jobId`) dan menghasilkan draf dokumen `.docx` SDD/UAT beserta lampiran diagram arsitektur/ERD.
2. **Flow 1 — Import SolDes ke 10 Seksi (`POST .../soldes/parse` -> `GET .../soldes/parse/:jobId` -> `POST .../soldes/apply`):** Mengunggah dokumen SolDes (`.docx`/`.pdf`), mem-parsing isinya secara asinkron ke pratinjau terstruktur, lalu pengguna memilih seksi mana yang akan diterapkan secara selektif (*Smart-Merge* / *Overwrite*) ke versi `DRAFT`/`REJECTED`.
3. **Flow 2 — Export 10 Seksi KMS ke `.docx` (`POST .../documents/generate-from-sections` -> status -> `/download`):** Merender dokumentasi 10 seksi KMS (termasuk metadata PREMCO Section 2) menjadi berkas `.docx` SDD atau UAT siap unduh (bisa melampirkan ke `DRAFT` atau ekspor *read-only* dari `PUBLISHED`).

### 4.9. Workflow 9: Perbandingan Versi (`Version Compare`)
- Endpoint `GET /api/v1/applications/:appId/versions/compare?base=:baseVersionId&target=:targetVersionId` membandingkan seluruh 10 seksi dokumentasi antara dua versi berbeda pada aplikasi yang sama.
- Ditenagai oleh `VersionDiffHelper.computeDiff`, memudahkan reviewer dan auditor meninjau penambahan, penghapusan, dan perubahan field sebelum menyetujui rilis versi baru.

### 4.10. Workflow 10: Hybrid Real-Time Notifications (MySQL + SSE)
- Mempersistenkan **12 tipe notifikasi** (`APPROVAL_REQUIRED`, `VERSION_RESUBMITTED`, `VERSION_APPROVED`, `VERSION_REJECTED`, `VERSION_PUBLISHED`, `VERSION_DRAFT_CREATED`, `DOCUMENT_UPLOADED_BY_MEMBER`, `PROJECT_ASSIGNED`, `APPLICATION_ASSIGNED`, `RESOURCE_UNASSIGNED`, `APPLICATION_STATUS_CHANGED`, `SECURITY_TAMPER_ALERT`) ke tabel MySQL `notifications` sekaligus mendorong event real-time via Server-Sent Events (`GET /api/v1/notifications/stream` melalui `SseManager`).
- Mendukung penandaan baca tunggal (`PATCH /notifications/:notificationId/read`), baca semua (`PATCH /notifications/read-all`), *soft delete* (`DELETE /notifications/:notificationId`), dan pemulihan (`PATCH /notifications/:notificationId/restore`). Payload menyertakan UUID referensi (`reference_type`, `reference_id`, `project_id`, `application_id`, `version_id`) untuk *deep-link* frontend.

### 4.11. Workflow 11: Interactive Product Tour (DB-Backed)
- Progres panduan interaktif Driver.js per pengguna disimpan langsung di basis data pada kolom `users.completed_tours` (`Json?`) agar konsisten lintas perangkat dan sesi.
- Frontend memperbarui progres melalui `PATCH /api/v1/auth/tour-progress` dan memuat status awal dari `GET /api/v1/auth/me`.

---

## 5. Matriks Matang: Status, Hak Akses, & Penguncian Data

| Status Versi | Hak PIC / Kontributor | Hak Approver (PIC Project, Mgr, VP) | Hak Viewer Publik | Modifikasi Konten (10 Seksi) | Aksi Sistem yang Diizinkan |
|---|---|---|---|---|---|
| `DRAFT` | Read & Write | Read Only | Dilarang Akses | **DIIZINKAN (Normal Edit)** | Submit for Review, Delete Draft |
| `IN_REVIEW` | Read Only | Read & Action (Approve / Reject) | Dilarang Akses | **DILOCK (Terkunci)** | Approve, Reject |
| `PUBLISHED` | Read Only | Read Only | **Read Only (Published View)** | **DILARANG PERMANEN** | Add Version (Clone to New Draft) |
| `REJECTED` | Read & Update (Perbaikan) | Read Only | Dilarang Akses | **DIIZINKAN (Setelah Re-open)** | Resubmit for Review, Delete Draft |

---

## 6. Kriteria Penerimaan Bisnis (Acceptance Criteria)

1. **AC-01 (Strict Lock):** Upaya mutasi (`POST / PUT / PATCH / DELETE`) pada dokumentasi teknis milik versi berstatus `IN_REVIEW` atau `PUBLISHED` harus mengembalikan HTTP **`422 IMMUTABLE_VERSION`**.
2. **AC-02 (Atomic Add Version):** Pemanggilan `POST /api/v1/applications/:appId/versions` berhasil menyalin 10 seksi dokumen secara utuh (termasuk lampiran use case & diagram arsitektur) ke draf versi baru dalam transaksi database atomik tunggal dengan row lock `FOR UPDATE`; kegagalan pada salah satu seksi membatalkan seluruh operasi (*rollback*).
3. **AC-03 (Enforced Approval Order):** Approver Tier 3 (Manager) tidak dapat memberikan persetujuan sebelum Tier 1 (PIC) dan Tier 2 (PIC Project) berstatus `APPROVED`, dan submit tidak otomatis menyetujui Tier 1.
4. **AC-04 (Auto-Publish Switch):** Persetujuan pada tier yang menyamai `approval_tier_target` langsung mengubah versi terkait menjadi `PUBLISHED` dan `is_active = true`, serta menonaktifkan versi aktif sebelumnya.
5. **AC-05 (Cryptographic Proof):** Setiap persetujuan tersimpan dengan `approval_code` (`APR-YYYYMMDD-XXXXXXXX`), `content_hash` SHA-256 valid, dan `signature_hash` HMAC-SHA256 yang dapat diverifikasi ulang on-demand (`INTEGRITY_VALID` / `TAMPER_DETECTED`).
6. **AC-06 (No Mindmap Table):** Basis data tidak memiliki tabel fisik `application_mindmaps`; mindmap dihasilkan secara murni dari agregasi dinamis 4 cabang data.
7. **AC-07 (Standardized Pagination & Search):** Seluruh endpoint listing data wajib mendukung query pagination (`page`, `limit` batas aman maks 100, `sortBy`, `sortOrder`), menyertakan amplop `meta` (`total_items`, `total_pages`, `has_next`, `has_prev`), dan endpoint `GET /api/v1/search` merespons hasil lintas hingga 7 entitas secara ter-scope RBAC.
8. **AC-08 (AI Knowledge Assistant & Zero Data Leakage):** Pemanggilan `POST /api/v1/ai/chat` wajib membatasi pencarian vektor LanceDB hanya pada aplikasi yang diizinkan untuk pengguna penanya (`WHERE app_id IN (...)`) plus `PLATFORM_GUIDE` sesuai role, memakai ambang kemiripan `>= 0.40` (cloud) / `>= 0.05` (local), serta mengalirkan jawaban via SSE (`text/event-stream`) dengan sitasi `[1]`, `[2]`.

