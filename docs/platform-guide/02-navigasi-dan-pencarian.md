---
title: "Panduan Fitur: Navigasi, Omnibox Global Search, dan Mindmap"
allowed_roles: ["ALL"]
target_route: "/mindmap"
---

# Panduan Fitur: Navigasi, Omnibox Global Search, dan Mindmap

## 1. Ikhtisar Navigasi KMS
KMS dirancang dengan antarmuka yang efisien dan intuitif untuk mempercepat penemuan informasi arsitektur dan dokumentasi teknis di seluruh organisasi. Pengguna dapat menelusuri repositori pengetahuan melalui bilah menu navigasi samping (Sidebar), Pencarian Cepat Global (Omnibox Global Search), dan Visualisasi Interaktif Virtual Mindmap.

## 2. Tata Cara Menggunakan Omnibox Global Search
Omnibox Global Search adalah mesin pencari terpadu yang mengeksekusi kueri multi-entitas secara paralel:
1. **Membuka Omnibox Search**:
   - Tekan tombol pintas keyboard `Ctrl + K` (pada Windows/Linux) atau `Cmd + K` (pada macOS) dari halaman mana pun di KMS.
   - Atau, klik bilah pencarian berikon kaca pembesar pada bagian atas header aplikasi.
2. **Mengetik Kata Kunci**:
   - Ketik nama proyek, aplikasi, fitur, atau dokumen yang ingin Anda cari (misal: "Billing", "Payment Gateway", "Auth").
   - Sistem akan langsung menampilkan hasil pencarian yang dikelompokkan ke dalam 4 kategori:
     - **Applications**: Aplikasi yang cocok beserta nama proyek induknya.
     - **Projects**: Proyek yang cocok beserta divisi/function pemiliknya.
     - **Features**: Fitur-fitur spesifik dari versi aplikasi berstatus Published.
     - **Documents**: Dokumen teknis (PDF, DOCX) yang terindeks dalam sistem.
3. **Membuka Hasil**:
   - Gunakan panah atas/bawah pada keyboard untuk menyorot hasil, lalu tekan `Enter`.
   - Atau klik langsung hasil pencarian untuk diarahkan ke halaman detail entitas terkait.

## 3. Tata Cara Menggunakan Virtual Mindmap
Virtual Mindmap adalah fitur visualisasi struktur pengetahuan aplikasi yang dihitung secara dinamis (*on-the-fly*) dari data versi Published aktif:
1. **Mengakses Mindmap**:
   - Melalui menu sidebar utama dengan memilih menu **"Mindmap"** (`/mindmap`).
   - Atau dari halaman detail aplikasi dengan mengklik tab/tombol **"Lihat Mindmap"** (`/applications/:appId/mindmap`).
2. **Memahami 4 Cabang Mindmap**:
   - **Users (Cabang Pengguna)**: Menampilkan PIC pengembang, tim kontributor, dan peran pengguna yang terlibat.
   - **Features (Cabang Fitur)**: Menampilkan seluruh fitur dan modul operasional yang ada pada aplikasi.
   - **Technology (Cabang Teknologi)**: Menampilkan diagram tech stack yang mencakup bahasa pemrograman, framework frontend, backend, database, dan infrastruktur cloud.
   - **Documents (Cabang Dokumen)**: Menampilkan berkas dokumentasi resmi, diagram arsitektur, dan petunjuk operasional.
3. **Kontrol Interaksi Visual**:
   - **Zoom In / Zoom Out**: Putar roda mouse (scroll) atau gunakan tombol zoom di pojok kanvas.
   - **Pan (Geser Tampilan)**: Klik tahan dan seret (drag) kanvas untuk menjelajahi area mindmap.
   - **Expand / Collapse Node**: Klik pada bulatan cabang untuk membuka atau menutup rincian sub-cabang.
   - **Deep-Link ke Seksi**: Mengklik pada node tertentu (misalnya dokumen atau fitur) akan membuka modal pratinjau atau mengarahkan Anda ke seksi dokumentasi bersangkutan.
