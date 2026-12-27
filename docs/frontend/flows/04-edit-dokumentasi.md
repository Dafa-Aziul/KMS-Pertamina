# Flow 04 · Mengelola & Mengedit 10 Section Dokumentasi Versi

## 1. Tujuan & Aktor
Memberikan panduan arsitektur UI/UX bagi frontend untuk membangun **Halaman Editor / Viewer 10 Section Dokumentasi** pada suatu versi aplikasi (`application_versions`).

- **Aktor:**
  - **PIC Lead Developer & Kolaborator Tim (termasuk `ROLE_INTERN`)**: Mengisi dan memperbarui 10 section selama versi berstatus `DRAFT` atau `REJECTED`.
  - **PIC Project, Manager, VP, & Viewer**: Membaca seluruh 10 section dalam mode *Read-Only*.

## 2. Tabel Ringkas 10 Section × Endpoint × Permission

Semua endpoint di bawah berada di bawah prefix `/api/v1/applications/:appId/versions/:versionId`:

| No | Nama Section | Tipe Data di `/sections` | Endpoint Simpan / Tambah | Endpoint Hapus Item | Permission Edit |
|---|---|---|---|---|---|
| – | **Bulk Load Semua Section** | Objek `sections` | `GET /sections` | – | `VERSION_VIEW` |
| **1** | **About** | Object atau `null` | `PUT /about` (atau `POST`) | – | `DOC_SECTION_ABOUT_EDIT` |
| **2** | **Information** | Object atau `null` | `PUT /information` (atau `POST`) | – | `DOC_SECTION_INFO_EDIT` |
| **3** | **Links** | Array | `POST /links` (1 item) atau `PUT /links` (`{ items }`) | `DELETE /links/:linkId` | `DOC_SECTION_LINKS_EDIT` |
| **4** | **Application Roles (+ Use Case Diagrams)** | Array (`roles`, `role_use_cases`) | `POST /roles` (1 item) atau `PUT /roles` (`{ items }`), `POST /role-usecases` (`FormData` field `files`, maks. 10) | `DELETE /roles/:roleId`, `DELETE /role-usecases/:attachmentId` | `DOC_SECTION_ROLES_EDIT` |
| **5** | **Features (+ Flows & Screens)** | Array bersarang | `POST /features`, `PUT /features/:featureId`, `POST /features/:featureId/flows`, `POST /features/:featureId/screens` | `DELETE /features/:featureId`, `DELETE .../flows/:flowId`, `DELETE .../screens/:screenId` | `DOC_SECTION_FEATURES_EDIT` |
| **6** | **Architecture Layers (+ Diagrams/ERD)** | Array (`architecture`, `architecture_diagrams`) | `POST /architecture` (1 item) atau `PUT /architecture` (`{ items }`), `POST /architecture-diagrams` (`FormData` field `files`, maks. 10) | `DELETE /architecture/:layerId`, `DELETE /architecture-diagrams/:diagramId` | `DOC_SECTION_ARCH_EDIT` |
| **7** | **Technology Stack** | Array | `POST /tech-stacks` (1 item) atau `PUT /tech-stacks` (`{ items }`) | `DELETE /tech-stacks/:techId` | `DOC_SECTION_TECH_EDIT` |
| **8** | **Development History** | Array | `POST /history` (1 item) atau `PUT /history` (`{ items }`) | `DELETE /history/:historyId` | `DOC_SECTION_HISTORY_EDIT` |
| **9** | **Team Developers** | Array | `POST /team` (1 item) atau `PUT /team` (`{ items }`) | `DELETE /team/:memberId` | `DOC_SECTION_TEAM_EDIT` |
| **10** | **Technical Documents** | Array | `POST /documents` (`FormData`) | `DELETE /documents/:docId` | `DOC_SECTION_FILES_UPLOAD` & `DOC_SECTION_FILES_DELETE` |

Detail request/response masing-masing section ada di:
- [endpoints/documentation-sections-1-5.md](../endpoints/documentation-sections-1-5.md)
- [endpoints/documentation-sections-6-10.md](../endpoints/documentation-sections-6-10.md)

## 3. Diagram Alur Halaman Dokumentasi

```mermaid
sequenceDiagram
    actor Dev as Developer / PIC
    participant FE as Frontend (Halaman Versi)
    participant API as KMS Backend

    FE->>API: GET /applications/:appId/versions/:versionId/sections
    API-->>FE: 200 OK { status, is_active, sections: { about, information, ..., documents } }
    FE->>FE: Cek isVersionEditable = (status === 'DRAFT' || status === 'REJECTED')

    Note over Dev,API: Urutan Penting untuk Section 4 (Roles) -> Section 5 (Features)
    Dev->>FE: Tambah Role Aplikasi di Tab 4 (mis. "Admin", "Employee")
    FE->>API: POST .../roles { role_name: "Employee", access_level: "Standard" }
    API-->>FE: 201 Created (role.id)

    Dev->>FE: Buat Fitur di Tab 5 + Pilih Role dari Tab 4
    FE->>API: POST .../features { feature_name: "Cuti Online", description: "...", role_ids: [role.id] }
    API-->>FE: 201 Created (feature.id)

    Dev->>FE: Upload Diagram Flow & Mockup Screen ke Fitur tersebut
    FE->>API: POST .../features/:featureId/flows (FormData: flow_name, flow_type, image)
    API-->>FE: 201 Created
    FE->>API: POST .../features/:featureId/screens (FormData: screen_name, image)
    API-->>FE: 201 Created
```

## 4. Strategi Implementasi di Frontend

1. **Satu Kali Fetch di Awal (`GET .../sections`)**
   - Saat user membuka halaman versi, cukup panggil `GET /applications/:appId/versions/:versionId/sections`.
   - Response sudah membawa semua data untuk ke-10 tab sekaligus sehingga perpindahan antar tab (Section 1 s/d 10) berlangsung instan (0 ms tanpa loading ulang).

2. **Logika Kapan Tombol Edit Muncul per Tab**
   - Buat variabel:
     ```ts
     const isVersionEditable = version.status === 'DRAFT' || version.status === 'REJECTED';
     const canEditTab = (permCode: string) => isVersionEditable && perm.can(permCode);
     ```
   - Dengan rumus ini, seorang `ROLE_INTERN` yang hanya diberi permission `DOC_SECTION_FEATURES_EDIT` dan `DOC_SECTION_FILES_UPLOAD` otomatis hanya melihat tombol Edit/Tambah pada Tab 5 (Features) dan Tab 10 (Documents), sementara Tab lainnya tampil dalam mode *Read-Only*.
   - Begitu versi diajukan ke review (`IN_REVIEW`) atau sudah `PUBLISHED`, `isVersionEditable` bernilai `false` sehingga seluruh 10 tab otomatis terkunci menjadi *Read-Only* untuk semua orang (termasuk Super Admin).

3. **Ketergantungan Section 4 (Roles) dan Section 5 (Features)**
   - Saat menambahkan atau mengedit **Feature** (Section 5), field `role_ids` membutuhkan UUID dari **Application Roles** (Section 4) pada versi yang sama (`sections.roles`).
   - Di UI form Feature, ambil opsi multi-select Role dari `sections.roles`. Jika `sections.roles` masih kosong, tampilkan petunjuk kecil: *"Belum ada Role Aplikasi. Tambahkan terlebih dahulu di Tab 4 (Roles) jika ingin memetakan hak akses fitur."*
   - Jika menggunakan fitur *Batch Save* (`PUT .../roles`) pada Section 4, **selalu sertakan `id`** untuk baris role yang sudah pernah tersimpan agar relasi `role_feature_access` ke Section 5 tidak terputus.

4. **Urutan Membuat Feature beserta Flows & Screens**
   - Karena endpoint `POST .../features/:featureId/flows` dan `/screens` membutuhkan `:featureId`, pembuatan fitur baru dilakukan dalam 2 tahap:
     1. Simpan metadata fitur dulu (`POST .../features`) → dapatkan `feature.id`.
     2. Di dalam kartu/detail fitur tersebut, user bisa menambahkan banyak *Flow Diagrams* dan *Screen Mockups*.

5. **Lampiran Use Case (Section 4) & Diagram Arsitektur/ERD (Section 6)**
   - **Section 4 (`RolesSection.vue`)**: Mendukung unggahan multi-berkas diagram Use Case lewat `POST .../role-usecases` (field `files`, maks. 10 file, PNG/JPG/WEBP/PDF, maks. 15 MB/file) serta daftar via `GET .../role-usecases` dan hapus via `DELETE .../role-usecases/:attachmentId`.
   - **Section 6 (`ArchitectureSection.vue`)**: Mendukung unggahan multi-berkas diagram (`ERD`, `SYSTEM_ARCHITECTURE`, `COMPONENT_INTEGRATION`, `OTHER`) lewat `POST .../architecture-diagrams` (field `files`, maks. 10 file, PNG/JPG/WEBP/PDF, maks. 15 MB/file) serta daftar via `GET .../architecture-diagrams` dan hapus via `DELETE .../architecture-diagrams/:diagramId`.

6. **Toggle Tampilan Card / Tabel (Section 2 & Section 6)**
   - `InformationSection.vue` (Section 2) dan `ArchitectureSection.vue` (Section 6) menyediakan sakelar tampilan **Card** <-> **Tabel** (`isTableView`, default `false`) agar data operasional/PREMCO dan layer arsitektur dapat dibaca sebagai kartu maupun tabel terstruktur.

7. **Integrasi Version Compare & Auto-Doc / SolDes**
   - **Bandingkan Versi**: Gunakan `VersionDiffBanner.vue` (`frontend/app/components/sections/VersionDiffBanner.vue`) yang terhubung ke `GET /applications/:appId/versions/compare?base=...&target=...` untuk menampilkan ringkasan perubahan field per section (`added`, `modified`, `removed`), termasuk item `role_use_cases` dan `architecture_diagrams` (lihat [Flow 05](./05-versioning.md)).
   - **Auto-Fill & Export**: Seluruh 10 seksi juga dapat diisi otomatis dari source code atau dokumen SolDes (`.docx`/`.pdf`), serta diekspor kembali menjadi SDD/UAT `.docx` PREMCO (lihat [Flow 14](./14-auto-doc-and-soldes.md)).

## 5. Contoh Kode (`fetch`)

```ts
// 1. Ambil seluruh 10 section sekaligus
export async function fetchAllSections(appId: string, versionId: string) {
  const res = await api(`/applications/${appId}/versions/${versionId}/sections`);
  return res.data;
}

// 2. Simpan Section 1 (About)
export async function saveAboutSection(
  appId: string,
  versionId: string,
  payload: { overview: string; objective: string; target_user: string }
) {
  const res = await api(`/applications/${appId}/versions/${versionId}/about`, {
    method: 'PUT',
    body: payload,
  });
  return res.data;
}

// 3. Upload Screen Mockup ke dalam sebuah Feature (Section 5)
export async function uploadFeatureScreen(
  appId: string,
  versionId: string,
  featureId: string,
  screenName: string,
  description: string,
  imageFile: File
) {
  const form = new FormData();
  form.append('screen_name', screenName);
  form.append('description', description);
  form.append('image', imageFile);

  const res = await api(
    `/applications/${appId}/versions/${versionId}/features/${featureId}/screens`,
    { method: 'POST', form }
  );
  return res.data;
}
```

## 6. Checklist Implementasi FE
- [ ] Load semua tab dengan satu panggilan `GET .../sections`.
- [ ] Kunci seluruh form/tombol edit jika `status === 'IN_REVIEW' || status === 'PUBLISHED'`.
- [ ] Saat menyimpan ulang daftar Section 4 (`PUT .../roles`), pertahankan field `id` milik role yang sudah ada.
- [ ] Gunakan `sections.roles` sebagai sumber dropdown `role_ids` pada form Feature (Section 5).
