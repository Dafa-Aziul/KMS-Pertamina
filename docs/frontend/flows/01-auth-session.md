# Flow 01 · Autentikasi & Siklus Sesi (HttpOnly Cookie)

## 1. Tujuan & Aktor
Mengelola proses login, persistensi sesi saat browser di-refresh (F5), penggantian password (`PATCH /auth/change-password`), penanganan sesi kedaluwarsa (`401`), pencabutan akses/sesi instan saat akun dinonaktifkan (`403 ACCOUNT_DEACTIVATED`) atau hak akses/divisi/password diperbarui (`401 SESSION_INVALIDATED`), serta pembersihan state sesi bersih via `clearAllClientSessionState`.
- **Aktor:** Semua pengguna (Guest → Authenticated User).

## 2. Prasyarat
- API Client sudah dikonfigurasi dengan `credentials: 'include'` (lihat [00-api-client-setup.md](../00-api-client-setup.md)).
- Origin frontend sesuai dengan `CLIENT_URL` di `.env` backend.

## 3. Diagram Alur (Sequence Diagram)

```mermaid
sequenceDiagram
    actor U as User
    participant FE as Frontend App
    participant API as KMS Backend
    participant Cache as PermissionCache (RAM)

    U->>FE: Submit form Login (email, password)
    FE->>API: POST /api/v1/auth/login (credentials: include)
    API->>API: Cek status user === ACTIVE & bcrypt.compare
    API-->>FE: 200 OK + Set-Cookie: kms_token (HttpOnly, 1d)<br/>{ user, permissions }
    FE->>FE: Simpan user & permissions di AuthStore
    FE->>API: Buka EventSource GET /api/v1/notifications/stream

    Note over U,Cache: Saat User Refresh Halaman (F5)
    FE->>API: GET /api/v1/auth/me (Cookie kms_token otomatis terkirim)
    API->>Cache: isUserInactive(userId)? (0 ms)
    alt User masih ACTIVE
        API-->>FE: 200 OK { user, permissions }
        FE->>FE: Hydrate AuthStore & tampilkan halaman
    else User di-nonaktifkan Admin saat sedang login
        API-->>FE: 403 ACCOUNT_DEACTIVATED + Clear-Cookie: kms_token
        FE->>FE: clearAllClientSessionState(userId), redirect /login
    else Hak akses, divisi, atau password diperbarui
        API-->>FE: 401 SESSION_INVALIDATED + Clear-Cookie: kms_token
        FE->>FE: clearAllClientSessionState(userId), redirect /login
    end

    Note over U,Cache: Saat User Ganti Password (ChangePasswordModal.vue)
    U->>FE: Submit form Ganti Password (currentPassword, newPassword, confirmPassword)
    FE->>API: PATCH /api/v1/auth/change-password (credentials: include)
    API->>API: Validasi complexity (8-100, huruf besar/kecil, angka, simbol)<br/>+ bcrypt.hash + invalidateUserSession(userId)
    API-->>FE: 200 OK + Set-Cookie: kms_token baru<br/>(sesi perangkat lain otomatis terkena 401 SESSION_INVALIDATED)
```

## 4. Langkah demi Langkah

1. **Saat Login (`POST /auth/login`)**
   - Panggil [POST `/auth/login`](../endpoints/auth.md#post-authlogin--login-pengguna).
   - Simpan `data.user` dan `data.permissions` ke state global.
   - Jangan simpan token apa pun di `localStorage` / `sessionStorage`.
   - Inisialisasi koneksi SSE notifikasi ([Flow 10](./10-notifikasi-sse.md)).
   - Redirect ke `/dashboard`.

2. **Saat Aplikasi Pertama Kali Dibuka / Refresh (`GET /auth/me`)**
   - Tampilkan *loading skeleton* global sambil memanggil [GET `/auth/me`](../endpoints/auth.md#get-authme--ambil-profil--permission-sesi-aktif).
   - Jika `200 OK`, isi kembali `AuthStore` dengan `data.user` dan `data.permissions`.
   - Jika `401 UNAUTHORIZED` atau `401 INVALID_TOKEN`, arahkan ke `/login`.

3. **Saat Ganti Password (`PATCH /auth/change-password` — `ChangePasswordModal.vue`)**
   - Dibuka dari dropdown profil header (`frontend/app/components/auth/ChangePasswordModal.vue`).
   - Memanggil `useAuth().changePassword(currentPassword, newPassword, confirmPassword)` ke `PATCH /api/v1/auth/change-password`.
   - Aturan validasi (disinkronkan dengan `changePasswordSchema` backend):
     - `currentPassword` wajib diisi.
     - `newPassword` minimal 8–100 karakter, mengandung minimal 1 huruf besar, 1 huruf kecil, 1 angka, dan 1 karakter spesial, serta tidak boleh sama dengan password saat ini.
     - `confirmPassword` harus sama dengan `newPassword`.
   - Setelah sukses, backend memanggil `PermissionCache.invalidateUserSession(userId)` sehingga sesi lama di perangkat/tab lain langsung menerima `401 SESSION_INVALIDATED`, sementara browser saat ini menerima cookie `kms_token` baru agar tetap login.

4. **Saat Logout & Pembersihan State (`POST /auth/logout` + `clearAllClientSessionState`)**
   - Panggil `clearAllClientSessionState(currentUserId)` dari `frontend/app/composables/useSessionCleanup.ts` untuk membersihkan seluruh state klien secara konsisten:
     - Menutup koneksi `EventSource` SSE (`closeGlobalSse()`).
     - Membatalkan streaming & menghapus riwayat `sessionStorage` AI chat milik user (`resetGlobalAiChat(userId)`).
     - Menghentikan tour aktif (`destroyActiveTourInstance()`).
     - Mereset `useState` auth (`auth_user`, `auth_permissions`), notifikasi, pending approvals count, dropdown header, cache functions, breadcrumb override, dan memanggil `nuxtApp.$queryClient.clear()`.
   - Panggil [POST `/auth/logout`](../endpoints/auth.md#post-authlogout--logout-pengguna).
   - Panggil ulang `clearAllClientSessionState(currentUserId)` di blok `finally`, lalu arahkan ke `/login`.

## 5. Skenario Error & Edge Case di UI

| Skenario | Response Backend | Yang Harus Dilakukan Frontend |
|---|---|---|
| Email / password salah | `401 INVALID_CREDENTIALS` | Tampilkan alert merah di atas form login |
| Akun nonaktif mencoba login | `403 ACCOUNT_DEACTIVATED` | Tampilkan pesan bahwa akun telah dinonaktifkan, hubungi Admin |
| Akun dinonaktifkan saat sedang aktif memakai aplikasi | `403 ACCOUNT_DEACTIVATED` (cookie otomatis dihapus backend) | Interceptor global langsung menutup SSE, menghapus state, dan redirect ke `/login` |
| Password saat ini salah saat ganti password | `400 INVALID_CURRENT_PASSWORD` | Tampilkan pesan error di modal `ChangePasswordModal.vue` |
| Password baru sama dengan password saat ini | `400 SAME_PASSWORD` / `422 VALIDATION_ERROR` | Tampilkan pesan validasi inline pada kolom `newPassword` |
| Hak akses, divisi, atau password diubah (token lama) | `401 SESSION_INVALIDATED` (cookie otomatis dihapus backend) | Interceptor `useApi.ts` memanggil `clearAllClientSessionState(userId)`, tampilkan toast *"Sesi Berakhir"*, dan redirect ke `/login` |
| Cookie habis masa berlaku (lewat 24 jam) | `401 INVALID_TOKEN` | Interceptor `useApi.ts` memanggil `clearAllClientSessionState(userId)` dan redirect ke `/login` |

## 6. Contoh Kode (`fetch`)

```ts
import { api } from './api-client';

export async function loginUser(email: string, password: string) {
  const res = await api<{ user: AuthUser; permissions: string[] }>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  authStore.setSession(res.data.user, res.data.permissions);
  return res.data;
}

export async function bootstrapSession() {
  try {
    const res = await api<{ user: AuthUser; permissions: string[] }>('/auth/me');
    authStore.setSession(res.data.user, res.data.permissions);
    return res.data;
  } catch {
    authStore.clearSession();
    return null;
  }
}

export async function changeUserPassword(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
) {
  return await fetchApi('/auth/change-password', {
    method: 'PATCH',
    body: { currentPassword, newPassword, confirmPassword },
  });
}

export async function logoutUser(currentUserId?: string | null) {
  clearAllClientSessionState(currentUserId);
  try {
    await fetchApi('/auth/logout', { method: 'POST' });
  } finally {
    clearAllClientSessionState(currentUserId);
    navigateTo('/login', { replace: true });
  }
}
```

## 7. Checklist Implementasi FE
- [ ] Semua panggilan `fetch` memakai `credentials: 'include'`.
- [ ] Guard route di sisi frontend memanggil `GET /auth/me` saat state auth masih kosong.
- [ ] Interceptor menangkap `401` (`INVALID_TOKEN`, `SESSION_INVALIDATED`) dan `403 ACCOUNT_DEACTIVATED` untuk menjalankan `clearAllClientSessionState(userId)` dan redirect ke `/login`.
- [ ] Modal `ChangePasswordModal.vue` terhubung ke `PATCH /auth/change-password` dengan validasi kompleksitas 5 poin.
- [ ] Koneksi SSE, AI chat stream/sessionStorage, tour aktif, dan query cache dibersihkan melalui `clearAllClientSessionState()` saat logout maupun login ulang.
