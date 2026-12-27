---
title: "Panduan Fitur: Alur Persetujuan Berjenjang (Approval Workflow)"
allowed_roles: ["SUPER_ADMIN", "VP", "MANAGER", "PIC_PROJECT", "DEVELOPER"]
target_route: "/approvals"
---

# Panduan Fitur: Alur Persetujuan Berjenjang (Approval Workflow)

## 1. Ikhtisar Alur Persetujuan KMS
KMS menerapkan alur persetujuan bertingkat (*Sequential Multi-Tier Approval Workflow*) hingga 4 tier (`PIC` → `PIC Project` → `Manager` → `VP`, berhenti pada `approval_tier_target` aplikasi) sebelum versi dokumentasi dapat dipublikasikan. Wewenang persetujuan bersifat **Strict Assignment**: terikat langsung pada pejabat yang ditugaskan di aplikasi/proyek, tanpa bypass `SUPER_ADMIN` dan tanpa konfigurasi manual di Role Management.

## 2. Urutan Tingkatan Persetujuan (Sequential Approval Tiers)
1. **Pengajuan Review (`Submit for Review`)**:
   - Setelah melengkapi 10 seksi versi `DRAFT` atau memperbaiki versi `REJECTED` (dan seluruh pejabat pada rantai persetujuan hingga `approval_tier_target` telah ditugaskan), **PIC Utama**, **anggota pengembang aplikasi (`user_applications`)**, **PIC Project**, atau **Super Admin** dapat mengklik **"Ajukan Review"**.
   - Status versi berubah menjadi **`IN_REVIEW`** (pengajuan **tidak** otomatis menyetujui Tier 1 `PIC`). Notifikasi `APPROVAL_REQUIRED` (atau `VERSION_RESUBMITTED` saat pengajuan ulang) langsung dikirim ke **PIC Utama** (Tier 1).
2. **Tier 1 — PIC Utama (`app.pic_id`)**: Memeriksa kesiapan dokumentasi sebelum diteruskan ke pimpinan proyek.
3. **Tier 2 — PIC Project (`project.pic_project_id`)**: Memeriksa kelengkapan teknis, API, arsitektur, dan fitur.
4. **Tier 3 — Manager (`project.manager_id`)**: Meninjau keselarasan proses bisnis, alokasi tim, dan standar integrasi.
5. **Tier 4 — Vice President / VP (`project.vp_id`)**: Memberikan otorisasi akhir tingkat eksekutif.

> [!NOTE]
> Jika `approval_tier_target` diset lebih rendah dari `VP` (misalnya `PIC`, `PIC_PROJECT`, atau `MANAGER`), maka begitu tier target tersebut menyetujui, versi **langsung otomatis berstatus `PUBLISHED`**.

## 3. Tata Cara Menyetujui Pengajuan (Approve)
Menu **Approval Inbox** (`/approvals`) selalu tampil bagi seluruh pengguna yang login:
1. Buka menu **"Approval Inbox"** (`/approvals`) di sidebar.
2. Pilih tab **"Menunggu Persetujuan Saya"** (giliran Anda saat ini) atau tab **"Terkait Saya"** *(khusus Super Admin, tab pemantauan menampilkan seluruh pengajuan `IN_REVIEW` secara read-only)*.
3. Klik pengajuan atau buka tab **Approval** pada halaman Detail Aplikasi untuk meninjau 10 seksi, diagram, dan dokumen.
4. Klik **"Setujui"** — tombol hanya aktif bagi pejabat yang ditugaskan tepat pada tier yang sedang menunggu.
5. Masukkan catatan persetujuan (opsional) lalu konfirmasi.
6. **Proses Otomatis Backend**:
   - Mencatat status `APPROVED` dengan tanda tangan digital **HMAC-SHA256** dan hash snapshot Canonical JSON.
   - Jika masih ada tier berikutnya, giliran review aktif dan notifikasi real-time dikirim ke pejabat tier berikutnya.
   - Jika Anda adalah tier target terakhir, sistem langsung menjalankan **Auto-Publish** (`PUBLISHED`).

## 4. Transisi Publikasi Otomatis (Auto-Publish Transition)
Ketika approver pada tier target terakhir menyetujui:
1. Status versi berubah dari `IN_REVIEW` menjadi **`PUBLISHED`** (`is_active = true`), sementara versi Published lama diarsipkan (`is_active = false`).
2. Versi baru menjadi acuan resmi KMS, Virtual Mindmap, dan antrean pengindeksan AI (*AI Ingestion Queue*) ke LanceDB.
3. Notifikasi `VERSION_PUBLISHED` dikirimkan secara real-time ke seluruh pihak terkait.

## 5. Tata Cara Menolak Pengajuan (Reject)
1. Pada halaman `/approvals` atau panel Approval di Detail Aplikasi, klik **"Tolak"**.
2. Isi **alasan penolakan** (*rejection remarks*) secara jelas — kolom ini wajib diisi.
3. Klik **"Konfirmasi Penolakan"**.
4. Status versi berubah menjadi **`REJECTED`** agar dapat langsung diedit kembali dan diajukan ulang (*resubmit*), dan notifikasi `VERSION_REJECTED` dikirim ke PIC.

## 6. Pemeriksaan Integritas Pra-Persetujuan (Silent Tamper Check)
Saat approver **Tier 2 ke atas** (`PIC_PROJECT`, `MANAGER`, atau `VP`) membuka modal tindakan persetujuan, antarmuka otomatis menjalankan pemeriksaan integritas senyap (`GET /approvals/:versionId/verify?notify=false`):
- Pemeriksaan ini membandingkan hash snapshot Canonical JSON dan checksum SHA-256 berkas fisik terhadap tanda tangan tier sebelumnya **tanpa** memicu notifikasi palsu selama pengecekan pra-persetujuan.
- Jika terdeteksi ketidaksesuaian (`is_verified: false`), modal menampilkan **peringatan keamanan**, menahan tombol persetujuan, dan mengarahkan approver untuk menolak versi atau memeriksa tab **Audit Kriptografi**.
- Pengecekan otoritatif tetap dijalankan ulang di backend saat aksi `Approve` dikirim (`TAMPER_DETECTED`).

## 7. Halaman Audit & Verifikasi Kriptografi (`/approvals/audit`)
Pengguna dengan izin `APPROVAL_VIEW_LOGS` atau `APPROVAL_VERIFY_INTEGRITY` (serta Super Admin) dapat mengakses menu **"Audit & Verifikasi Kriptografi"** (`/approvals/audit`):
- Menampilkan jejak audit permanen yang tidak dapat diubah (*immutable*) untuk seluruh aksi `APPROVED` dan `REJECTED` beserta filter aksi.
- Menyediakan tombol **Verifikasi Integritas** (`GET /approvals/:versionId/verify`) untuk membandingkan `recorded_content_hash` dengan `live_content_hash` serta status keutuhan berkas fisik secara langsung.
