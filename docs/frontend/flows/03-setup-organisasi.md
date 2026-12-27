# Flow 03 · Setup Hierarki Organisasi (`Function` → `Project` → `Application`)

## 1. Tujuan & Aktor
Menjelaskan urutan pembuatan dan pengelolaan struktur inti KMS dari level Divisi (`Function`), Proyek (`Project`), hingga Aplikasi (`Application`), termasuk bagaimana frontend mengisi dropdown berjenjang dan mengunggah logo/banner.

- **Aktor:**
  - **Super Admin / VP**: Mengelola Divisi (`Function`), Proyek lintas divisi, dan Aplikasi.
  - **Manager**: Membuat & mengelola Proyek serta Aplikasi di dalam divisinya sendiri.
  - **PIC Project**: Mengelola Proyek yang dipimpinnya dan membuat Aplikasi di dalam proyek tersebut.
  - **PIC Lead Developer**: Mengelola Aplikasi yang ditugaskan kepadanya & mengisi versi `1.0.0` `DRAFT`.

## 2. Prasyarat
- Lihat dokumentasi endpoint terkait:
  - [endpoints/functions.md](../endpoints/functions.md)
  - [endpoints/projects.md](../endpoints/projects.md)
  - [endpoints/applications.md](../endpoints/applications.md)
  - [endpoints/users.md (`GET /users/options`)](../endpoints/users.md#get-usersoptions--opsi-dropdown-pengguna-aktif)

## 3. Diagram Urutan Pembuatan (Sequence Diagram)

```mermaid
sequenceDiagram
    actor Admin as Admin / Manager / PIC Project
    participant FE as Frontend
    participant API as KMS Backend

    Note over Admin,API: Tahap 1: Buat Divisi (Function)
    Admin->>FE: Buat Divisi baru
    FE->>API: POST /api/v1/functions { name, description }
    API-->>FE: 201 Created (function.id)

    Note over Admin,API: Tahap 2: Buat Proyek & Tetapkan Pejabat Approval
    FE->>API: GET /api/v1/users/options?function_id=...
    API-->>FE: Daftar kandidat PIC Project, Manager, VP
    Admin->>FE: Submit Form Proyek (+ Banner Opsional)
    FE->>API: POST /api/v1/projects (FormData: project_name, function_id, pic_project_id, manager_id, vp_id, image?)
    API-->>FE: 201 Created (project.id, image_url)

    Note over Admin,API: Tahap 3: Buat Aplikasi (Langsung Auto-Init Versi 1.0.0 DRAFT)
    Admin->>FE: Isi Form Aplikasi + Pilih File Icon
    FE->>API: POST /api/v1/applications (FormData: project_id, application_name, pic_id, icon, ...)
    API->>API: Transaksi Atomik:<br/>1. Simpan Application + Icon<br/>2. Assign pic_id ke user_applications<br/>3. Buat Versi 1.0.0 (DRAFT)
    API-->>FE: 201 Created (application.id)
    FE->>FE: Redirect ke halaman Detail Aplikasi / Editor Versi 1.0.0
```

## 4. Langkah demi Langkah di UI

1. **Form Create / Edit Project**
   - Ambil daftar divisi dari `GET /functions?limit=100`.
     - Jika user yang login adalah `ROLE_MANAGER`, kunci/pre-select `function_id` ke divisi milik Manager tersebut karena Manager hanya diizinkan membuat proyek di divisinya sendiri.
   - Ambil daftar kandidat pejabat dari `GET /users/options`:
     - Dropdown **PIC Project**: bisa difilter `?role_code=ROLE_PIC_PROJECT` (atau tampilkan semua user aktif).
     - Dropdown **Manager**: `?role_code=ROLE_MANAGER`.
     - Dropdown **VP**: `?role_code=ROLE_VP`.
   - **Penting untuk Approval Flow:** Ingatkan user di UI bahwa pejabat `pic_project`, `manager`, dan `vp` yang dipasang pada Proyek akan menjadi **Approver Tier 2, Tier 3, dan Tier 4** untuk seluruh aplikasi di dalam proyek tersebut.
   - **Unified Single-Request Upload:** `POST /projects` dan `PUT /projects/:projectId` sudah memasang middleware Multer (`uploadImage('project-image').single('image')`) langsung di route utama. Frontend cukup mengirim `FormData` berisi seluruh field teks **sekaligus file `image`** dalam **1 kali request** (atau JSON biasa bila tidak ada file gambar).
   - Format banner proyek yang diterima: **JPEG, PNG, WEBP** (maks. **10 MB**, tanpa `.svg`).

2. **Form Create Application (Mendukung Single-Request Multipart!)**
   - `POST /applications` dan `PUT /applications/:appId` memasang middleware Multer (`uploadImage('app-icon').single('icon')`) langsung di route utama (JPEG, PNG, WEBP, maks. 10 MB).
   - Artinya frontend bisa langsung mengirim `FormData` berisi field teks (`project_id`, `application_name`, `application_type`, `pic_id`, `approval_tier_target`, `development_status`, `description`) **sekaligus file `icon`** dalam satu kali request `POST /applications`.
   - Jika user tidak memilih file ikon, frontend boleh mengirim `FormData` tanpa `icon` atau mengirim JSON biasa.

3. **Setelah Aplikasi Berhasil Dibuat**
   - Backend otomatis membuat versi **`1.0.0`** berstatus **`DRAFT`**.
   - Arahkan user ke halaman Detail Aplikasi (`GET /applications/:appId`), di mana `data.all_versions[0]` adalah versi `1.0.0` `DRAFT` yang siap diisi dokumentasinya.

## 5. Skenario Error & Edge Case di UI

| Skenario | Error Code | Penanganan di UI |
|---|---|---|
| Menghapus Divisi yang masih punya Proyek / User | `400 FUNCTION_HAS_DEPENDENCIES` | Disable tombol Delete jika `projects_count > 0 \|\| users_count > 0` |
| Menghapus Proyek yang masih punya Aplikasi | `400 PROJECT_HAS_APPLICATIONS` | Disable tombol Delete jika `applications_count > 0` |
| Menghapus Aplikasi yang sudah punya versi `PUBLISHED` | `400 APPLICATION_HAS_PUBLISHED_VERSIONS` | Sembunyikan tombol Delete jika sudah ada versi `PUBLISHED` |
| Manager membuat proyek/aplikasi di divisi lain | `403 FORBIDDEN_RESOURCE` | Otomatis pilih & kunci dropdown Divisi sesuai divisi Manager |

## 6. Contoh Kode (`fetch` dengan `FormData` untuk Create Application)

```ts
export async function createApplicationWithIcon(payload: {
  project_id: string;
  application_name: string;
  application_type: 'WEB_APPLICATION' | 'MOBILE_APPLICATION' | 'BACKEND_SERVICE' | 'INTEGRATION_SYSTEM';
  pic_id: string;
  approval_tier_target?: 'PIC' | 'PIC_PROJECT' | 'MANAGER' | 'VP';
  development_status?: 'DEVELOPMENT' | 'PRODUCTION' | 'MAINTENANCE' | 'DEPRECATED';
  description?: string;
  iconFile?: File | null;
}) {
  const form = new FormData();
  form.append('project_id', payload.project_id);
  form.append('application_name', payload.application_name);
  form.append('application_type', payload.application_type);
  form.append('pic_id', payload.pic_id);
  if (payload.approval_tier_target) form.append('approval_tier_target', payload.approval_tier_target);
  if (payload.development_status) form.append('development_status', payload.development_status);
  if (payload.description) form.append('description', payload.description);
  if (payload.iconFile) form.append('icon', payload.iconFile);

  const res = await api('/applications', {
    method: 'POST',
    form, // Jangan set header Content-Type manual!
  });
  return res.data;
}
```

## 7. Checklist Implementasi FE
- [ ] Gunakan `GET /users/options` untuk semua dropdown pemilihan PIC, PIC Project, Manager, dan VP.
- [ ] Untuk Create/Update Project + Banner: cukup 1 kali panggil `POST /projects` atau `PUT /projects/:projectId` dengan `FormData` (field file bernama `image`, format JPEG/PNG/WEBP maks. 10 MB).
- [ ] Untuk Create/Update Application + Icon: cukup 1 kali panggil `POST /applications` atau `PUT /applications/:appId` dengan `FormData` (field file bernama `icon`, format JPEG/PNG/WEBP maks. 10 MB).
