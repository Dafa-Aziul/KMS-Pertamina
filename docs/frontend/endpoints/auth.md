# Endpoints · Auth (`/api/v1/auth`)

Modul autentikasi berbasis **HttpOnly Cookie (`kms_token`)**. Semua request dari frontend wajib menyertakan `credentials: 'include'`. Lihat panduan setup di [00-api-client-setup.md](../00-api-client-setup.md) dan alur sesi di [flows/01-auth-session.md](../flows/01-auth-session.md).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `POST` | `/auth/login` | Publik (Guest) | Login email & password, set HttpOnly cookie `kms_token`, kembalikan profil + daftar `permissions` |
| `POST` | `/auth/logout` | `authGuard` | Hapus cookie `kms_token` dan akhiri sesi |
| `GET` | `/auth/me` | `authGuard` | Ambil profil user yang sedang login beserta daftar `permissions` terbaru dari memori |

---

### `POST /auth/login` — Login Pengguna

- **Tujuan:** Memvalidasi kredensial email & password, membuat sesi JWT di HttpOnly cookie `kms_token` (berlaku 24 jam), dan mengembalikan data user beserta array `permissions` untuk inisialisasi UI.
- **Auth/Guard:** Publik (tidak perlu cookie).
- **Content-Type:** `application/json`

#### Request Body

| Field | Tipe | Wajib? | Aturan Validasi |
|---|---|---|---|
| `email` | `string` | Ya | Format email valid, otomatis di-`trim()` dan `toLowerCase()` |
| `password` | `string` | Ya | Minimal 6 karakter |

#### Contoh Request

```json
{
  "email": "superadmin@pertamina.com",
  "password": "Password123!"
}
```

#### Contoh Response Sukses (`200 OK`)

Set-Cookie header otomatis dikirim oleh server:
`Set-Cookie: kms_token=<jwt>; Path=/; HttpOnly; Max-Age=86400; SameSite=Lax` (atau `Strict; Secure` di production).

```json
{
  "success": true,
  "message": "Autentikasi berhasil. Sesi cookie telah dibuat.",
  "data": {
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Budi Santoso",
      "email": "superadmin@pertamina.com",
      "role": "ROLE_SUPER_ADMIN",
      "role_name": "Super Administrator",
      "division": "IT Digital & Enterprise Architecture",
      "job_title": "Head of Enterprise Architecture",
      "status": "ACTIVE",
      "is_active": true
    },
    "permissions": ["*"]
  }
}
```

> [!NOTE]
> - Untuk `ROLE_SUPER_ADMIN`, `permissions` berisi `["*"]` (wildcard penuh).
> - Untuk role lain (mis. `ROLE_DEVELOPER`, `ROLE_MANAGER`, `ROLE_INTERN`), `permissions` berisi array kode permission eksplisit seperti `["APPLICATION_VIEW", "DOC_SECTION_ABOUT_EDIT"]`. Khusus aksi level aplikasi yang berkaitan dengan jabatan PIC & Anggota (seperti `can_submit_version`, `can_create_version`, `can_manage_members`), gunakan objek `app.user_access` dari `GET /applications/:appId`. Untuk aksi approval di `/approvals`, wewenang dicek secara strict dari assignment (`pic_id`, `team_leader_id`, `manager_id`, `vp_id`) tanpa permission `APPROVAL_ACTION_*`.

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `401` | `INVALID_CREDENTIALS` | Email tidak ditemukan atau password salah |
| `403` | `ACCOUNT_DEACTIVATED` | User berstatus `INACTIVE` (dinonaktifkan oleh Admin) |
| `422` | `VALIDATION_ERROR` | Format email tidak valid atau password < 6 karakter |

#### Catatan Frontend
- **Jangan** mencari field `token` di dalam `data` — token hanya dikirim via HttpOnly cookie `kms_token`.
- Simpan `data.user` dan `data.permissions` di state global (Zustand / Redux / Context), lalu buka koneksi SSE `GET /notifications/stream`.

---

### `POST /auth/logout` — Logout Pengguna

- **Tujuan:** Menghapus HttpOnly cookie `kms_token` dari browser.
- **Auth/Guard:** `authGuard`
- **Path params / Query / Body:** Tidak ada.

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Sesi pengguna berhasil diakhiri.",
  "data": null
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `401` | `UNAUTHORIZED` | Cookie `kms_token` tidak dikirim |
| `401` | `INVALID_TOKEN` | Cookie sudah kedaluwarsa / tidak valid |

#### Catatan Frontend
- Sebelum atau sesudah memanggil `/auth/logout`, **tutup koneksi `EventSource` SSE** (`/notifications/stream`) dan bersihkan state auth di frontend.
- Kalau `/auth/logout` mengembalikan `401`, tetap arahkan user ke halaman `/login`.

---

### `GET /auth/me` — Ambil Profil & Permission Sesi Aktif

- **Tujuan:** Mengambil profil user terbaru dari database beserta array `permissions` dari `PermissionCache` saat aplikasi di-refresh (F5) atau ketika role permission baru saja diubah.
- **Auth/Guard:** `authGuard`
- **Path params / Query / Body:** Tidak ada.

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Profil sesi pengguna berhasil diambil.",
  "data": {
    "user": {
      "id": "a8098c1a-f86e-11da-bd1a-00112444be1e",
      "name": "Andi Pratama",
      "email": "pic.dev@pertamina.com",
      "role": "ROLE_DEVELOPER",
      "role_name": "Developer / Pegawai Teknis",
      "division": "IT Digital",
      "job_title": "Senior Backend Engineer",
      "status": "ACTIVE",
      "is_active": true
    },
    "permissions": [
      "FUNCTION_VIEW",
      "PROJECT_VIEW",
      "APPLICATION_VIEW",
      "VERSION_VIEW",
      "APPROVAL_VIEW_LOGS",
      "APPROVAL_VERIFY_INTEGRITY",
      "DOC_SECTION_ABOUT_EDIT",
      "DOC_SECTION_INFO_EDIT",
      "DOC_SECTION_LINKS_EDIT",
      "DOC_SECTION_ROLES_EDIT",
      "DOC_SECTION_FEATURES_EDIT",
      "DOC_SECTION_ARCH_EDIT",
      "DOC_SECTION_TECH_EDIT",
      "DOC_SECTION_HISTORY_EDIT",
      "DOC_SECTION_TEAM_EDIT",
      "DOC_SECTION_FILES_UPLOAD",
      "DOC_SECTION_FILES_DELETE"
    ]
  }
}
```

#### Error yang Mungkin

| HTTP | `error` | Kapan Terjadi |
|---|---|---|
| `401` | `UNAUTHORIZED` | Belum login / cookie tidak ada |
| `401` | `INVALID_TOKEN` | Cookie JWT kedaluwarsa / rusak |
| `403` | `ACCOUNT_DEACTIVATED` | Akun dinonaktifkan saat sedang memiliki sesi aktif (cookie otomatis di-clear oleh backend) |
| `404` | `USER_NOT_FOUND` | Akun user sudah dihapus dari database |

#### Catatan Frontend
- Panggil endpoint ini sekali saat aplikasi pertama kali mount.
- Jika Admin mengubah permission suatu role (`PUT /roles/:roleId/permissions`), memanggil ulang `GET /auth/me` langsung mengembalikan array `permissions` terbaru tanpa perlu relogin.
