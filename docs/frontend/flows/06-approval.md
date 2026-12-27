# Flow 06 · Mesin Persetujuan 4-Tier & Integritas Kriptografi

## 1. Tujuan & Aktor
Menjelaskan cara kerja alur persetujuan berjenjang sekuensial (**Sequential 4-Tier Approval Engine**), otorisasi approver per tier, pencatatan log jejak audit bertanda tangan kriptografi (**HMAC-SHA256 & Canonical JSON SHA-256**), serta transisi otomatis ke status **`PUBLISHED`** pada tier target.

- **Aktor & Urutan Tier (Hardcoded Strict Assignment & Strict Audit):**
  1. **Tier 1 (`PIC`)**: Disetujui secara eksplisit oleh user yang terpasang di `app.pic_id` (`POST /approvals/:versionId/action`). *Catatan: `POST .../submit` tidak lagi otomatis menyetujui Tier 1 PIC.*
  2. **Tier 2 (`PIC_PROJECT`)**: Disetujui secara eksplisit oleh user yang terpasang di `project.pic_project_id`.
  3. **Tier 3 (`MANAGER`)**: Disetujui secara eksplisit oleh user yang terpasang di `project.manager_id` (tanpa fallback manager divisi).
  4. **Tier 4 (`VP`)**: Disetujui secara eksplisit oleh user yang terpasang di `project.vp_id` (tanpa fallback VP divisi).
  *(Strict Audit: `ROLE_SUPER_ADMIN` tidak dapat mem-bypass aksi approve/reject kecuali ditugaskan langsung di slot terkait; Super Admin tetap dapat memantau seluruh dokumen `IN_REVIEW` secara read-only).*

## 2. Prasyarat & Penentuan Target Tier
- Target akhir persetujuan ditentukan pada level aplikasi: `app.approval_tier_target` (`PIC`, `PIC_PROJECT`, `MANAGER`, atau `VP`).
- Rantai approval berjalan **sekuensial**:
  - `PIC` $\rightarrow$ `PIC_PROJECT` $\rightarrow$ `MANAGER` $\rightarrow$ `VP`.
  - Jika `app.approval_tier_target === 'PIC_PROJECT'`, maka begitu Tier 2 menyetujui, versi **langsung otomatis PUBLISHED** tanpa perlu ke Manager/VP.

## 3. State Diagram & Sequence Diagram

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> IN_REVIEW: Submit (PIC / Member / PIC Project / Admin)\n+ Validasi 10 Section & Rantai Pejabat
    
    state IN_REVIEW {
        [*] --> Menunggu_Tier_1_PIC
        Menunggu_Tier_1_PIC --> Menunggu_Tier_2_PIC_PROJECT: PIC Approve (Target >= PIC_PROJECT)
        Menunggu_Tier_1_PIC --> Auto_Publish: PIC Approve (Target == PIC)
        Menunggu_Tier_2_PIC_PROJECT --> Menunggu_Tier_3_MGR: PIC Project Approve (Target >= MGR)
        Menunggu_Tier_2_PIC_PROJECT --> Auto_Publish: PIC Project Approve (Target == PIC_PROJECT)
        Menunggu_Tier_3_MGR --> Menunggu_Tier_4_VP: MGR Approve (Target == VP)
        Menunggu_Tier_3_MGR --> Auto_Publish: MGR Approve (Target == MGR)
        Menunggu_Tier_4_VP --> Auto_Publish: VP Approve
    }

    IN_REVIEW --> REJECTED: Reject di Tier mana pun (+ alasan wajib)
    REJECTED --> REJECTED: Revisi 10 Section oleh PIC / Member
    REJECTED --> IN_REVIEW: Resubmit (tanpa kembali ke DRAFT)
    Auto_Publish --> PUBLISHED: is_active = true & Versi lama dikunci
    PUBLISHED --> [*]
```

```mermaid
sequenceDiagram
    actor Approver as Approver Saat Ini (PIC / PIC Project / MGR / VP)
    participant FE as Frontend (Inbox / Review Modal)
    participant API as KMS Backend
    participant SSE as PIC & Stakeholders (SSE)

    FE->>API: GET /api/v1/approvals/pending?mode=my_turn
    API-->>FE: Daftar antrean yang can_act_now === true

    Approver->>FE: Klik "Setujui" (atau "Tolak" + isi alasan)
    FE->>API: POST /api/v1/approvals/:versionId/action<br/>{ action: "APPROVED", comments: "ACC" }
    
    API->>API: 1. Cek kecocokan assignment eksplisit tier aktif<br/>   (tanpa APPROVAL_ACTION_* & tanpa bypass Super Admin)<br/>2. Hitung SHA-256 + HMAC-SHA256 signature<br/>3. Catat approval_logs (ip, user_agent)<br/>4. Cek apakah ini tier final
    
    alt Jika Tier Final Tercapai
        API->>API: Ubah status -> PUBLISHED & is_active = true
        API-->>SSE: Push notifikasi VERSION_PUBLISHED
    else Jika Masih Ada Tier Berikutnya
        API->>API: Tetap IN_REVIEW (lanjut ke tier berikutnya)
        API-->>SSE: Push notifikasi VERSION_APPROVED ke PIC & APPROVAL_REQUIRED ke tier berikutnya
    else Jika Ditolak (REJECTED)
        API->>API: Ubah status -> REJECTED
        API-->>SSE: Push notifikasi VERSION_REJECTED ke PIC & kontributor
    end

    API-->>FE: 200 OK (detail eksekusi + log audit)
```

## 4. Langkah demi Langkah Implementasi UI

1. **Kotak Masuk Persetujuan (`GET /approvals/pending`)**
   - Menu **Approval Inbox** (`/approvals`) **selalu tampil** di Sidebar bagi seluruh user yang login.
   - Panggil `GET /approvals/pending?mode=my_turn` untuk tab **"Menunggu Persetujuan Saya"** (`can_act_now === true`), dan `GET /approvals/pending?mode=all_in_review` untuk tab **"Terkait Saya"** (atau monitor seluruh `IN_REVIEW` read-only bagi Super Admin).
   - Periksa field `approval_progress`:
     - `completed_tiers`: array tier yang sudah lolos (misal `["PIC"]`).
     - `current_pending_tier`: tier yang sedang berjalan (misal `"PIC_PROJECT"`).
     - `can_act_now`: boolean penentu apakah tombol **Approve** dan **Reject** aktif.

2. **Form Konfirmasi Aksi & Silent Pre-Approval Tamper Check (`AppApprovalActionModal.vue` + `useApprovalIntegrityCheck.ts`)**
   - Jika **Approve** pada **Tier 2+ (`PIC_PROJECT`, `MANAGER`, `VP`)**, frontend otomatis menjalankan pengecekan integritas diam-diam sebelum approver menekan konfirmasi:
     `GET /api/v1/approvals/:versionId/verify?notify=false` melalui composable `frontend/app/composables/useApprovalIntegrityCheck.ts`.
   - Jika `is_verified === false`, peringatan **`tamperWarning`** langsung tampil (menunjukkan status `snapshotMatch` & `allFilesIntact`) dan tombol **Setujui** dinonaktifkan sehingga approver hanya dapat menolak versi atau memeriksa tab Audit Kriptografi. *(Jika user tidak memiliki izin `APPROVAL_VERIFY_INTEGRITY` / `403`, guard otoritatif backend tetap berjalan saat submit aksi).*
   - Jika aksi `POST /approvals/:versionId/action` mengembalikan error code **`TAMPER_DETECTED`**, helper `setTamperWarningFromError(err)` menangkap error tersebut dan menampilkan peringatan yang sama.
   - Input `comments` opsional untuk **Approve**, dan **wajib diisi minimal 5 karakter** untuk **Reject**.

3. **Verifikasi Integritas Kriptografi (`GET /approvals/:versionId/verify`)**
   - Pada halaman detail versi atau riwayat audit, sediakan tombol **"Verifikasi Keaslian Dokumen (Audit)"**.
   - Endpoint ini membandingkan snapshot dokumen database dan berkas fisik dengan tanda tangan kriptografi pada log approval.
   - Tampilkan badge hijau **"INTEGRITY VALID"** jika `is_verified: true`, atau alert merah peringatan **"TAMPER DETECTED"** jika ada data/file yang dimodifikasi secara ilegal di luar aplikasi.

## 5. Skenario Error & Edge Case di UI

| Skenario | Error Code | Penanganan di UI |
|---|---|---|
| User menekan tombol Approve padahal bukan pejabat yang ditugaskan pada tier tersebut | `403 FORBIDDEN_RESOURCE` | Sembunyikan atau disable tombol aksi jika `approval_progress.can_act_now === false` atau user ID tidak cocok dengan `pic_id` / `pic_project_id` / `manager_id` / `vp_id` |
| Snapshot DB atau berkas fisik berubah sejak approval tier sebelumnya | `TAMPER_DETECTED` (atau `is_verified: false` pada silent check) | Tampilkan banner peringatan `tamperWarning` via `useApprovalIntegrityCheck.ts`, disable tombol **Approve**, dan arahkan approver untuk menolak revisi atau cek tab Verifikasi |
| Menolak dokumen tanpa menyertakan alasan | `422 VALIDATION_ERROR` | Tampilkan validasi merah pada textarea komentar jika aksi `REJECTED` |
| Versi sudah selesai diapprove oleh orang lain sebelum user menekan tombol | `400 ALL_TIERS_ALREADY_APPROVED` atau `422 INVALID_VERSION_STATE` | Refresh daftar inbox dan tampilkan notifikasi toast bahwa status versi telah diperbarui |

## 6. Contoh Kode (`fetch`)

```ts
// 1. Ambil antrean pending giliran saya
export async function getMyPendingApprovals() {
  const res = await api('/approvals/pending?mode=my_turn');
  return res.data;
}

// 2. Eksekusi tindakan persetujuan
export async function executeApprovalAction(
  versionId: string,
  action: 'APPROVED' | 'REJECTED',
  comments?: string
) {
  const res = await api(`/approvals/${versionId}/action`, {
    method: 'POST',
    body: { action, comments },
  });
  return res.data;
}

// 3. Verifikasi keaslian kriptografi
export async function verifyVersionIntegrity(versionId: string) {
  const res = await api(`/approvals/${versionId}/verify`);
  return res.data;
}
```

## 7. Checklist Implementasi FE
- [ ] Di tab *"Menunggu Persetujuan Saya"*, gunakan `?mode=my_turn`.
- [ ] Tampilkan stepper progres visual berdasarkan `completed_tiers`, `current_pending_tier`, dan `approval_tier_target`.
- [ ] Validasi textarea alasan wajib minimal 5 karakter saat user memilih opsi `REJECTED`.
- [ ] Jalankan silent pre-approval tamper check (`GET /approvals/:versionId/verify?notify=false` via `useApprovalIntegrityCheck.ts`) untuk Tier 2+ dan tangani error `TAMPER_DETECTED`.
- [ ] Tampilkan hasil verifikasi SHA-256 / HMAC pada modal audit integritas.
