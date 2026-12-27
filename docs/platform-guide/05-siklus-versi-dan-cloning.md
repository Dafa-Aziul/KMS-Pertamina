---
title: "Panduan Fitur: Siklus Versi Aplikasi dan Deep-Cloning (Add Version)"
allowed_roles: ["SUPER_ADMIN", "VP", "MANAGER", "PIC_PROJECT", "DEVELOPER"]
target_route: "/projects"
---

# Panduan Fitur: Siklus Versi Aplikasi dan Deep-Cloning (Add Version)

## 1. Siklus Hidup Versi Aplikasi (Version Lifecycle)
Setiap aplikasi di KMS dikelola melalui siklus versi formal berikut:

```
[ DRAFT ] ──(Submit: PIC/Member/PIC Project)──► [ IN_REVIEW ] ──(Approve: PIC -> PIC Project -> Mgr -> VP s/d Target)──► [ PUBLISHED ] (Permanen Aktif)
                                                      │
                                        (Reject: PIC / PIC Project / Mgr / VP)
                                                      ▼
                                                [ REJECTED ] ──(Edit langsung & Submit ulang)──► [ IN_REVIEW ]
```

1. **DRAFT**:
   - Status awal saat versi dibuat atau di-clone.
   - Seluruh 10 seksi dokumentasi dapat diedit oleh PIC atau anggota tim yang berwenang.
2. **IN_REVIEW**:
   - Status saat versi diajukan oleh PIC Utama, anggota pengembang aplikasi (`user_applications`), PIC Project, atau Super Admin untuk peninjauan berjenjang (`PIC` → `PIC Project` → `Manager` → `VP`, berhenti pada `approval_tier_target`).
   - Pengajuan memvalidasi kelengkapan 10 seksi dan kelengkapan pejabat pada rantai persetujuan (`422 INCOMPLETE_APPROVAL_CHAIN` jika belum lengkap).
   - Seluruh 10 seksi dikunci menjadi *read-only*.
3. **PUBLISHED**:
   - Status akhir setelah disetujui hingga tier target (`approval_tier_target`).
   - Menjadi versi aktif resmi bagi pengguna umum, Virtual Mindmap, dan AI Knowledge Assistant.
   - Bersifat permanen dan tidak dapat diubah (*immutable*).
4. **REJECTED**:
   - Terjadi jika salah satu approver — termasuk **Tier 1 `PIC`**, **`PIC Project`**, **`Manager`**, atau **`VP`** — menolak pengajuan dengan menyertakan alasan penolakan (*rejection remarks*).
   - Versi berstatus **`REJECTED` tetap dapat langsung diedit dan diajukan ulang (`Submit for Review`)** tanpa perlu membuat versi baru.

## 2. Aturan Invarian Tunggal (Single Non-Published Invariant)
> **Satu aplikasi hanya boleh memiliki MAKSIMAL SATU versi non-published (`DRAFT`, `IN_REVIEW`, atau `REJECTED`) pada waktu yang bersamaan.**

Selama masih terdapat versi yang belum `PUBLISHED`, tombol **"Tambah Versi"** akan dinonaktifkan hingga versi tersebut selesai dipublikasikan atau dibatalkan.

## 3. Tata Cara Menambah Versi Baru melalui Deep-Cloning (`addVersion`)
Ketika versi aktif sudah berstatus `PUBLISHED` dan Anda perlu memperbarui dokumentasi untuk rilis berikutnya:
1. Buka menu **"Projects & Apps"** (`/projects`), pilih proyek lalu aplikasi terkait (`/applications/:id`).
2. Klik tombol **"+ Tambah Versi Baru"** (*Add Version*).
3. Isi nomor versi baru sesuai standar SemVer (contoh: `1.1.0` atau `2.0.0`, harus unik) serta catatan rilis (*changelog*).
   - *Catatan:* Anda **tidak** perlu memilih versi acuan (*base version*) secara manual — sistem otomatis mengkloning data dari versi **`PUBLISHED` yang sedang aktif**.
4. Klik tombol **"Buat Versi Baru"**.

## 4. Mekanisme Atomik Deep-Cloning di Backend
Backend mengeksekusi transaksi atomik `prisma.$transaction` untuk:
1. Membuat record versi baru berstatus **`DRAFT`**.
2. Mengkloning seluruh data 10 seksi dari versi `PUBLISHED` aktif:
   - About & Information (termasuk metadata PREMCO).
   - Links eksternal.
   - Roles beserta galeri **`role_use_cases`**.
   - Features beserta flow/activity diagram dan screenshot UI.
   - Architecture layers beserta galeri **`architecture_diagrams`**.
   - Technology stack.
   - History (changelog).
   - Team.
   - Documents beserta referensi berkas fisiknya.
3. Menggunakan pre-generated UUID dan batch `createMany` agar proses selesai cepat dan konsisten tanpa memengaruhi versi `PUBLISHED` yang sedang berjalan.

## 5. Perbandingan Versi (`VersionDiffBanner`)
Di halaman Detail Aplikasi (`/applications/:id`), Anda dapat membandingkan dua versi aplikasi secara langsung:
1. Pilih versi target yang sedang dibuka, lalu pilih versi pembanding pada kontrol **Compare / Bandingkan Versi**.
2. Panel **`VersionDiffBanner`** akan menampilkan:
   - Ringkasan jumlah perubahan: **`+Baru`**, **`~Diubah`**, dan **`-Dihapus`**.
   - Tombol pintas *pill* ke setiap seksi yang mengalami perubahan (termasuk `role_use_cases` di tab Roles dan `architecture_diagrams` di tab Architecture).
   - Rincian nilai *sebelum* dan *sesudah* per field maupun per item.
3. Anda juga dapat menukar posisi versi dasar dan target, atau menutup mode perbandingan kapan saja.
