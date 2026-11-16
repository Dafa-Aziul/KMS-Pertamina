---
title: "Panduan Fitur: Alur Persetujuan Berjenjang (Approval Workflow)"
allowed_roles: ["SUPER_ADMIN", "VP", "MANAGER", "TEAM_LEADER"]
target_route: "/approvals"
---

# Panduan Fitur: Alur Persetujuan Berjenjang (Approval Workflow)

## 1. Ikhtisar Alur Persetujuan KMS
KMS menerapkan alur persetujuan bertingkat yang ketat (*Sequential Multi-Tier Approval Workflow*) sebelum dokumentasi versi aplikasi dapat dipublikasikan ke seluruh organisasi. Hal ini menjamin bahwa setiap arsitektur, kepatuhan teknologi, dan dokumen sistem telah diverifikasi oleh para pemangku kepentingan.

## 2. Urutan Tingkatan Persetujuan (Sequential Approval Tiers)
Alur peninjauan dilakukan secara berurutan:
1. **Inisiasi oleh PIC Lead Developer**:
   - Setelah melengkapi 10 seksi versi DRAFT, PIC mengklik tombol **"Ajukan Review"** (Submit for Review).
   - Status versi berubah dari `DRAFT` menjadi `IN_REVIEW`.
   - Sistem men-generate baris persetujuan berjenjang untuk 3 tingkatan kepemimpinan proyek.
2. **Tier 1 — Team Leader**:
   - Team Leader proyek bertugas memeriksa kelengkapan teknis, konsistensi API, arsitektur, dan fitur aplikasi.
3. **Tier 2 — Manager**:
   - Manager divisi bertugas meninjau aspek keselarasan proses bisnis, alokasi tim, dan standar integrasi sistem.
4. **Tier 3 — Vice President (VP)**:
   - VP divisi memberikan peninjauan akhir dan otorisasi strategis level eksekutif.

## 3. Tata Cara Menyetujui Pengajuan (Approve)
Bagi pengguna yang memegang peran Team Leader, Manager, atau VP:
1. Masuk ke menu **"Approvals"** (`/approvals`) pada bilah navigasi samping.
2. Buka tab **"Pending Approvals"** (`/approvals?tab=pending`). Anda akan melihat daftar aplikasi yang saat ini sedang menunggu giliran persetujuan dari tingkat Anda.
3. Klik pada baris pengajuan untuk membuka halaman peninjauan detail:
   - Anda dapat memeriksa seluruh isi 10 seksi versi aplikasi, melihat diagram arsitektur, dan memeriksa dokumen pendukung.
4. Klik tombol **"Setujui"** (Approve).
5. Pada jendela dialog konfirmasi:
   - Tuliskan catatan persetujuan (opsional).
   - Klik konfirmasi persetujuan.
6. **Mekanisme Otomatis Backend**:
   - Sistem menyimpan catatan persetujuan dengan status `APPROVED`.
   - Sistem membubuhkan tanda tangan digital **HMAC-SHA256** dan hash snapshot Canonical JSON untuk menjamin bukti audit bahwa konten tidak mengalami perubahan setelah Anda setujui.
   - Jika masih ada tingkatan approver berikutnya (misal: Tier 1 ke Tier 2), sistem secara otomatis mengaktifkan status giliran review untuk tingkatan selanjutnya dan mengirimkan notifikasi real-time via SSE.
   - Jika Anda adalah approver tingkat terakhir (VP), sistem mengeksekusi **Transisi Publikasi Otomatis (Auto-Publish)**.

## 4. Transisi Publikasi Otomatis (Auto-Publish Transition)
Ketika Vice President (VP) menyetujui pengajuan versi:
1. Status versi aplikasi langsung diperbarui dari `IN_REVIEW` menjadi **`PUBLISHED`**.
2. Kolom `is_active` versi diatur menjadi `true`, sementara versi Published yang lama (jika ada) diarsipkan menjadi `is_active = false`.
3. Seluruh pengguna KMS kini dapat melihat versi baru ini sebagai referensi resmi.
4. Backend secara otomatis mengirimkan tugas ke antrean latar belakang (*AI Ingestion Queue*) untuk mengekstrak dan mengindeks seluruh 10 seksi dan dokumen versi ini ke dalam database vektor LanceDB, sehingga Asisten AI langsung memiliki pengetahuan terbaru.
5. Notifikasi real-time dikirimkan ke seluruh tim proyek dan PIC bahwa versi telah resmi tayang.

## 5. Tata Cara Menolak Pengajuan (Reject)
Jika approver menemukan kekurangan, kesalahan arsitektur, atau ketidaksesuaian data:
1. Pada halaman detail persetujuan di `/approvals`, klik tombol **"Tolak"** (Reject).
2. **Catatan Alasan Penolakan (Wajib Diisi)**:
   - Tuliskan rincian poin-poin yang harus diperbaiki oleh pengembang secara jelas pada kolom catatan penolakan.
3. Klik tombol **"Konfirmasi Penolakan"**.
4. **Akibat Penolakan**:
   - Status persetujuan dicatat sebagai `REJECTED`.
   - Status versi aplikasi kembali menjadi `REJECTED` / revisi sehingga PIC dapat mengedit kembali 10 seksi terkait.
   - Sistem mengirimkan notifikasi pemberitahuan penolakan beserta catatan revisinya langsung ke PIC pengembang.
