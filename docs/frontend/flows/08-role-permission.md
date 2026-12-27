# Flow 08 · Manajemen Role & Permission Dinamis

## 1. Tujuan & Aktor
Memungkinkan Super Admin (atau role dengan permission `ROLE_*`) membuat role baru secara dinamis (contoh: `ROLE_INTERN`, `ROLE_AUDITOR`, `ROLE_QA`) dan mengatur matriks **39 kode permission aktif** tanpa mengubah kode maupun me-restart server. *(Catatan: 4 aksi approval berjenjang `PIC -> PIC_PROJECT -> MANAGER -> VP` di-hardcode berdasarkan assignment eksplisit, tidak diatur di Role Management).*

## 2. Prasyarat
- User memiliki permission `ROLE_VIEW`, `ROLE_CREATE`, `ROLE_UPDATE`, `ROLE_UPDATE_PERMISSIONS`, dan/atau `ROLE_DELETE`.
- Lihat detail endpoint di [endpoints/roles.md](../endpoints/roles.md).

## 3. Diagram Alur Pembuatan & Perubahan Permission Role

```mermaid
sequenceDiagram
    actor Admin as Super Admin
    participant FE as Frontend (Halaman Roles)
    participant API as KMS Backend
    participant Cache as PermissionCache (RAM)

    FE->>API: GET /api/v1/roles/permissions & GET /api/v1/roles
    API-->>FE: Katalog 39 kode permission aktif (grouped_by_module) + daftar Role

    Admin->>FE: Centang/uncentang checkbox permission lalu klik Save
    FE->>API: PUT /api/v1/roles/:roleId/permissions<br/>{ permission_codes: [...] }
    API->>API: prisma.$transaction (deleteMany + createMany role_permissions)
    API->>Cache: PermissionCache.refresh() (post-commit)
    API-->>FE: 200 OK (RoleDto terbaru)
```

## 4. Langkah demi Langkah

1. **Load Halaman Role Management**
   - Panggil paralel:
     - [`GET /roles`](../endpoints/roles.md#get-roles--daftar-semua-role) untuk daftar role di panel kiri/tabel.
     - [`GET /roles/permissions`](../endpoints/roles.md#get-rolespermissions--katalog-master-permission) untuk merender grup modul & checkbox permission di panel kanan.

2. **Render Matriks Checkbox Permission**
   - Gunakan `data.grouped_by_module` dari `/roles/permissions` agar tampilan rapi per modul (`FUNCTION`, `PROJECT`, `APPLICATION`, `VERSION`, `APPROVAL`, `DOCUMENTATION`, `RBAC`).
   - Tandai checkbox sebagai checked jika `role.permission_codes.includes(perm.permission_code)`.
   - Khusus role `ROLE_SUPER_ADMIN`, tampilkan semua checkbox dalam keadaan **checked & disabled** (karena Super Admin selalu bypass semua permission di middleware).

3. **Simpan Perubahan Matriks Permission & Profil Role**
   - **Opsi A (All-in-One — Rekomendasi):** Jika form UI kamu menggabungkan edit nama role dan checklist permission dalam 1 form pop-up/halaman dengan 1 tombol *"Simpan"*, cukup panggil:
     `PUT /api/v1/roles/:roleId` dengan payload:
     ```json
     {
       "role_name": "Intern IT Developer",
       "description": "Mahasiswa magang divisi IT Digital",
       "permission_codes": ["FUNCTION_VIEW", "PROJECT_VIEW", "APPLICATION_VIEW", "VERSION_VIEW"]
     }
     ```
     Backend akan memperbarui profil role sekaligus matriks permissions secara atomik dalam 1 database transaction!
   - **Opsi B (Granular):** Jika UI kamu memisahkan tombol simpan info role dan tombol simpan permission:
     - Kirim nama/deskripsi ke [`PUT /roles/:roleId`](../endpoints/roles.md#put-rolesroleid--ubah-nama-deskripsi-danatau-permissions-role-unified-all-in-one).
     - Kirim array permission ke [`PUT /roles/:roleId/permissions`](../endpoints/roles.md#put-rolesroleidpermissions--update-matriks-permission-role).

4. **Buat Role Custom Baru**
   - Panggil [`POST /roles`](../endpoints/roles.md#post-roles--buat-role-custom-baru) dengan `role_name`, `role_code` (otomatis di-uppercase oleh backend), `description`, dan `permission_codes` awal.

5. **Hapus Role Custom**
   - Panggil [`DELETE /roles/:roleId`](../endpoints/roles.md#delete-rolesroleid--hapus-role-custom).
   - Tombol hapus hanya boleh aktif jika `!role.is_system && role.users_count === 0`.

## 5. Skenario Error & Edge Case di UI

| Skenario | Error Code | Penanganan di UI |
|---|---|---|
| Menghapus 5 role utama sistem (`is_system: true`) | `400 CANNOT_DELETE_SYSTEM_ROLE` | Sembunyikan tombol Delete untuk semua role yang `is_system === true` |
| Menghapus role yang masih dipakai user | `400 ROLE_IN_USE` | Disable tombol Delete jika `role.users_count > 0` dan beri tooltip *"Masih digunakan oleh X pengguna"* |
| Membuat role dengan `role_code` kembar | `409 ROLE_CODE_EXISTS` | Tampilkan error pada field `role_code` |
| Bagaimana dampak ke user yang sedang login saat permission role-nya diubah? | – | Untuk otorisasi di backend (`requirePermission`), efeknya **instan (0 ms)** pada request berikutnya. Untuk tampilan tombol/sidebar di browser user tersebut, akan ter-update saat ia me-refresh halaman atau memanggil `GET /auth/me`. |

## 6. Contoh Kode (`fetch`)

```ts
// Load katalog & daftar role sekaligus
const [catalogRes, rolesRes] = await Promise.all([
  api('/roles/permissions'),
  api('/roles')
]);

// Update permission suatu role
await api(`/roles/${selectedRoleId}/permissions`, {
  method: 'PUT',
  body: {
    permission_codes: [
      'FUNCTION_VIEW',
      'PROJECT_VIEW',
      'APPLICATION_VIEW',
      'VERSION_VIEW',
      'DOC_SECTION_ABOUT_EDIT',
      'DOC_SECTION_FEATURES_EDIT'
    ]
  }
});
```

## 7. Checklist Implementasi FE
- [ ] Gunakan `grouped_by_module` dari `GET /roles/permissions` untuk mengelompokkan checkbox + fitur *"Select All in Module"*.
- [ ] Kunci (disable) pengeditan permission & penghapusan pada `ROLE_SUPER_ADMIN`.
- [ ] Disable tombol hapus role jika `role.is_system || role.users_count > 0`.
