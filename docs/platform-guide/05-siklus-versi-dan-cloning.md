---
title: "Panduan Fitur: Siklus Versi Aplikasi dan Deep-Cloning (Add Version)"
allowed_roles: ["SUPER_ADMIN", "VP", "MANAGER", "PIC_PROJECT", "DEVELOPER"]
target_route: "/applications"
---

# Panduan Fitur: Siklus Versi Aplikasi dan Deep-Cloning (Add Version)

## 1. Siklus Hidup Versi Aplikasi (Version Lifecycle)
Setiap aplikasi di KMS dikelola melalui siklus versi formal:

```
[ DRAFT ] ──(Submit: PIC/Member/PIC Project)──► [ IN_REVIEW ] ──(Approve: PIC -> PIC Project -> Mgr -> VP s/d Target)──► [ PUBLISHED ] (Permanen Aktif)
    ▲                                         │
    │                                   (Reject)
    └─────────────────────────────────────────┘
```

1. **DRAFT**:
   - Status awal saat versi dibuat atau di-clone.
   - Konten 10 seksi dokumentasi dapat diedit sepenuhnya oleh PIC atau kontributor pengembang yang berwenang.
2. **IN_REVIEW**:
   - Status saat versi diajukan oleh PIC, anggota pengembang aplikasi (`user_applications`), PIC Project, atau Super Admin untuk peninjauan berjenjang (`PIC` → `PIC Project` → `Manager` → `VP`, berhenti pada `approval_tier_target`).
   - Pengajuan terlebih dahulu memvalidasi kelengkapan 10 seksi dan kelengkapan pejabat pada rantai persetujuan proyek/aplikasi.
   - Seluruh konten 10 seksi dikunci menjadi *read-only*.
3. **PUBLISHED**:
   - Status akhir setelah disetujui penuh hingga tier target (`approval_tier_target`) aplikasi.
   - Menjadi versi resmi yang aktif bagi pengguna umum dan menjadi acuan utama untuk AI Knowledge Assistant serta Virtual Mindmap.
   - Bersifat permanen dan tidak dapat diubah (*immutable*).
4. **REJECTED**:
   - Terjadi jika salah satu approver (PIC Project, Manager, atau VP) menolak pengajuan dengan menyertakan alasan penolakan (*rejection remarks*).
   - Versi dikembalikan ke status revisi/draft agar PIC dapat memperbaiki catatan tersebut.

## 2. Aturan Invarian Tunggal (Single Non-Published Invariant)
KMS memberlakukan aturan sistem yang ketat:
> **Satu aplikasi hanya diperbolehkan memiliki MAKSIMAL SATU versi non-published (`DRAFT` atau `IN_REVIEW`) pada waktu yang bersamaan.**

Jika sebuah aplikasi telah memiliki versi DRAFT atau IN_REVIEW yang sedang aktif, tombol **"Tambah Versi"** akan dinonaktifkan sampai versi tersebut diselesaikan (dipublikasikan atau dibatalkan).

## 3. Tata Cara Menambah Versi Baru melalui Deep-Cloning (`addVersion`)
Ketika versi saat ini sudah berstatus `PUBLISHED` dan Anda perlu melakukan pembaruan dokumentasi untuk rilis fitur berikutnya:
1. Masuk ke halaman detail aplikasi di menu **"Applications"** (`/applications/:appId`).
2. Klik tombol **"+ Tambah Versi Baru"** (Add Version) di bagian atas riwayat versi.
3. Lengkapi formulir tambah versi:
   - **Nomor Versi Baru**: Masukkan nomor versi baru sesuai standar SemVer (contoh: `1.1.0` untuk pembaruan minor, atau `2.0.0` untuk pembaruan mayor). Nomor versi tidak boleh sama dengan versi yang sudah pernah ada di aplikasi tersebut.
   - **Versi Acuan (Base Version)**: Pilih versi berstatus `PUBLISHED` sebelumnya yang ingin dijadikan dasar kloning.
   - **Changelog / Catatan Rilis**: Tuliskan ringkasan rencana perubahan atau penambahan fitur pada versi baru ini.
4. Klik tombol **"Buat Versi Baru"**.

## 4. Mekanisme Atomik Deep-Cloning di Backend
Saat Anda menekan tombol "Buat Versi Baru", backend mengeksekusi operasi `prisma.$transaction` yang aman dan berkecepatan tinggi:
1. Sistem membuat record versi baru berstatus `DRAFT`.
2. Sistem secara otomatis menduplikasi seluruh data dari 10 seksi dokumentasi versi dasar:
   - Metadata About & Information.
   - Seluruh link eksternal (Links).
   - Matriks peran (Roles).
   - Daftar fitur (Features).
   - Diagram arsitektur (Architecture).
   - Rincian teknologi (Tech Stacks).
   - Log riwayat (History).
   - Anggota tim proyek (Team).
   - Dokumen teknis (Documents) beserta salinan referensi berkas fisiknya.
3. Semua ID baru di-generate terlebih dahulu dalam memori dan dimasukkan menggunakan batch `createMany`, sehingga proses kloning selesai dalam hitungan ratusan milidetik tanpa risiko inkonsistensi data.
4. Versi baru kini siap diedit pada tab draft tanpa memengaruhi versi Published yang sedang berjalan.
