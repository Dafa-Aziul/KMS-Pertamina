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
| **Model Hak Akses** | PBAC (Permission-Based Access Control) + Contextual PIC (`user_access`) + Resource-Level Scoping (`user_applications`) |
| **Prinsip Integritas** | Strict Immutability of Published Versions, Cryptographic Audit Trail (SHA-256 + HMAC-SHA256) |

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
PROJECT (Container Inisiatif Bisnis; Dikelola Asst. Manager, Manager, VP)
   │
   ▼ (1:N)
APPLICATION (Entitas Teknis; Dikelola PIC Lead Developer & Tim)
   │
   ▼ (1:N)
APPLICATION VERSION (Wadah Snapshot: DRAFT -> IN_REVIEW -> PUBLISHED / REJECTED)
   │
   ▼ (1:10 Relasi Eksklusif per version_id)
10 DOCUMENTATION SECTIONS:
   ├── 1. About (Deskripsi, Tujuan, Ruang Lingkup)
   ├── 2. Information (Tipe Aplikasi, Repositori, Host, Server, DB, Port, dll.)
   ├── 3. Links (Figma, Postman, CI/CD, Swagger, Production URL)
   ├── 4. Roles (Aktor Sistem & Hak Akses Fungsional)
   ├── 5. Features (Katalog Fitur, Alur Proses/Flow, & Mockup Layar)
   ├── 6. Architecture Layers (Lapisan Arsitektur: Presentation, Logic, Data, dll.)
   ├── 7. Technology Stack (Framework, Bahasa, DB, Library, Cloud Provider)
   ├── 8. Development History (Changelog, Patch Notes, Migrasi)
   ├── 9. Team Developers (Personel Pengembang & Peran Teknis)
   └── 10. Documents (File Fisik: BRD, FSD, PBI, Diagram dengan Checksum SHA-256)
```

### 2.1. Aturan Kepemilikan Dokumentasi
- **Application** adalah entitas induk statis (memiliki identitas global seperti `name`, `app_code`, `project_id`, dan `approval_tier_target`).
- **10 Dokumen Teknis HANYA terikat pada `version_id`**, BUKAN langsung pada `application_id`.
- Setiap kali versi baru dibuat, seluruh 10 seksi dokumen diduplikasi secara mendalam (*deep-cloned*), memastikan versi lama yang sudah terbit tidak pernah berubah.

---

## 3. Spesifikasi Modul Bisnis Inti

### 3.1. Modul Function (Divisi / Departemen)
- **Tujuan:** Merepresentasikan unit organisasi tingkat tertinggi dalam perusahaan.
- **Atribut:** `id` (UUID), `name` (e.g., "IT Digital Development"), `code` (e.g., "IT-DEV", Unique), `description`.
- **Relasi:** 1 Function membawahi banyak Project (1:N). 1 Function memiliki banyak User (1:N).
- **Aturan Bisnis:** Penghapusan Function dicegah jika masih terdapat Project aktif di dalamnya (*Restricted Foreign Key*).

### 3.2. Modul Project
- **Tujuan:** Mengelompokkan aplikasi-aplikasi yang berada di bawah satu inisiatif bisnis atau produk strategis.
- **Atribut:** `id` (UUID), `function_id`, `name`, `code` (Unique), `description`, `status` (`ACTIVE`, `ON_HOLD`, `ARCHIVED`).
- **Penugasan & Scoping Akses (4-Tier Hierarchy):**
  - **VP (`ROLE_VP`):** Memiliki akses lintas divisi (*cross-function*), otomatis membuka seluruh Project dan Application di perusahaan.
  - **Manager (`ROLE_MANAGER`):** Otomatis membuka (*unlock*) seluruh Project dan Application yang berada di bawah Divisi/Function miliknya (`project.function_id == user.function_id`).
  - **PIC Project (`ROLE_PIC_PROJECT` / `ROLE_ASST_MANAGER`):** Ditunjuk langsung pada `projects.pic_project_id`, otomatis membuka Project tersebut dan **seluruh Application** di dalamnya. Secara default berstatus **View-Only** pada level Proyek (`PROJECT_VIEW`), sehingga dapat menelusuri katalog proyek tetapi tombol tambah/edit proyek disembunyikan.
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
  - **Isolasi Ketat (Strict App-Only):** Kolaborator yang ditugaskan HANYA dapat mengakses aplikasi tersebut. Mereka tidak memiliki akses ke aplikasi lain maupun proyek induk di divisi tersebut, menjamin kerahasiaan antar-aplikasi.
  - **Peran PIC Tunggal (Single Responsible PIC):** `applications.pic_id` bertindak sebagai Lead Developer utama yang memiliki wewenang tunggal untuk mengajukan versi dokumen ke tahapan review (*Tier 1 Submitter*).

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
  - Sebuah aplikasi hanya diperbolehkan memiliki **maksimal 1 siklus versi berjalan yang belum terbit (`DRAFT` atau `IN_REVIEW`)** pada satu waktu.
  - Pembuatan versi baru (`addVersion`) akan ditolak oleh sistem jika masih terdapat versi berstatus `DRAFT` atau `IN_REVIEW` yang belum terbit atau belum dibatalkan.
- **Input Manual SemVer pada `addVersion`:**
  - Saat memperbarui dokumentasi aplikasi yang telah terbit (`POST /applications/:appId/versions`), PIC/PIC Project memasukkan nomor versi SemVer secara eksplisit (misal: `1.1.0` atau `2.0.0`) disertai `change_note` deskriptif.
- **Integritas Penunjuk Aktif:** Hanya versi berstatus `PUBLISHED` yang diizinkan memiliki `is_active = true`.
- **Aturan Immutability Permanen:** Versi dengan status `PUBLISHED` **DILOCK PERMANEN (READ-ONLY)**. Segala pembaruan dokumen harus melalui mekanisme kloning `addVersion` ke versi `DRAFT` baru.

### 3.5. Modul 10 Seksi Dokumentasi Teknis
Seluruh 10 seksi berikut terikat langsung ke `version_id`:

#### 1. Application About (`application_about`)
- Snapshot deskripsi mendalam sistem pada versi tertentu.
- Kolom: `id`, `version_id`, `summary`, `business_value`, `scope_included`, `scope_excluded`.

#### 2. Application Information (`application_information`)
- Spesifikasi operasional dan infrastruktur hosting sistem.
- Kolom: `id`, `version_id`, `repo_url`, `host_type` (On-Premise, AWS, GCP, Azure), `server_ip`, `database_type`, `database_host`, `database_name`, `app_port`, `environment` (`DEV`, `STAGING`, `PROD`).

#### 3. Application Links (`application_links`)
- Katalog tautan pendukung pengembangan dan akses.
- Kolom: `id`, `version_id`, `title`, `url`, `link_type` (`FIGMA`, `SWAGGER`, `POSTMAN`, `CI_CD`, `PRODUCTION`, `DOCUMENTATION`).

#### 4. Application Roles (`application_roles`)
- Peran aktor fungsional sistem beserta deskripsi kewenangannya.
- Kolom: `id`, `version_id`, `role_name`, `description`. Digunakan sebagai cabang **Users** dalam Virtual Mindmap.

#### 5. Application Features & Modul Fungsional (`application_features`)
- Struktur hierarki fitur aplikasi (Fitur Induk $\rightarrow$ Sub-fitur).
- Kolom: `id`, `version_id`, `parent_id` (Self-referential 1:N), `feature_name`, `description`, `complexity` (`LOW`, `MEDIUM`, `HIGH`).
- Didukung tabel anak:
  - `role_feature_access` (Matriks akses: Role mana yang dapat mengakses Feature ini).
  - `feature_flows` (Tahapan langkah/flow proses bisnis fitur).
  - `feature_screens` (Mockup antarmuka / screen mockups dan URL prototipe).
- Digunakan sebagai cabang **Features** dalam Virtual Mindmap.

#### 6. Architecture Layers (`application_architecture_layers`)
- Deskripsi lapisan arsitektur perangkat lunak.
- Kolom: `id`, `version_id`, `layer_order`, `layer_name` (e.g., Presentation, API Gateway, Application Service, Data Persistence), `description`, `technology_used`.

#### 7. Technology Stack (`application_technology_stack`)
- Rincian tumpukan teknologi yang digunakan.
- Kolom: `id`, `version_id`, `tech_category` (`LANGUAGE`, `FRAMEWORK`, `DATABASE`, `CACHE`, `DEVOPS`, `SECURITY`), `tech_name`, `version_string`, `purpose`.
- Digunakan sebagai cabang **Technology** dalam Virtual Mindmap.

#### 8. Development History (`application_development_history`)
- Kronologi perubahan teknis, riwayat migrasi, atau insiden operasional.
- Kolom: `id`, `version_id`, `event_date`, `title`, `description`, `category` (`FEATURE_RELEASE`, `BUGFIX`, `INFRASTRUCTURE_MIGRATION`, `SECURITY_PATCH`).

#### 9. Team Developers (`application_team_developers`)
- Personel tim rekayasa perangkat lunak yang bertindak pada versi ini.
- Kolom: `id`, `version_id`, `user_id` (opsional link ke user internal), `full_name`, `role_title` (Tech Lead, Senior BE, Frontend Dev, QA Engineer), `email`.

#### 10. Documents (`application_documents`)
- Manajemen file fisik dokumen resmi (BRD, FSD, PBI, Arsitektur Network).
- Kolom: `id`, `version_id`, `document_type` (`BRD`, `FSD`, `SOP`, `USER_MANUAL`, `ARCHITECTURE_DIAGRAM`), `file_name`, `file_path`, `file_size_bytes`, `mime_type`, `file_hash` (Checksum SHA-256 wajib).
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
- **Versi `DRAFT`**: Terbuka untuk perubahan (*Full Read-Write*) bagi PIC dan kontributor yang ditugaskan.
- **Versi `IN_REVIEW`**: Terkunci (*Read-Only*) untuk mencegah perubahan konten saat pejabat berwenang sedang melakukan peninjauan.
- **Versi `REJECTED`**: Kembali ke status `DRAFT` atau ditandai `REJECTED` agar pengembang dapat meninjau catatan penolakan (*notes*) dan melakukan perbaikan.
- **Versi `PUBLISHED`**: **PERMANEN READ-ONLY**. Sistem menolak segala bentuk operasi `UPDATE`, `PUT`, `PATCH`, atau `DELETE` pada tabel `application_versions` maupun 10 tabel seksi turunannya.

#### Prosedur Pembaruan Aplikasi Melalui `Add Version`:
Jika aplikasi yang sudah memiliki versi `PUBLISHED` (misal: `v1.0.0`) perlu diperbarui:
1. PIC memanggil endpoint `POST /api/v1/applications/:appId/versions`.
2. Request menyertakan `new_version_number` (misal: `v1.1.0` atau `v2.0.0`) dan `release_notes`.
3. Backend menjalankan transaksi database atomik (`prisma.$transaction`):
   - Membuat baris baru di `application_versions` dengan status `DRAFT` dan `is_active = false`.
   - Mengambil seluruh rekaman dari 10 seksi dokumentasi milik versi sumber (`v1.0.0`).
   - Melakukan kloning mendalam (*deep-cloning*) dengan menyalin seluruh data ke versi baru (`v1.1.0`), termasuk menyalin relasi hierarki fitur (`application_features` dan anak-anaknya).
   - Menghasilkan ID baru untuk setiap entitas hasil kloning.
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
1. **Urutan Wajib:** $\text{PIC (Tier 1)} \longrightarrow \text{TEAM\_LEADER (Tier 2)} \longrightarrow \text{MANAGER (Tier 3)} \longrightarrow \text{VP (Tier 4)}$ (berhenti dan auto-publish pada `applications.approval_tier_target`).
2. **Strict Assignment (Tanpa Bypass Super Admin & Tanpa Role Management):** Wewenang approve/reject di-hardcode berdasarkan penugasan eksplisit (`app.pic_id`, `project.pic_project_id`, `project.manager_id`, `project.vp_id`). Tidak ada permission `APPROVAL_ACTION_*` di Role Management, tidak ada fallback role divisi, dan `ROLE_SUPER_ADMIN` hanya memantau *read-only* di tab kedua Approval Inbox kecuali terpasang langsung pada kolom tier terkait.
3. **Pemeriksaan Prasyarat:** Pejabat di Tier $N$ hanya dapat melakukan tindakan jika Tier $N-1$ telah berstatus `APPROVED`. Sebelum submit berhasil, sistem juga memvalidasi kelengkapan pejabat hingga `approval_tier_target` (`422 INCOMPLETE_APPROVAL_CHAIN`). Tindakan di luar urutan atau oleh non-pejabat terkait akan ditolak (`400` / `403 FORBIDDEN_RESOURCE`).
3. **Penyelesaian Otomatis (*Auto-Publish Transition*):**
   - Saat tier yang menyetujui cocok dengan nilai `applications.approval_tier_target`, sistem otomatis memicu prosedur publikasi dalam satu transaksi database:
     1. Menonaktifkan versi yang sebelumnya aktif: `UPDATE application_versions SET is_active = false WHERE application_id = :appId AND is_active = true`.
     2. Mengaktifkan versi ini: `UPDATE application_versions SET status = 'PUBLISHED', is_active = true, published_at = NOW() WHERE id = :versionId`.

---

### 4.4. Workflow 4: Alur Kriptografi Integritas Data & On-Demand Audit Trail
Menjamin prinsip *Non-Repudiation* (penyangkalan data) dan mendeteksi perubahan ilegal di tingkat basis data.

```mermaid
flowchart TD
    A[Approver Menyetujui Versi] --> B[Ekstrak Seluruh Data Versi & 10 Seksi]
    B --> C[Urutkan Kunci JSON Secara Deterministik: Canonical JSON]
    C --> D[Hitung SHA-256 Checksum: content_hash]
    D --> E[Sign content_hash dengan APP_CRYPTO_SECRET: signature_hash HMAC-SHA256]
    E --> F[Generate Unique approval_code: APV-YYYYMMDD-UUID]
    F --> G[Tangkap IP Address & User-Agent Klien]
    G --> H[Simpan ke version_approval_logs dalam Transaksi DB]

    subgraph On-Demand Verification
        V1[Auditor / User Klik 'Verifikasi Keaslian'] --> V2[Backend Ambil Data Terkini dari DB]
        V2 --> V3[Generate Ulang Canonical JSON & SHA-256 Hash Baru]
        V3 --> V4{Hash Baru == stored content_hash?}
        V4 -- MATCH --> V5[Status: INTEGRITY_VERIFIED - Data Murni & Sah]
        V4 -- MISMATCH --> V6[Status: DATA_TAMPERED - Terdeteksi Manipulasi Basis Data!]
    end
```

#### Komponen Kriptografi dalam `version_approval_logs`:
1. `approval_code`: String unik berformat acak terstruktur (e.g., `APV-20261015-8F334B3C`).
2. `content_hash`: Hash SHA-256 64-karakter heksadesimal yang dihitung dari *Canonical JSON* (seluruh 10 seksi dokumen diurutkan abjad kuncinya).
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
    F2 --> SF1[Sub-feature: QRIS Processing]

    B3 --> T1[Category: Language / TypeScript]
    B3 --> T2[Category: Database / MySQL 8.0]
    B3 --> T3[Category: Framework / Express.js]

    B4 --> D1[Doc: System Architecture Diagram.pdf]
    B4 --> D2[Doc: Business Requirement Doc.docx]
```

- Endpoint `GET /api/v1/applications/:appId/versions/:versionId/mindmap` memicu query paralel ke 4 tabel:
  1. `application_roles` $\rightarrow$ Cabang Aktor Sistem (*Users*).
  2. `application_features` (beserta self-relation hierarki `parent_id`) $\rightarrow$ Cabang Fitur & Sub-fitur.
  3. `application_technology_stack` (dikelompokkan berdasarkan `tech_category`) $\rightarrow$ Cabang Teknologi.
  4. `application_documents` (berisi nama dokumen, ukuran file, dan checksum) $\rightarrow$ Cabang Berkas Resmi.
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

1. **Global Omnibox Search (`GET /api/v1/search?q=keyword`):**
   - Menjalankan pencarian teks bebas secara instan melintasi 4 domain data: Aplikasi (`applications`), Proyek (`projects`), Fitur (`application_features`), dan Dokumen Resmi (`application_documents`).
   - Menyajikan hasil terkelompok (*grouped categories*) maksimal 5 item per kategori beserta tautan navigasi langsung (*deep-link*) ke aplikasi terkait.
2. **Katalog Terfilter & Terpaginasi (*Per-Module Catalog*):**
   - Mendukung pencarian spesifik di tabel data dengan pagination terstandar (`page`, `limit` batas aman maks 100).
   - Mendukung kombinasi pencarian kata kunci dengan multi-filter (contoh: cari aplikasi bernama "KMS" yang bertipe `WEB_APPLICATION` dan berstatus `PRODUCTION` pada Divisi `IT-DEV`).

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
    
    VectorQuery --> ScoreCheck{Top Similarity Score >= 0.55?}
    ScoreCheck -->|Tidak| Refuse[Tolak Sopan: Pengetahuan Tidak Ditemukan / OOT]
    ScoreCheck -->|Ya| Deduplicate[Deduplikasi Sumber & Beri Indeks [1], [2]]
    
    Deduplicate --> LLM[Kirim ke Model Gemini dengan 3-Layer Guardrails]
    LLM --> SSE[Stream Jawaban Kata per Kata via Server-Sent Events]
    SSE --> Citations[Tampilkan Kartu Sitasi: Klik untuk Buka Tab Halaman Asli]
```

1. **Hybrid Knowledge Retrieval:**
   - Menghubungkan data terstruktur dari database (Seksi 1–9: About, Info, Links, Roles, Features & Flows, Architecture, Tech Stack, History, Teams) dengan data tidak terstruktur dari lampiran berkas dokumen (Seksi 10: `.pdf`, `.docx`, `.txt`, `.md`).
2. **Prinsip Immutability & Event-Driven Sync:**
   - Hanya versi yang berstatus `PUBLISHED` (`is_active = true`) yang di-index ke Vector Store.
   - Setiap kali versi baru selesai disetujui hingga tier target (`auto_published`), sistem secara otomatis menjalankan *background worker* (`AiIngestionQueue`) untuk membarui pengetahuan aplikasi terkait.
3. **Isolasi Hak Akses Tanpa Kebocoran (*Zero Data Leakage*):**
   - Pertanyaan disaring secara ketat: Developer aplikasi A tidak akan pernah mendapatkan bocoran informasi atau dokumen dari aplikasi B yang bukan hak aksesnya.
4. **Sitasi Interaktif (*Deep-Linked Citations*):**
   - Setiap pernyataan didukung sitasi bernomor `[1]`, `[2]`. Mengklik kartu rujukan langsung mengarahkan pengguna ke tab aplikasi atau dokumen terkait di frontend tanpa menutup jendela percakapan.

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

1. **AC-01 (Strict Lock):** Upaya `PUT / PATCH / DELETE` pada dokumen teknis milik versi berstatus `PUBLISHED` harus mengembalikan HTTP `403 FORBIDDEN: PUBLISHED_VERSION_IMMUTABLE`.
2. **AC-02 (Atomic Add Version):** Pemanggilan `POST /versions` berhasil menyalin 10 seksi dokumen secara utuh ke draf versi baru dalam transaksi database atomik tunggal; kegagalan pada salah satu seksi membatalkan seluruh operasi (*rollback*).
3. **AC-03 (Enforced Approval Order):** Approver Tier 3 (Manager) tidak dapat memberikan persetujuan sebelum Tier 1 (PIC) dan Tier 2 (Asst. Manager) berstatus `APPROVED`.
4. **AC-04 (Auto-Publish Switch):** Persetujuan pada tier yang menyamai `approval_tier_target` langsung mengubah versi terkait menjadi `PUBLISHED` dan `is_active = true`, serta menonaktifkan versi aktif sebelumnya.
5. **AC-05 (Cryptographic Proof):** Setiap persetujuan tersimpan dengan `approval_code`, `content_hash` SHA-256 valid, dan `signature_hash` HMAC yang dapat diverifikasi ulang keasliannya kapan saja melalui fitur verifikasi on-demand.
6. **AC-06 (No Mindmap Table):** Basis data tidak memiliki tabel fisik `application_mindmaps`; mindmap dihasilkan secara murni dari agregasi dinamis 4 cabang data.
7. **AC-07 (Standardized Pagination & Search):** Seluruh endpoint listing data wajib mendukung query pagination (`page`, `limit` batas aman maks 100, `sortBy`, `sortOrder`), menyertakan amplop `meta` (`total_items`, `total_pages`, `has_next`, `has_prev`), dan endpoint `GET /api/v1/search` merespons hasil lintas entitas secara instan.
8. **AC-08 (AI Knowledge Assistant & Zero Data Leakage):** Pemanggilan `POST /api/v1/ai/chat` wajib membatasi pencarian vektor LanceDB hanya pada aplikasi yang diizinkan untuk pengguna penanya (`WHERE app_id IN (...)`). Jawaban dialirkan via SSE (`text/event-stream`) beserta metadata referensi `[1]`, `[2]`, dan menolak secara sopan pertanyaan di luar konteks atau permintaan pembuatan kode program baru.

