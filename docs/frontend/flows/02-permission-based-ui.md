# Flow 02 · Bootstrap UI Berbasis Permission (Dynamic PBAC)

## 1. Tujuan & Aktor
Menentukan menu sidebar, halaman, tab, dan tombol aksi (Create / Edit / Delete / Approve / Upload) yang boleh tampil atau harus di-disable berdasarkan array `permissions` milik user yang sedang login — **bukan** dengan hardcode `if (user.role === 'ROLE_PIC')`.

## 2. Prasyarat
- User sudah login dan frontend sudah menyimpan `user` serta `permissions: string[]` dari `POST /auth/login` atau `GET /auth/me`.
- Lihat daftar lengkap 44 kode permission di [permissions-matrix.md](../permissions-matrix.md).

## 3. Diagram Alur Evaluasi Permission

```mermaid
flowchart TD
    A["Response /auth/login atau /auth/me"] --> B["permissions: string[]"]
    B --> C{"permissions.includes('*')?"}
    C -- "Ya (ROLE_SUPER_ADMIN)" --> D["can(code) selalu TRUE"]
    C -- "Tidak" --> E["can(code) = permissions.includes(code)"]
    D --> F["Render Sidebar, Tombol Aksi, Tab Section"]
    E --> F
```

## 4. Langkah demi Langkah

1. **Buat Helper `can(permissionCode)` di Frontend**
   - `ROLE_SUPER_ADMIN` menerima `permissions: ["*"]` dari backend.
   - Semua role lain menerima daftar eksplisit seperti `["APPLICATION_VIEW", "DOC_SECTION_ABOUT_EDIT", ...]`.
   - Helper `can()` harus mengecek `permissions.includes('*') || permissions.includes(code)`.

2. **Mapping Menu Sidebar**
   - **Dashboard**: Selalu tampil untuk semua user yang login.
   - **Functions (Divisi)**: Tampil jika `can('FUNCTION_VIEW')`.
   - **Projects**: Tampil jika `can('PROJECT_VIEW')`.
   - **Applications**: Tampil jika `can('APPLICATION_VIEW')`.
   - **Approvals & Audit**: Tampil jika `can('APPROVAL_VIEW_LOGS')` atau punya salah satu `APPROVAL_ACTION_*`.
   - **Users Management**: Tampil jika `can('USER_VIEW')`.
   - **Roles & Permissions**: Tampil jika `can('ROLE_VIEW')`.

3. **Mapping Tombol di Dalam Halaman**
   - Contoh di halaman Detail Versi Aplikasi:
     - Tombol **Add New Version**: `can('VERSION_CREATE')`
     - Tombol **Submit for Review**: `can('VERSION_SUBMIT')` **dan** `version.status === 'DRAFT'`
     - Tombol **Delete Draft**: `can('VERSION_DELETE')` **dan** `version.status === 'DRAFT'`
     - Tombol **Edit Section About**: `can('DOC_SECTION_ABOUT_EDIT')` **dan** `version.status === 'DRAFT'`

4. **Kapan Harus Refetch `GET /auth/me`?**
   - Saat Admin mengubah matriks permission di halaman Roles ([`PUT /roles/:roleId/permissions`](../endpoints/roles.md#put-rolesroleidpermissions--update-matriks-permission-role)), backend langsung meng-update `PermissionCache` di RAM.
   - Jika frontend memanggil `GET /auth/me`, response-nya langsung berisi `permissions` terbaru tanpa user harus logout-login ulang.

## 5. Skenario Error & Edge Case di UI

- **Punya Permission tapi `403 FORBIDDEN_RESOURCE`**:
  - Ingat bahwa backend punya **2 lapis otorisasi**:
    1. `requirePermission(code)` → Apakah role punya izin melakukan aksi tersebut?
    2. `requireResourceAccess('project' | 'application')` → Apakah proyek/aplikasi ini berada di divisi atau daftar penugasan user tersebut?
  - Karena endpoint list (`GET /projects`, `GET /applications`) sudah otomatis di-scope oleh backend sesuai penugasan user, user normalnya hanya melihat proyek/aplikasi yang memang boleh ia akses. Namun jika user membuka URL langsung via bookmark ke proyek divisi lain, backend akan mengembalikan `403 FORBIDDEN_RESOURCE`.

## 6. Contoh Kode Helper Permission (Framework-Agnostic)

```ts
export class PermissionChecker {
  private set: Set<string>;
  private isWildcard: boolean;

  constructor(permissions: string[] = []) {
    this.isWildcard = permissions.includes('*');
    this.set = new Set(permissions);
  }

  can(code: string): boolean {
    return this.isWildcard || this.set.has(code);
  }

  canAny(codes: string[]): boolean {
    return this.isWildcard || codes.some((c) => this.set.has(c));
  }

  canAll(codes: string[]): boolean {
    return this.isWildcard || codes.every((c) => this.set.has(c));
  }
}

// Contoh pemakaian:
// const perm = new PermissionChecker(authStore.permissions);
// const canEditAbout = perm.can('DOC_SECTION_ABOUT_EDIT') && version.status === 'DRAFT';
```

## 7. Checklist Implementasi FE
- [ ] Jangan pernah hardcode pengecekan `user.role === 'ROLE_...'` untuk menyembunyikan tombol CRUD; gunakan `can('PERMISSION_CODE')`.
- [ ] Tangani wildcard `["*"]` milik `ROLE_SUPER_ADMIN`.
- [ ] Untuk 10 section dokumentasi, kombinasikan `can('DOC_SECTION_..._EDIT')` dengan pengecekan `version.status === 'DRAFT'`.
