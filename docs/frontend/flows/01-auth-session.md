# Flow 01 · Autentikasi & Siklus Sesi (HttpOnly Cookie)

## 1. Tujuan & Aktor
Mengelola proses login, persistensi sesi saat browser di-refresh (F5), penanganan sesi kedaluwarsa (`401`), penanganan pencabutan akses instan saat akun dinonaktifkan (`403 ACCOUNT_DEACTIVATED`), serta logout bersih.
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
        FE->>FE: Tutup SSE, reset AuthStore, redirect /login?reason=deactivated
    end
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

3. **Saat Logout (`POST /auth/logout`)**
   - Tutup koneksi `EventSource` SSE terlebih dahulu (`eventSource.close()`).
   - Panggil [POST `/auth/logout`](../endpoints/auth.md#post-authlogout--logout-pengguna).
   - Bersihkan `AuthStore` dan cache query (mis. `queryClient.clear()`), lalu arahkan ke `/login`.

## 5. Skenario Error & Edge Case di UI

| Skenario | Response Backend | Yang Harus Dilakukan Frontend |
|---|---|---|
| Email / password salah | `401 INVALID_CREDENTIALS` | Tampilkan alert merah di atas form login |
| Akun nonaktif mencoba login | `403 ACCOUNT_DEACTIVATED` | Tampilkan pesan bahwa akun telah dinonaktifkan, hubungi Admin |
| Akun dinonaktifkan saat sedang aktif memakai aplikasi | `403 ACCOUNT_DEACTIVATED` (cookie otomatis dihapus backend) | Interceptor global langsung menutup SSE, menghapus state, dan redirect ke `/login` |
| Cookie habis masa berlaku (lewat 24 jam) | `401 INVALID_TOKEN` | Interceptor global redirect ke `/login?expired=1` |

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

export async function logoutUser() {
  sseClient.disconnect();
  await api('/auth/logout', { method: 'POST' }).catch(() => null);
  authStore.clearSession();
  window.location.href = '/login';
}
```

## 7. Checklist Implementasi FE
- [ ] Semua panggilan `fetch` memakai `credentials: 'include'`.
- [ ] Guard route di sisi frontend memanggil `GET /auth/me` saat state auth masih kosong.
- [ ] Interceptor menangkap `401` dan `403 ACCOUNT_DEACTIVATED` untuk auto-logout.
- [ ] Koneksi SSE ditutup saat user logout.
