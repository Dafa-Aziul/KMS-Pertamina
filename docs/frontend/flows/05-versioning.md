# Flow 05 · Siklus Versi, Single Pipeline, & Deep-Cloning (`addVersion`)

## 1. Tujuan & Aktor
Mengatur siklus hidup versi dokumentasi aplikasi (`DRAFT`, `IN_REVIEW`, `PUBLISHED`, `REJECTED`), aturan **Immutability** pada versi yang sudah dipublikasikan, aturan **Single Pipeline**, serta cara membuat versi baru menggunakan **Deep-Cloning (`addVersion`)**.

- **Aktor:**
  - **PIC Lead Developer (`app.pic_id`) & Kolaborator Tim**: Membuat versi baru (`addVersion`) dan mengedit 10 section dokumentasi.
  - **Pengaju Versi (`can_submit_version`)**: `ROLE_SUPER_ADMIN`, **PIC Utama** (`app.pic_id`), **PIC Project** (`project.pic_project_id`), atau **Anggota Aplikasi** (`isMember` di `user_applications`). *(Catatan: `submit` hanya mengubah status ke `IN_REVIEW` dan tidak otomatis menyetujui Tier 1 PIC).*

## 2. Aturan Emas Versioning KMS

1. **Strict Immutability (`PUBLISHED` = Read-Only Selamanya)**
   - Begitu suatu versi mencapai status `PUBLISHED`, seluruh 10 section dokumentasinya dikunci permanen dan versi tersebut tidak dapat dihapus.
   - Setiap usaha memanggil endpoint `POST`/`PUT`/`DELETE` section pada versi `IN_REVIEW` atau `PUBLISHED` akan ditolak dengan `422 IMMUTABLE_VERSION`.

2. **Single Pipeline (Maksimal 1 Versi Berjalan)**
   - Satu aplikasi hanya boleh memiliki **maksimal 1 versi yang sedang berjalan (`DRAFT` atau `IN_REVIEW`)** pada satu waktu.
   - Jika masih ada versi `DRAFT` atau `IN_REVIEW`, tombol **"Add New Version"** harus di-disable (backend akan menolak dengan `400 ACTIVE_DRAFT_EXISTS`).

3. **Deep-Cloning Otomatis dari Versi Aktif (`is_active: true`)**
   - Saat `POST /applications/:appId/versions` dipanggil, backend mencari versi yang saat ini memiliki `is_active: true` (versi `PUBLISHED` terakhir) dan menyalin seluruh 10 section dokumentasi + file fisik di disk ke versi `DRAFT` yang baru. User tidak perlu mengetik ulang dari nol.

4. **Perilaku Khusus Status `REJECTED`**
   - Ketika approver menolak versi yang sedang `IN_REVIEW`, statusnya berubah menjadi `REJECTED`.
   - Versi berstatus `REJECTED` **terbuka kembali untuk diedit** (`VersionHelper.verifyEditableVersion` mengizinkan edit pada `DRAFT` **dan** `REJECTED`!), serta **bisa langsung diajukan ulang (`POST .../submit`)** setelah diperbaiki tanpa harus membuat versi baru.

## 3. State Diagram Siklus Versi

```mermaid
stateDiagram-v2
    [*] --> DRAFT: POST /applications (Auto v1.0.0)\natau POST /versions (addVersion)
    DRAFT --> DRAFT: Edit 10 Section Dokumentasi
    DRAFT --> IN_REVIEW: POST /versions/:id/submit\n(oleh SUPER_ADMIN, PIC, PIC_PROJECT, atau isMember)
    DRAFT --> [*]: DELETE /versions/:id

    IN_REVIEW --> IN_REVIEW: POST /approvals/:id/action\n(APPROVED tier menengah)
    IN_REVIEW --> PUBLISHED: POST /approvals/:id/action\n(APPROVED tier akhir -> is_active = true)
    IN_REVIEW --> REJECTED: POST /approvals/:id/action\n(REJECTED oleh Tier 1/2/3/4)

    REJECTED --> REJECTED: Edit / Revisi 10 Section Dokumentasi
    REJECTED --> IN_REVIEW: POST /versions/:id/submit\n(Resubmit oleh SUPER_ADMIN, PIC, PIC_PROJECT, atau isMember)
    REJECTED --> [*]: DELETE /versions/:id
```

## 4. Matriks State UI per Status Versi

Gunakan tabel ini untuk menentukan tombol dan mode form yang ditampilkan di halaman Detail Versi:

| Elemen UI / Aksi | `DRAFT` | `REJECTED` | `IN_REVIEW` | `PUBLISHED` |
|---|---|---|---|---|
| **Mode 10 Section Dokumentasi** | **Editable** (sesuai permission `DOC_SECTION_*_EDIT`) | **Editable** (revisi setelah ditolak) | **Read-Only** (Terkunci) | **Read-Only Permanen** |
| **Tombol "Submit for Review"** | **Aktif** (`app.user_access.can_submit_version`: `SUPER_ADMIN`, `PIC`, `PIC_PROJECT`, `isMember`) | **Aktif** (label: *"Resubmit for Review"*) | Sembunyikan | Sembunyikan |
| **Tombol "Delete Version"** | **Aktif** (`can('VERSION_DELETE')`) | **Aktif** (`can('VERSION_DELETE')`) | Disable (`400 VERSION_IN_REVIEW`) | Sembunyikan (`400 CANNOT_DELETE_PUBLISHED_VERSION`) |
| **Panel Approval Action (Approve / Reject)** | Sembunyikan | Tampilkan banner alasan penolakan terakhir | **Tampil** untuk Approver yang sedang gilirannya | Sembunyikan (tampilkan badge *Verified & Published*) |
| **Tombol "Add New Version" (di level Aplikasi)** | **Disable** (masih ada `DRAFT` aktif) | **Aktif** (boleh buat versi baru atau lanjut revisi versi `REJECTED` ini) | **Disable** (masih ada `IN_REVIEW` aktif) | **Aktif** (`can('VERSION_CREATE')`) |

## 5. Langkah demi Langkah: Membuat & Mengajukan Versi Baru

```mermaid
sequenceDiagram
    actor PIC as PIC Lead Developer
    participant FE as Frontend
    participant API as KMS Backend

    PIC->>FE: Klik "Add New Version" (isi SemVer 1.1.0 & change_note)
    FE->>API: POST /api/v1/applications/:appId/versions<br/>{ version_number: "1.1.0", change_note: "..." }
    API->>API: Deep-clone 10 section + copy file fisik dari versi is_active
    API-->>FE: 201 Created (newVersion.id, status: DRAFT)

    FE->>FE: Redirect ke /applications/:appId?version_id=:newVersionId
    PIC->>FE: Edit section yang berubah pada v1.1.0
    PIC->>FE: Klik "Submit for Review"
    FE->>API: POST /api/v1/applications/:appId/versions/:newVersionId/submit<br/>{ comments: "Siap direview" }
    API->>API: Validasi 10 Section + Kelengkapan Rantai Pejabat<br/>Ubah status -> IN_REVIEW (Menunggu Tier 1 PIC)
    API-->>FE: 200 OK (status: IN_REVIEW)
```

## 6. Contoh Kode (`fetch`)

```ts
// 1. Buat versi DRAFT baru (Deep-Cloning)
export async function createNewVersion(appId: string, versionNumber: string, changeNote: string) {
  const res = await api(`/applications/${appId}/versions`, {
    method: 'POST',
    body: {
      version_number: versionNumber, // wajib format X.Y.Z, misal "1.1.0"
      change_note: changeNote,       // minimal 5 karakter
    },
  });
  return res.data;
}

// 2. Submit versi DRAFT / REJECTED ke tahap Review (SUPER_ADMIN, PIC, PIC_PROJECT, atau isMember)
export async function submitVersionForReview(appId: string, versionId: string, comments?: string) {
  const res = await api(`/applications/${appId}/versions/${versionId}/submit`, {
    method: 'POST',
    body: { comments },
  });
  return res.data;
}

// 3. Bandingkan dua versi (Version Compare / Diff)
export async function compareVersions(appId: string, baseVersionId: string, targetVersionId: string) {
  const res = await api(
    `/applications/${appId}/versions/compare?base=${encodeURIComponent(baseVersionId)}&target=${encodeURIComponent(targetVersionId)}`
  );
  return res.data;
}
```

## 7. Alur Bandingkan Versi (`Version Compare` & `VersionDiffBanner.vue`)
- Di halaman `/applications/:appId`, pengguna dapat memilih versi pembanding (`compareVersionId`) terhadap versi aktif (`selectedVersionId`).
- Frontend memanggil `GET /api/v1/applications/:appId/versions/compare?base=<baseVersionId>&target=<targetVersionId>`.
- Komponen `frontend/app/components/sections/VersionDiffBanner.vue` menampilkan:
  - Ringkasan total perubahan (`+Baru`, `~Diubah`, `-Dihapus`) beserta tombol lompat cepat ke seksi yang berubah (*quick jump pills*).
  - Detail diff per field untuk seksi objek (`about`, `information`).
  - Detail diff per item (`ADDED`, `MODIFIED`, `REMOVED`) untuk seksi list (`links`, `roles` + `role_use_cases`, `features`, `architecture` + `architecture_diagrams`, `tech_stacks`, `history`, `team`, `documents`).
  - Jumlah perubahan per tab via badge pada navigasi 10 section (`summary.by_section[tabId]`).

## 8. Checklist Implementasi FE
- [ ] Validasi input `version_number` di form modal dengan regex `/^\d+\.\d+\.\d+$/` (contoh: `1.1.0`) dan `change_note` minimal 5 karakter.
- [ ] Cek apakah di `all_versions` ada versi berstatus `DRAFT` atau `IN_REVIEW`. Jika ada, disable tombol **"Add New Version"** dan beri link langsung menuju versi yang sedang berjalan tersebut.
- [ ] Tampilkan tombol **"Submit for Review"** jika `(version.status === 'DRAFT' || version.status === 'REJECTED') && app.user_access.can_submit_version`.
- [ ] Tampilkan pesan error `422 INCOMPLETE_APPROVAL_CHAIN` di dalam modal konfirmasi submit apabila masih ada pejabat (`PIC`, `PIC Project`, `Manager`, `VP`) pada proyek/aplikasi yang belum diisi.
