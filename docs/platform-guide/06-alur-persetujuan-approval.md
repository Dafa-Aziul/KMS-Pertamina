---
title: "Panduan Fitur: Alur Persetujuan Berjenjang (Approval Workflow)"
allowed_roles: ["SUPER_ADMIN", "VP", "MANAGER", "TEAM_LEADER", "DEVELOPER"]
target_route: "/approvals"
---

# Panduan Fitur: Alur Persetujuan Berjenjang (Approval Workflow)

## 1. Ikhtisar Alur Persetujuan KMS
KMS menerapkan alur persetujuan bertingkat yang ketat (*Sequential Multi-Tier Approval Workflow*) hingga 4 tier (`PIC` → `Team Leader` → `Manager` → `VP`, berhenti di `approval_tier_target` aplikasi) sebelum dokumentasi versi aplikasi dapat dipublikasikan ke seluruh organisasi. Wewenang persetujuan di setiap tier bersifat **Strict Assignment** (terikat langsung pada pejabat yang ditunjuk pada aplikasi/proyek, tanpa bypass `SUPER_ADMIN` dan tanpa konfigurasi manual di Role Management).

## 2. Urutan Tingkatan Persetujuan (Sequential Approval Tiers)
Alur peninjauan dilakukan secara berurutan:
1. **Pengajuan Review (`Submit for Review`)**:
   - Setelah melengkapi seluruh 10 seksi versi `DRAFT` (dan seluruh pejabat pada rantai persetujuan hingga `approval_tier_target` sudah ditugaskan di proyek/aplikasi), **PIC Utama**, **anggota pengembang aplikasi (`user_applications`)**, **Team Leader**, atau **Super Admin** dapat mengklik tombol **"Ajukan Review"** (*Submit for Review*).
   - Status versi berubah dari `DRAFT` menjadi `IN_REVIEW` (submit **tidak** otomatis menyetujui Tier 1 PIC). Notifikasi langsung dikirimkan kepada **PIC Utama** (Tier 1).
2. **Tier 1 — PIC Utama (`app.pic_id`)**:
   - PIC Utama aplikasi memeriksa kesiapan keseluruhan dokumentasi sebelum meneruskannya ke pimpinan proyek.
3. **Tier 2 — Team Leader (`project.team_leader_id`)**:
   - Team Leader proyek bertugas memeriksa kelengkapan teknis, konsistensi API, arsitektur, dan fitur aplikasi.
4. **Tier 3 — Manager (`project.manager_id`)**:
   - Manager yang ditunjuk pada proyek meninjau aspek keselarasan proses bisnis, alokasi tim, dan standar integrasi sistem.
5. **Tier 4 — Vice President / VP (`project.vp_id`)**:
   - VP yang ditunjuk pada proyek memberikan peninjauan akhir dan otorisasi strategis level eksekutif.

> [!NOTE]
> Jika target approval aplikasi (`approval_tier_target`) diset lebih rendah dari VP (misal `TEAM_LEADER` atau `MANAGER`), maka begitu tier target tersebut menyetujui, versi **langsung otomatis berstatus `PUBLISHED`**.

## 3. Tata Cara Menyetujui Pengajuan (Approve)
Menu **Approval Inbox** (`/approvals`) selalu tersedia di bilah navigasi samping bagi seluruh pengguna yang login, dan daftar antreannya otomatis menyesuaikan penugasan masing-masing:
1. Masuk ke menu **"Approval Inbox"** (`/approvals`) pada bilah navigasi samping.
2. Buka tab **"Menunggu Persetujuan Saya"** (giliran Anda saat ini) atau tab **"Terkait Saya"** untuk memantau pengajuan yang melibatkan Anda pada rantai approval *(khusus Super Admin, tab kedua menampilkan seluruh pengajuan `IN_REVIEW` secara read-only untuk pemantauan)*.
3. Klik pada baris pengajuan atau buka tab **Approval** di halaman detail aplikasi untuk memeriksa seluruh isi 10 seksi, diagram arsitektur, dan dokumen pendukung.
4. Klik tombol **"Setujui"** (Approve) — tombol ini hanya aktif bagi pejabat yang ditugaskan tepat pada tier yang sedang menunggu (`app.pic_id`, `project.team_leader_id`, `project.manager_id`, atau `project.vp_id`).
5. Pada jendela dialog konfirmasi:
   - Tuliskan catatan persetujuan (opsional).
   - Klik konfirmasi persetujuan.
6. **Mekanisme Otomatis Backend**:
   - Sistem menyimpan catatan persetujuan dengan status `APPROVED`.
   - Sistem membubuhkan tanda tangan digital **HMAC-SHA256** dan hash snapshot Canonical JSON untuk menjamin bukti audit bahwa konten tidak mengalami perubahan setelah Anda setujui.
   - Jika masih ada tingkatan approver berikutnya, sistem secara otomatis mengaktifkan giliran review untuk tingkatan selanjutnya dan mengirimkan notifikasi real-time via SSE hanya kepada pejabat yang ditugaskan pada tier berikutnya.
   - Jika Anda adalah approver pada tier target terakhir (`approval_tier_target`), sistem mengeksekusi **Transisi Publikasi Otomatis (Auto-Publish)**.

## 4. Transisi Publikasi Otomatis (Auto-Publish Transition)
Ketika approver pada tier target terakhir menyetujui pengajuan versi:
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
