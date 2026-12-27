# Flow 11 · Pencarian Omnibox, Virtual Mindmap, & Dashboard

## 1. Tujuan & Aktor
Membahas implementasi 3 fitur agregasi penting di KMS:
1. **Omnibox Global Search** (`Cmd+K` / `Ctrl+K`)
2. **Virtual Mindmap Explorer** (Visualisasi pohon hubungan sistem 4 cabang)
3. **Executive Dashboard Summary** (Kartu ringkasan KPI, grafik distribusi, dan log aktivitas)

---

## 2. Bagian A · Omnibox Global Search (`/api/v1/search`)

### Alur Kerja & Debouncing
1. User menekan shortcut keyboard `Ctrl+K` atau `Cmd+K` di layar mana pun, atau mengklik search bar di navbar.
2. Modal Omnibox terbuka dengan input pencarian otomatis terfokus.
3. Pasang fungsi **debounce (300 ms)** pada event `onChange` input sebelum memanggil `GET /api/v1/search?q=...&limit=5`.
4. Render 4 grup hasil:
   - **Aplikasi**: Nama aplikasi, tipe (`application_type`), status (`development_status`), nama proyek induk.
   - **Proyek**: Nama proyek, divisi, deskripsi.
   - **Fitur**: Nama fitur, nama aplikasi tempat fitur berada, nomor versi.
   - **Dokumen**: Nama dokumen, kategori (`BRD`, `FSD`, dll.), ekstensi file (`pdf`, `docx`), nomor versi.
5. Saat user menekan tombol `Enter` atau mengklik salah satu item:
   - Aplikasi $\rightarrow$ arahkan ke `/applications/:id`
   - Proyek $\rightarrow$ arahkan ke `/projects/:id`
   - Fitur $\rightarrow$ arahkan ke `/applications/:appId?version_id=:versionId&tab=features` *(implementasi `HeaderSearch.vue` saat ini mengarahkan ke `/applications/:appId`)*
   - Dokumen $\rightarrow$ arahkan ke `/applications/:appId?version_id=:versionId&tab=documents` *(implementasi `HeaderSearch.vue` saat ini mengarahkan ke `/applications/:appId`)*

---

## 3. Bagian B · Virtual Mindmap (`/applications/:appId?tab=mindmap`)

> [!NOTE]
> Virtual Mindmap di frontend terintegrasi langsung sebagai tab **`?tab=mindmap`** (`MindmapSection.vue`) di dalam halaman Detail Aplikasi (`/applications/:id`). Halaman lama `/mindmap` (`frontend/app/pages/mindmap.vue`) secara otomatis melakukan redirect ke `/applications/:appId?tab=mindmap` (atau `/projects` bila tidak ada aplikasi).

### 4 Cabang Otomatis (On-The-Fly)
Virtual Mindmap tidak disimpan di tabel khusus, melainkan dihitung langsung dari data versi aktif:
```
                         ┌── Branch 1: USERS (application_roles)
                         │
     ROOT NODE ──────────┼── Branch 2: FEATURES (flows & screens + role mapping)
 (Aplikasi & Versi Aktif)│
                         ├── Branch 3: TECHNOLOGY (dikelompokkan per category)
                         │
                         └── Branch 4: DOCUMENTS (dokumen resmi + file_hash)
```

### Tips Render Visual di Frontend (React Flow / D3 / Tree / Mermaid)
- **Node Pusat (Root):** Kotak utama berisi nama aplikasi, badge tipe, logo ikon, dan nomor versi aktif yang sedang divisualisasikan.
- **Cabang Users:** Menampilkan peran-peran pengguna di dalam sistem aplikasi tersebut.
- **Cabang Features:** Menampilkan daftar fitur utama. Jika node fitur diklik atau di-hover, sorot relasi garis penghubung ke node role di cabang Users (`allowed_roles`), serta tampilkan tombol modal untuk melihat diagram flow (`preview_url`) atau mockup layar (`image_url`).
- **Cabang Technology:** Dikelompokkan rapi per kategori (misal grup *Frontend*, *Backend*, *Database*, *DevOps*).
- **Cabang Documents:** Menampilkan kartu-kartu dokumen teknis lengkap dengan tombol download yang langsung memanggil endpoint download privat.
- **Versi Switcher:** Sediakan dropdown pilihan versi di atas canvas mindmap. Jika user memilih versi tertentu, panggil endpoint dengan parameter versi: `GET /api/v1/applications/:appId/mindmap?version_id=:versionId`.

---

## 4. Bagian C · Executive Dashboard (`/api/v1/dashboard/summary`)

### Tiga Komponen Utama Dashboard
Response dari `GET /dashboard/summary` membagi data ke dalam 3 bagian siap saji:

1. **`counts` (Statistik Angka & Badge Cepat)**
   - `total_functions`, `total_projects`, `total_applications`, `published_applications`, `total_documents`.
   - `my_pending_approvals_count`: Render sebagai kartu aksi cepat berwarna oranye/merah jika nilainya > 0: *"Ada X versi dokumen menunggu persetujuan Anda"*, dengan tombol langsung menuju `/approvals`.
   - `unread_notifications_count`: Tampilkan pada badge lonceng navbar.

2. **`distributions` (Untuk Grafik / Chart)**
   - `applications_by_development_status` $\rightarrow$ Render sebagai **Donut / Pie Chart** (Development vs Production vs Maintenance).
   - `applications_by_approval_tier_target` $\rightarrow$ Render sebagai **Bar Chart** target tier (PIC, PIC Project, Manager, VP).
   - `versions_by_status` $\rightarrow$ Render sebagai **Bar Chart Status Versi** (Draft, In Review, Published, Rejected).

3. **`recent_activities` (Daftar Aktivitas Terkini)**
   - `recent_applications`: Tabel 5 aplikasi yang baru saja diperbarui.
   - `recent_approvals`: Timeline 5 aksi persetujuan terakhir yang memuat nama approver, kode persetujuan, tier, dan waktu tanda tangan.

## 5. Checklist Implementasi FE
- [ ] Omnibox Search: Pasang shortcut global `Cmd+K` / `Ctrl+K` dengan debounce 300 ms.
- [ ] Mindmap: Sediakan dropdown untuk beralih antara Mindmap Versi Aktif dan Versi Spesifik.
- [ ] Dashboard: Tampilkan kartu peringatan *My Pending Approvals* di posisi teratas jika `counts.my_pending_approvals_count > 0`.
