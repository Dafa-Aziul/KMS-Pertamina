# Flow 06 · Mesin Persetujuan 4-Tier & Integritas Kriptografi

## 1. Tujuan & Aktor
Menjelaskan cara kerja alur persetujuan berjenjang sekuensial (**Sequential 4-Tier Approval Engine**), otorisasi approver per tier, pencatatan log jejak audit bertanda tangan kriptografi (**HMAC-SHA256 & Canonical JSON SHA-256**), serta transisi otomatis ke status **`PUBLISHED`** pada tier target.

- **Aktor & Urutan Tier:**
  1. **Tier 1 (`PIC`)**: Diajukan & disetujui langsung oleh PIC Utama aplikasi (`POST .../submit`).
  2. **Tier 2 (`TEAM_LEADER`)**: Disetujui oleh Team Leader atau anggota proyek induk yang berwenang.
  3. **Tier 3 (`MANAGER`)**: Disetujui oleh Manager proyek atau Manager dari Divisi terkait.
  4. **Tier 4 (`VP`)**: Disetujui oleh Vice President proyek atau VP Divisi.
  *(Super Admin dapat mengambil tindakan di semua tier).*

## 2. Prasyarat & Penentuan Target Tier
- Target akhir persetujuan ditentukan pada level aplikasi: `app.approval_tier_target` (`PIC`, `TEAM_LEADER`, `MANAGER`, atau `VP`).
- Rantai approval berjalan **sekuensial**:
  - `PIC` $\rightarrow$ `TEAM_LEADER` $\rightarrow$ `MANAGER` $\rightarrow$ `VP`.
  - Jika `app.approval_tier_target === 'TEAM_LEADER'`, maka begitu Tier 2 menyetujui, versi **langsung otomatis PUBLISHED** tanpa perlu ke Manager/VP.

## 3. State Diagram & Sequence Diagram

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> IN_REVIEW: PIC Submit (Tier 1 APPROVED otomatis)
    
    state IN_REVIEW {
        [*] --> Menunggu_Tier_2
        Menunggu_Tier_2 --> Menunggu_Tier_3: TL Approve (Target >= MGR)
        Menunggu_Tier_2 --> Auto_Publish: TL Approve (Target == TL)
        Menunggu_Tier_3 --> Menunggu_Tier_4: MGR Approve (Target == VP)
        Menunggu_Tier_3 --> Auto_Publish: MGR Approve (Target == MGR)
        Menunggu_Tier_4 --> Auto_Publish: VP Approve
    }

    IN_REVIEW --> REJECTED: Reject di Tier mana pun (+ alasan wajib)
    REJECTED --> DRAFT: Revisi 10 Section oleh PIC
    DRAFT --> IN_REVIEW: PIC Resubmit
    Auto_Publish --> PUBLISHED: is_active = true & Versi lama dikunci
    PUBLISHED --> [*]
```

```mermaid
sequenceDiagram
    actor Approver as Approver Saat Ini (misal Team Leader)
    participant FE as Frontend (Inbox / Review Modal)
    participant API as KMS Backend
    participant SSE as PIC & Stakeholders (SSE)

    FE->>API: GET /api/v1/approvals/pending?mode=my_turn
    API-->>FE: Daftar antrean yang can_act_now === true

    Approver->>FE: Klik "Setujui" (atau "Tolak" + isi alasan)
    FE->>API: POST /api/v1/approvals/:versionId/action<br/>{ action: "APPROVED", comments: "ACC" }
    
    API->>API: 1. Cek permission APPROVAL_ACTION_*<br/>2. Cek wewenang struktural proyek<br/>3. Hitung SHA-256 + HMAC-SHA256 signature<br/>4. Catat approval_logs (ip, user_agent)<br/>5. Cek apakah ini tier final
    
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
   - Panggil `GET /approvals/pending?mode=my_turn` untuk menampilkan daftar versi yang membutuhkan tanda tangan user saat ini.
   - Periksa field `approval_progress`:
     - `completed_tiers`: array tier yang sudah lolos (misal `["PIC"]`).
     - `current_pending_tier`: tier yang sedang berjalan (misal `"TEAM_LEADER"`).
     - `can_act_now`: boolean penentu apakah tombol **Approve** dan **Reject** aktif.

2. **Form Konfirmasi Aksi (Modal Approve / Reject)**
   - Jika **Approve**: input `comments` opsional.
   - Jika **Reject**: input `comments` **wajib diisi minimal 5 karakter** (beri validasi di form sebelum tombol submit diklik).

3. **Verifikasi Integritas Kriptografi (`GET /approvals/:versionId/verify`)**
   - Pada halaman detail versi atau riwayat audit, sediakan tombol **"Verifikasi Keaslian Dokumen (Audit)"**.
   - Endpoint ini membandingkan snapshot dokumen database dan berkas fisik dengan tanda tangan kriptografi pada log approval.
   - Tampilkan badge hijau **"INTEGRITY VALID"** jika `is_verified: true`, atau alert merah peringatan **"TAMPER DETECTED"** jika ada data/file yang dimodifikasi secara ilegal di luar aplikasi.

## 5. Skenario Error & Edge Case di UI

| Skenario | Error Code | Penanganan di UI |
|---|---|---|
| User menekan tombol Approve padahal bukan gilirannya | `403 FORBIDDEN_TIER_PERMISSION` atau `403 FORBIDDEN_RESOURCE` | Sembunyikan atau disable tombol aksi jika `approval_progress.can_act_now === false` |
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
- [ ] Tampilkan hasil verifikasi SHA-256 / HMAC pada modal audit integritas.
