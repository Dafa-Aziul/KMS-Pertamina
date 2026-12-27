# Flow 13 · Interactive Product Tour (Driver.js RBAC-Aware)

## 1. Tujuan & Aktor
Menjelaskan arsitektur, matriks hak akses, katalog langkah (*steps*), serta mekanisme persistensi untuk fitur **Interactive Product Tour** berbasis **Driver.js** di Frontend KMS (`Nuxt 4` / Vue 3).

- **Aktor:** Seluruh pengguna terautentikasi (`ROLE_SUPER_ADMIN`, `ROLE_VP`, `ROLE_MANAGER`, `ROLE_PIC_PROJECT`, `ROLE_DEVELOPER` / PIC, serta *Custom Roles* seperti HR / Intern / Auditor).
- **Prinsip Utama:**
  - **RBAC & Context-Aware:** Langkah panduan otomatis menyesuaikan **izin dinamis (PBAC)** dari `useAuth()` serta konteks halaman (`app.user_access` dan status versi di halaman Detail Aplikasi).
  - **Non-Destructive:** Tidak membuka modal atau memindahkan tab secara paksa; hanya menyorot elemen yang benar-benar tampil di DOM (`rect.width > 0 && rect.height > 0`).
  - **DB-Backed Hybrid Persistence:** Menyimpan status *seen* lintas perangkat ke database melalui `PATCH /auth/tour-progress` + `user.completed_tours` (`GET /auth/me`), dengan `localStorage` terpisah per `user.id` sebagai cache fallback instan.

---

## 2. Diagram Alur Siklus Hidup Tour

```mermaid
sequenceDiagram
    actor U as Pengguna (Vue 3 SPA)
    participant PG as Halaman Aktif (/dashboard, dll.)
    participant PT as useProductTour Composable
    participant API as Backend (/auth/tour-progress)
    participant LS as LocalStorage (Fallback Cache)
    participant DJ as Driver.js Instance

    PG->>PG: Tunggu initial data settled (isLoading === false)
    PG->>PT: triggerAutoTour(tourKey, context)
    PT->>PT: Cek user.completed_tours (dari GET /auth/me)<br/>lalu fallback ke localStorage kms_tour_seen_v1:<userId>:<tourKey>

    alt Belum pernah dilihat & tidak ada modal/panel terbuka
        PT->>PT: Filter steps: when(ctx) === true & DOM rect > 0x0
        PT->>DJ: driver({ popoverClass: 'kms-driver-popover', steps }).drive()
        U->>DJ: Klik Lanjut / Kembali / Lewati / Selesai / Tutup (X)
        DJ->>PT: onDestroyed()
        PT->>LS: Simpan '1' ke kms_tour_seen_v1:<userId>:<tourKey>
        PT->>API: PATCH /api/v1/auth/tour-progress { action: 'complete', tour_key }
    else Sudah pernah dilihat / ada modal terbuka
        PT-->>PG: Lewati auto-start (tunggu klik manual jika dibutuhkan)
    end

    Note over U,PT: Putar ulang manual kapan saja
    U->>PT: Klik tombol (?) di Header
    PT->>PT: Resolve tourKey dari route.path (fallback 'global')
    PT->>DJ: Mulai ulang tour dengan konteks halaman aktif

    Note over U,LS: Reset semua panduan
    U->>PT: Klik "Reset Semua Panduan" di Dropdown Profil
    PT->>LS: Hapus seluruh key kms_tour_seen_v1:<userId>:*
    PT->>API: PATCH /api/v1/auth/tour-progress { action: 'reset' }
```

---

## 3. Matriks Adaptasi Hak Akses per Peran & Konteks

Berbeda dari *hardcoded role check*, Driver.js di KMS mengevaluasi kombinasi **Permission Code (`hasPermission`)**, **Super Admin (`isSuperAdmin`)**, **Role (`user.role`)**, dan **Contextual Access (`app.user_access`)**:

| Halaman / Modul | Super Admin | VP | Manager | PIC Project | PIC / Developer | Custom Role / View-Only |
|---|---|---|---|---|---|---|
| **Dashboard (`dashboard`)** | Semua menu termasuk Audit & Administrasi | Sidebar, Search, Approval Inbox, Audit (jika berizin), Divisi (jika `FUNCTION_VIEW`), AI | Sidebar, Search, Approval Inbox, Administrasi (jika didelegasikan), AI | Sidebar, Search, Approval Inbox, Notifikasi, AI | Sidebar, Search, Approval Inbox, Notifikasi, AI | Hanya menu & fitur yang diizinkan di PBAC |
| **Projects List (`projects`)** | Filter Divisi + Tambah Project + Daftar Project | Filter Divisi (lintas fungsi) + Daftar Project | Filter + Tambah Project (jika `PROJECT_CREATE`) + Daftar Project divisinya | Filter + Daftar Project yang dipimpin | Filter + Daftar Project dari aplikasi yang ditugaskan | Mengikuti `FUNCTION_VIEW` & `PROJECT_CREATE` |
| **Project Detail (`project-detail`)** | Stakeholder + Tambah Aplikasi + Daftar Aplikasi | Stakeholder + Daftar Aplikasi | Stakeholder + Tambah Aplikasi + Daftar Aplikasi | Stakeholder + Tambah Aplikasi + Daftar Aplikasi | Stakeholder + Daftar Aplikasi yang ditugaskan | Mengikuti `APPLICATION_CREATE` |
| **Application Detail (`application-detail`)** | Penuh: Kelola Anggota, Submit (jika member/PIC & editable), Add Version, Import SolDes, Generate SDD/UAT, Mindmap | Read-only review: Versi, Lihat Anggota, Export SDD/UAT, 10 Seksi, Mindmap | Review/Edit sesuai `user_access` & status versi | Review/Edit sesuai `user_access` & status versi | Penuh jika `pic_id`: Kelola Anggota, Submit, Add Version, Import SolDes, Generate SDD/UAT | Member (`can_submit_version`): Submit + Edit draft; View-only: Baca 10 seksi, Export SDD/UAT, Mindmap |
| **Approval Inbox (`approvals`)** | Mode `Giliran Saya` & `Semua Review` (dijelaskan sifat pantau read-only sesuai strict audit) | Antrean giliran approval VP | Antrean giliran approval Manager | Antrean giliran approval PIC Project | Antrean giliran approval Tier 1 PIC | Halaman terbuka; daftar hanya menampilkan item di rantai approval user |
| **Audit (`audit`)** | Filter & Verifikasi HMAC-SHA256 | Aktif jika punya `APPROVAL_VIEW_LOGS` / `APPROVAL_VERIFY_INTEGRITY` | Aktif jika didelegasikan | Aktif jika didelegasikan | Tersembunyi default | Aktif jika didelegasikan |
| **Functions / Roles / Users** | Penuh + tombol Tambah sesuai permission | Functions View-Only (jika `FUNCTION_VIEW`) | Aktif jika didelegasikan (`manage_users`, `manage_roles`, dll.) | Tersembunyi default | Tersembunyi default | Aktif jika didelegasikan |

---

## 4. Katalog Lengkap Step, Selector `data-tour`, & Copywriting

### A. Global Shell Anchors (Dipakai di `dashboard` & `global`)

| Selector | Syarat (`when`) | Judul & Deskripsi (Bahasa Indonesia) |
|---|---|---|
| `[data-tour="sidebar-nav"]` | Selalu tampil | **Navigasi Utama KMS** — Akses modul utama KMS dari sini. Daftar menu yang tampil otomatis menyesuaikan peran dan hak akses Anda. |
| `[data-tour="header-search"]` *(panel: `header-search-dropdown`)* | Selalu tampil | **Pencarian Cepat (Omnibox)** — Cari aplikasi, proyek, fitur, dokumen, atau halaman dengan cepat (`Ctrl+K`). Sorotan mulai dari bilah ini; saat diklik, backdrop otomatis melebar membungkus dropdown hasil. |
| `[data-tour="nav-approvals"]` | Selalu tampil | **Approval Inbox** — Pantau dan proses dokumen versi aplikasi yang masuk ke rantai persetujuan Anda (PIC, PIC Project, Manager, atau VP). |
| `[data-tour="nav-audit"]` | `isSuperAdmin \|\| hasPermission('APPROVAL_VIEW_LOGS') \|\| hasPermission('APPROVAL_VERIFY_INTEGRITY')` | **Audit & Verifikasi Kriptografi** — Periksa jejak persetujuan permanen dan validasi keaslian dokumen menggunakan tanda tangan HMAC-SHA256. |
| `[data-tour="nav-admin"]` | `isSuperAdmin \|\| hasPermission('FUNCTION_VIEW') \|\| hasPermission('manage_roles') \|\| hasPermission('manage_users')` | **Menu Administrasi** — Kelola struktur divisi, matriks peran dinamis (PBAC), dan akun pengguna sesuai kewenangan administrasi Anda. |
| `[data-tour="header-notifications"]` *(panel: `header-notifications-panel`)* | Selalu tampil | **Notifikasi Real-Time** — Terima pembaruan instan saat ada pengajuan review, persetujuan, atau dokumen baru. Sorotan mulai dari ikon lonceng; saat diklik, backdrop otomatis membungkus daftar notifikasi. |
| `[data-tour="header-profile-trigger"]` *(panel: `header-profile-panel`)* | Selalu tampil | **Menu Profil & Reset Panduan** — Lihat info peran dan divisi Anda, ubah password, atau gunakan *Reset Semua Panduan*. Sorotan mulai dari tombol profil dan menyesuaikan saat menu dibuka. |
| `[data-tour="ai-chatbot-fab"]` *(panel: `ai-chatbot-panel`)* | Selalu tampil | **Asisten AI *Tanya KMS*** — Ajukan pertanyaan seputar isi dokumentasi dan berkas PDF/DOCX sesuai hak akses Anda. Sorotan mulai dari tombol floating; saat diklik, backdrop otomatis menyesuaikan membungkus panel chat. |
| `[data-tour="header-tour-trigger"]` | Selalu tampil | **Panduan Interaktif Halaman** — Klik tombol ini kapan saja untuk memutar ulang panduan fitur pada halaman yang sedang dibuka. |

### B. Dashboard (`dashboard` — `/dashboard`)
Menggabungkan ringkasan Dashboard + pengenalan Global Workspace:
1. `[data-tour="sidebar-nav"]` — Navigasi Utama KMS
2. `[data-tour="header-search"]` *(interaktif ke `header-search-dropdown` saat diklik)* — Pencarian Cepat (Omnibox)
3. `[data-tour="dashboard-welcome"]` — **Ringkasan & Status Tugas Anda** — Lihat status persetujuan yang menunggu tindakan Anda serta pintasan langsung ke Approval Inbox atau daftar proyek.
4. `[data-tour="dashboard-metrics"]` — **Metrik Portofolio Sistem** — Pantau jumlah divisi, proyek, aplikasi, tingkat publikasi, dan dokumen terverifikasi sesuai cakupan akses Anda.
5. `[data-tour="dashboard-activity"]` — **Aplikasi & Aktivitas Terbaru** — Akses cepat ke pembaruan aplikasi terkini dan riwayat log persetujuan terakhir.
6. `[data-tour="nav-approvals"]` — Approval Inbox
7. `[data-tour="nav-audit"]` *(RBAC-gated)* — Audit & Verifikasi Kriptografi
8. `[data-tour="nav-admin"]` *(RBAC-gated)* — Menu Administrasi
9. `[data-tour="header-notifications"]` *(interaktif ke `header-notifications-panel` saat diklik)* — Notifikasi Real-Time
10. `[data-tour="header-profile-trigger"]` *(interaktif ke `header-profile-panel` saat diklik)* — Menu Profil & Reset Panduan
11. `[data-tour="ai-chatbot-fab"]` *(interaktif ke `ai-chatbot-panel` saat diklik)* — Asisten AI *Tanya KMS*
12. `[data-tour="header-tour-trigger"]` — Panduan Interaktif Halaman

### C. Projects List (`projects` — `/projects`)
1. `[data-tour="projects-filter"]` — **Pencarian & Filter Proyek** *(narasi menyebut filter divisi bila `isSuperAdmin || hasPermission('FUNCTION_VIEW')`)* — Cari proyek berdasarkan nama, atau saring berdasarkan divisi terkait.
2. `[data-tour="projects-create-btn"]` *(syarat: `isSuperAdmin || hasPermission('PROJECT_CREATE')`)* — **Tambah Proyek Baru** — Daftarkan proyek baru dan tetapkan struktur penanggung jawabnya (PIC Project, Manager, dan VP).
3. `[data-tour="projects-grid"]` — **Direktori Proyek** — Daftar proyek yang tampil mengikuti cakupan akses Anda. Pilih salah satu proyek untuk mengelola atau melihat aplikasi di dalamnya.

### D. Project Detail (`project-detail` — `/projects/[id]`)
1. `[data-tour="project-stakeholders"]` — **Struktur Penanggung Jawab Proyek** — Menampilkan PIC Project, Manager, dan VP yang bertindak sebagai rantai persetujuan bagi seluruh aplikasi di proyek ini.
2. `[data-tour="project-create-app-btn"]` *(syarat: `isSuperAdmin || hasPermission('APPLICATION_CREATE')`)* — **Tambah Aplikasi Baru** — Buat entitas aplikasi baru lengkap dengan PIC Lead Developer dan target tier persetujuan; versi awal `1.0.0` (`DRAFT`) dibuat otomatis.
3. `[data-tour="project-apps-grid"]` — **Daftar Aplikasi dalam Proyek** — Klik aplikasi untuk membuka detail versi, mengisi 10 seksi dokumentasi, atau memantau status publikasinya.

### E. Application Detail (`application-detail` — `/applications/[id]`)
Menyesuaikan `app.user_access` dan status versi aktif (`DRAFT` / `IN_REVIEW` / `PUBLISHED` / `REJECTED`):
1. `[data-tour="app-version-panel"]` — **Panel Versi & Status Siklus Hidup** — Pilih versi aplikasi yang ingin dilihat. Versi `PUBLISHED` bersifat terkunci (*read-only*), sedangkan penyuntingan dilakukan pada versi `DRAFT` atau `REJECTED`.
2. `[data-tour="app-members-btn"]` — **Anggota Aplikasi** *(narasi adaptif: jika `can_manage_members` atau `isSuperAdmin` ➔ kelola anggota & akses edit; selain itu ➔ lihat daftar tim aplikasi).*
3. `[data-tour="app-submit-btn"]` *(syarat: elemen tampil / `canSubmit`)* — **Ajukan Review (*Submit for Review*)** — Kirim dokumentasi versi ini ke antrean persetujuan berjenjang mulai dari PIC hingga target tier aplikasi.
4. `[data-tour="app-clone-btn"]` *(syarat: elemen tampil / `canCreateNewVersion`)* — **Buat Versi Baru (*Add New Version*)** — Salin seluruh 10 seksi dari versi aktif ke draf versi baru untuk pembaruan berikutnya tanpa mengubah snapshot lama.
5. `[data-tour="app-soldes-btn"]` *(syarat: elemen tampil / `isVersionEditable`)* — **Impor dari SolDes** — Unggah dokumen SolDes (`.docx` / `.pdf`) untuk mengisi 10 seksi dokumentasi KMS secara otomatis.
6. `[data-tour="app-autodoc-btn"]` — **Generate / Export SDD & UAT** *(narasi adaptif: jika `isVersionEditable` ➔ susun SDD & UAT atau isi seksi dari repo kode; jika terkunci ➔ unduh dokumen SDD & UAT PREMCO dari snapshot versi ini).*
7. `[data-tour="app-sections-tabs"]` — **10 Seksi Dokumentasi & Verifikasi** — Navigasi antar seksi dokumentasi (`About`, `Information`, `Links`, `Roles`, `Features`, `Architecture`, `Tech Stacks`, `History`, `Team`, `Documents`) serta tab verifikasi audit jika tersedia.
8. `[data-tour="app-mindmap-btn"]` — **Mindmap Aplikasi** — Lihat visualisasi struktur hubungan pengguna, fitur, teknologi, dan dokumen aplikasi secara langsung.

### F. Approval Inbox (`approvals` — `/approvals`)
1. `[data-tour="approvals-mode-tabs"]` *(tampil bila mode tabs dirender)* — **Filter Antrean Persetujuan** — Beralih antara tab *Giliran Saya* (`my_turn`) untuk dokumen yang menunggu tindakan Anda, dan tab pemantauan seluruh versi `IN_REVIEW` *(khusus Super Admin bersifat read-only sesuai strict audit)*.
2. `[data-tour="approvals-list"]` — **Daftar Dokumen Menunggu Persetujuan** — Buka detail riwayat tanda tangan atau ambil keputusan **Setujui / Tolak Revisi** pada giliran tier Anda (`PIC -> PIC Project -> Manager -> VP`).

### G. Audit & Verifikasi (`audit` — `/approvals/audit`)
1. `[data-tour="audit-filter-tabs"]` — **Filter Log Persetujuan** — Saring riwayat keputusan berdasarkan seluruh aksi, disetujui, atau ditolak.
2. `[data-tour="audit-table"]` — **Jejak Audit & Verifikasi HMAC-SHA256** — Periksa riwayat persetujuan yang tidak dapat diubah dan jalankan verifikasi kriptografi untuk memastikan isi dokumen belum termodifikasi.

### H. Divisi & Fungsi (`functions` — `/functions`)
1. `[data-tour="functions-create-btn"]` *(syarat: `isSuperAdmin || hasPermission('FUNCTION_CREATE')`)* — **Tambah Divisi / Fungsi** — Daftarkan unit organisasi baru sebagai induk dari proyek dan pengguna.
2. `[data-tour="functions-table"]` — **Daftar Divisi & Cakupan Proyek** — Pantau jumlah proyek dan pengguna per divisi serta kelola data master fungsi.

### I. Role Management (`roles` — `/roles`)
1. `[data-tour="roles-create-btn"]` *(syarat: `isSuperAdmin || hasPermission('ROLE_CREATE')`)* — **Buat Role Baru** — Tambah peran kustom baru beserta matriks izin granuler untuk didelegasikan ke unit kerja.
2. `[data-tour="roles-table"]` — **Daftar Peran & Matriks PBAC Dinamis** — Tinjau atau ubah izin setiap peran; perubahan langsung berlaku di memori backend tanpa restart server.

### J. User Management (`users` — `/users`)
1. `[data-tour="users-create-btn"]` *(syarat: `isSuperAdmin || hasPermission('USER_CREATE')`)* — **Tambah Pengguna Baru** — Daftarkan akun karyawan beserta peran dan divisi asalnya.
2. `[data-tour="users-filters"]` — **Pencarian & Filter Pengguna** — Saring daftar akun berdasarkan nama, peran, atau divisi.
3. `[data-tour="users-table"]` — **Tabel Akun & Status Aktif** — Kelola detail pengguna, penugasan aplikasi, serta ubah status `ACTIVE` / `INACTIVE` secara langsung.

---

## 5. Persistensi & Penanganan Edge Case

- **Sinkronisasi Hybrid DB + `localStorage` (`frontend/app/composables/useProductTour.ts`)**:
  - **Sumber utama lintas perangkat**: `user.completed_tours` yang dikembalikan oleh `GET /auth/me` (dan `POST /auth/login`).
  - **Simpan selesai (`markTourSeen`)**: Langsung menulis `'1'` ke `localStorage` (`kms_tour_seen_v1:<userId>:<tourKey>`), memperbarui `user.completed_tours` secara optimistik, lalu mengirim `PATCH /api/v1/auth/tour-progress` dengan payload `{ action: 'complete', tour_key }` (kunci valid: `dashboard`, `projects`, `project-detail`, `application-detail`, `approvals`, `audit`, `functions`, `roles`, `users`, `global`).
  - **Reset semua panduan (`resetAllTours`)**: Menghapus seluruh key `kms_tour_seen_v1:<userId>:*` di `localStorage`, mengosongkan `user.completed_tours`, lalu memanggil `PATCH /api/v1/auth/tour-progress` dengan payload `{ action: 'reset' }`.
  - **Fallback offline/jaringan**: Jika panggilan API gagal, status tetap aman tersimpan di `localStorage` per `user.id` sehingga akun berbeda di browser yang sama tetap terpisah.
  - Dicatat pada `onDestroyed` milik `driver.js` (mencakup selesai, klik tombol **Lewati**, tutup, tekan `Escape`, maupun klik area gelap; dilewati bila `opts.reason` bernilai `'api'` atau `'replaced'`).
- **Guard Skeleton & Modal**:
  - Auto-start hanya berjalan setelah `isLoading === false` (dan di Application Detail setelah `app !== null`), diikuti `nextTick()` + jeda singkat agar elemen benar-benar stabil.
  - Jika ada modal aktif (`document.querySelector('[role="dialog"], .kms-modal-panel')`), auto-start dibatalkan agar tidak bentrok dengan dialog form.
- **Perpindahan Route**:
  - `watch(() => route.fullPath)` memanggil `destroyActiveTour()` agar backdrop/popover tidak terbawa ke halaman tujuan.
- **Layar Mobile (`<= 880px`)**:
  - Elemen sidebar desktop yang tidak memiliki ukuran tampilan (`rect.width === 0 || rect.height === 0`) otomatis dilewati oleh filter DOM sehingga Driver.js tidak pernah menunjuk ke area kosong.
