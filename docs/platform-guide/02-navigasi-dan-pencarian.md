---
title: "Panduan Fitur: Navigasi, Omnibox Global Search, dan Mindmap"
allowed_roles: ["ALL"]
target_route: "/mindmap"
---

# Panduan Fitur: Navigasi, Omnibox Global Search, dan Mindmap

## 1. Ikhtisar Navigasi KMS
Pengguna menelusuri repositori pengetahuan KMS melalui bilah navigasi samping (Sidebar), Pencarian Cepat Global (Omnibox Global Search), dan tab Virtual Mindmap di halaman Detail Aplikasi.

Menu utama pada Sidebar meliputi:
- **Dashboard** (`/dashboard`)
- **Projects & Apps** (`/projects`)
- **Approval Inbox** (`/approvals`)
- **Audit & Verifikasi Kriptografi** (`/approvals/audit`, sesuai izin)
- Menu administrasi (**Functions**, **Role Management**, **User Management**, sesuai izin)

## 2. Tata Cara Menggunakan Omnibox Global Search
1. **Membuka Omnibox Search**:
   - Tekan `Ctrl + K` (Windows/Linux) atau `Cmd + K` (macOS) dari halaman mana pun.
   - Atau klik bilah pencarian di bagian atas header.
2. **Mengetik Kata Kunci**:
   - Ketik nama proyek, aplikasi, fitur, atau dokumen (misal: "Billing", "Payment Gateway", "Auth").
   - Hasil ditampilkan paralel dalam 4 kategori:
     - **Applications**: Aplikasi yang cocok beserta proyek induknya.
     - **Projects**: Proyek yang cocok beserta divisi pemiliknya.
     - **Features**: Fitur dari versi aplikasi berstatus Published.
     - **Documents**: Dokumen teknis yang terindeks.
3. **Membuka Hasil**:
   - Pilih menggunakan tombol panah atas/bawah lalu tekan `Enter`, atau klik langsung item hasil pencarian.

## 3. Tata Cara Menggunakan Virtual Mindmap
Virtual Mindmap memvisualisasikan struktur pengetahuan aplikasi secara dinamis (*on-the-fly*) dari data versi Published aktif tanpa tabel database fisik.

1. **Mengakses Mindmap**:
   - Virtual Mindmap **tidak** memiliki menu terpisah di Sidebar.
   - Buka menu **"Projects & Apps"** (`/projects`), pilih proyek lalu aplikasi yang diinginkan, kemudian klik tab **Mindmap** (`/applications/:id?tab=mindmap`).
   - Jika Anda mengakses URL `/mindmap` secara langsung, sistem otomatis mengarahkan Anda ke tab Mindmap aplikasi terkait (`/applications/:id?tab=mindmap`, atau dengan parameter `?appId=<id>`).
2. **4 Cabang Pengetahuan Mindmap**:
   - **Users**: PIC Utama, tim pengembang, dan matriks peran pengguna.
   - **Features**: Daftar fitur dan modul operasional aplikasi.
   - **Technology**: Tech stack (bahasa pemrograman, framework frontend/backend, database, dan infrastruktur).
   - **Documents**: Dokumen resmi dan spesifikasi teknis.
3. **Kontrol Interaksi Visual**:
   - **Zoom In / Zoom Out**: Gunakan scroll mouse atau tombol zoom di kanvas.
   - **Pan**: Klik tahan dan seret kanvas untuk menggeser tampilan.
   - **Expand / Collapse Node**: Klik node cabang untuk membuka atau menutup rincian sub-cabang.
   - **Deep-Link**: Klik node tertentu untuk melihat detail atau berpindah ke seksi dokumentasi terkait.
