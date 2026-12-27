---
title: "Panduan Fitur: Notifikasi Real-Time dan Pusat Pemberitahuan"
allowed_roles: ["ALL"]
target_route: "/notifications"
---

# Panduan Fitur: Notifikasi Real-Time dan Pusat Pemberitahuan

## 1. Ikhtisar Pusat Notifikasi KMS
KMS menggunakan mesin notifikasi *hybrid real-time* yang menyimpan data secara persisten di MySQL (`notifications` table) dan mendorong pemberitahuan langsung ke browser melalui **Server-Sent Events (SSE)** pada endpoint `/notifications/stream`.

## 2. Mengakses Pusat Notifikasi
1. Klik ikon lonceng pada header untuk membuka dropdown notifikasi terbaru (titik merah menandakan ada notifikasi yang belum dibaca).
2. Klik **"Lihat Semua"** untuk membuka halaman penuh pusat notifikasi di **`/notifications`**, lengkap dengan filter **Semua / Belum Dibaca** dan pengelompokan berdasarkan tanggal.

## 3. 12 Pemicu Notifikasi Resmi di Backend
Sistem mengirimkan notifikasi otomatis untuk 12 tipe kejadian berikut:

| No | Tipe Notifikasi | Keterangan |
|---|---|---|
| 1 | `APPROVAL_REQUIRED` | Pemberitahuan giliran review bagi approver aktif (`PIC`, `PIC_PROJECT`, `MANAGER`, atau `VP`). |
| 2 | `VERSION_RESUBMITTED` | Pemberitahuan saat versi yang sebelumnya ditolak (`REJECTED`) diajukan ulang untuk review. |
| 3 | `VERSION_APPROVED` | Pemberitahuan bahwa suatu tier telah menyetujui versi aplikasi. |
| 4 | `VERSION_REJECTED` | Pemberitahuan penolakan versi beserta catatan revisi dari approver. |
| 5 | `VERSION_PUBLISHED` | Pemberitahuan bahwa versi telah disetujui hingga tier target dan resmi **`PUBLISHED`**. |
| 6 | `VERSION_DRAFT_CREATED` | Pemberitahuan saat draf versi baru dibuat (deep-clone `addVersion`). |
| 7 | `DOCUMENT_UPLOADED_BY_MEMBER` | Pemberitahuan saat anggota tim mengunggah dokumen baru ke Seksi 10. |
| 8 | `PROJECT_ASSIGNED` | Pemberitahuan penugasan sebagai pemimpin proyek (`PIC Project`, `Manager`, atau `VP`). |
| 9 | `APPLICATION_ASSIGNED` | Pemberitahuan penugasan sebagai PIC Utama atau anggota aplikasi (`user_applications`). |
| 10 | `RESOURCE_UNASSIGNED` | Pemberitahuan pencabutan penugasan dari proyek atau aplikasi. |
| 11 | `APPLICATION_STATUS_CHANGED` | Pemberitahuan perubahan status pengembangan aplikasi (`DEVELOPMENT` / `PRODUCTION` / `MAINTENANCE` / `DEPRECATED`). |
| 12 | `SECURITY_TAMPER_ALERT` | Peringatan keamanan saat terdeteksi ketidaksesuaian sidik jari kriptografi atau integritas berkas fisik. |

## 4. Fitur Interaksi Notifikasi
- **Tandai Sudah Dibaca**: Klik item notifikasi (`PATCH /notifications/:id/read`).
- **Tandai Semua Dibaca**: Klik tombol **"Tandai Semua Dibaca"** (`PATCH /notifications/read-all`).
- **Hapus Notifikasi (Soft Delete)**: Klik ikon tempat sampah pada item notifikasi (`DELETE /notifications/:id`) untuk menyembunyikannya dari daftar aktif.
- **Pulihkan Notifikasi**: Notifikasi yang dihapus secara *soft delete* dapat dipulihkan melalui `PATCH /notifications/:id/restore`.

## 5. Navigasi Cerdas (*Deep-Linking*)
Setiap notifikasi membawa metadata referensi eksplisit (`reference_type`, `reference_id`, `project_id`, `application_id`, `version_id`) dan diarahkan secara otomatis oleh antarmuka:

| Tipe Notifikasi | Rute Tujuan |
|---|---|
| `APPROVAL_REQUIRED`, `VERSION_RESUBMITTED` | `/approvals` |
| `VERSION_APPROVED`, `VERSION_REJECTED`, `SECURITY_TAMPER_ALERT` | `/applications/:appId?version_id=<id>&tab=verify` |
| `DOCUMENT_UPLOADED_BY_MEMBER` | `/applications/:appId?version_id=<id>&tab=documents` |
| `VERSION_DRAFT_CREATED` | `/applications/:appId?version_id=<id>&tab=about` |
| `VERSION_PUBLISHED` | `/applications/:appId?version_id=<id>` |
| `APPLICATION_ASSIGNED`, `APPLICATION_STATUS_CHANGED` | `/applications/:appId` |
| `PROJECT_ASSIGNED` | `/projects/:projectId` |
| `RESOURCE_UNASSIGNED` | `/projects` (jika terkait proyek), atau hanya ditandai dibaca untuk menghindari HTTP 403 |
