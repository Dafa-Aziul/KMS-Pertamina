# 00 · API Client Setup

Halaman ini wajib dibaca **sebelum** manggil endpoint apa pun. Isinya setup dasar supaya cookie auth, CORS, dan error handling jalan dengan benar.

## 1. Base URL

| Item | Nilai |
|---|---|
| Base URL API | `{HOST}/api/v1` (contoh dev: `http://localhost:5000/api/v1`) |
| Swagger UI | `{HOST}/api-docs` (spec JSON: `{HOST}/api-docs.json`) |
| File publik (logo, icon, screen) | `{HOST}/storage/public/...` (**tanpa** `/api/v1`) |
| Healthcheck | `GET /api/v1/health` |

> [!NOTE]
> Backend juga mount router yang sama di `/` (tanpa prefix). **Jangan dipakai di frontend**, selalu pakai `/api/v1`.

## 2. Autentikasi = HttpOnly Cookie `kms_token`

- Login (`POST /auth/login`) men-set cookie `kms_token` (HttpOnly, `HS256`, masa berlaku **1 hari**).
- JS **tidak bisa** baca cookie ini, dan **jangan** simpan token di `localStorage`. Frontend cukup kirim cookie otomatis.
- Semua request (termasuk SSE) **wajib** `credentials: 'include'`.
- Production: cookie `Secure` + `SameSite=Strict`. Artinya **frontend dan API harus satu site** (misal `app.kms.co.id` dan `api.kms.co.id` aman, beda registrable domain tidak). Dev: `SameSite=Lax`.
- **Invalidasi Sesi Seketika:** Jika Admin mengubah `role_id`, `function_id`, atau password user (atau saat user logout / ganti password), server memanggil `PermissionCache.invalidateUserSession()`. Request dengan token lama langsung ditolak **`401 SESSION_INVALIDATED`** dan cookie dihapus.

## 3. CORS

Backend hanya mengizinkan **satu origin** (`CLIENT_URL` di `.env`, default `http://localhost:3000`) dengan `credentials: true`.

- Method: `GET, POST, PUT, PATCH, DELETE, OPTIONS`
- Header yang diizinkan: `Content-Type`, `Authorization`
- Kalau FE jalan di port/origin lain, minta backend ubah `CLIENT_URL`, kalau tidak browser akan memblokir request dengan error CORS.

## 4. Rate limit (Per-Domain & Berbasis User)

Backend menerapkan rate limiting berjenjang per domain (bukan global IP tunggal) dengan header standar `RateLimit-*`. Untuk endpoint terautentikasi, kuota dihitung per `userId` agar pengguna di satu jaringan kantor/NAT tidak saling memblokir:

- **Login (`POST /auth/login`)**: 10 percobaan gagal / 15 menit per `IP + email` + safety-net 50 req / 15 menit per `IP`.
- **Ubah Password (`PATCH /auth/change-password`)**: 5 req / 15 menit per `userId`.
- **AI Chat & Reindex**: 15 req / 1 menit (`/ai/chat`, `AI_RATE_LIMIT_EXCEEDED`) & 5 req / 15 menit (`/ai/reindex*`, `AI_REINDEX_RATE_LIMIT_EXCEEDED`) per `userId`.
- **Upload & Transaksi Berat**: 30 req / 5 menit per `userId` (Multer upload, `addVersion`, `submit`, `approval action`).
- **Search, Mindmap, Dashboard, & Verify**: 60 req / 1 menit per `userId`.
- **CRUD Standar**: 120 req / 1 menit (Write) & 300 req / 1 menit (Read) per `userId`.
- **Exempt**: `/storage/public/*`, `/api-docs*`, SSE `GET /notifications/stream`, dan `GET /`.

Jika melewati batas: HTTP `429` dengan `{ "success": false, "error": "RATE_LIMIT_EXCEEDED" }` (atau kode spesifik tier seperti `AUTH_RATE_LIMIT_EXCEEDED`, `AI_RATE_LIMIT_EXCEEDED`). Pakai debounce untuk search, dan jangan polling agresif (pakai SSE untuk notifikasi).

## 5. Contoh API client (`fetch`, framework-agnostic)

```ts
const BASE_URL = 'http://localhost:5000/api/v1';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,          // field `error` dari backend, contoh: "FORBIDDEN_RESOURCE"
    message: string,
    public details?: unknown      // 422: [{ field, message }]
  ) { super(message); }
}

type ApiOk<T> = { success: true; message: string; data: T; meta?: PaginationMeta };
export type PaginationMeta = {
  page: number; limit: number; total_items: number;
  total_pages: number; has_next: boolean; has_prev: boolean;
};

export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown; query?: Record<string, unknown>; form?: FormData } = {}
): Promise<ApiOk<T>> {
  const url = new URL(BASE_URL + path);
  Object.entries(opts.query ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  });

  const res = await fetch(url, {
    method: opts.method ?? 'GET',
    credentials: 'include',                                   // WAJIB
    headers: opts.form ? undefined : { 'Content-Type': 'application/json' },
    body: opts.form ?? (opts.body ? JSON.stringify(opts.body) : undefined),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const err = new ApiError(res.status, json?.error ?? 'UNKNOWN', json?.message ?? res.statusText, json?.details);
    handleGlobalError(err);
    throw err;
  }
  return json;
}
```

> [!IMPORTANT]
> Untuk upload (`multipart/form-data`) **jangan** set header `Content-Type` manual. Biarkan browser mengisi boundary-nya (itu sebabnya `headers` dikosongkan saat `form` ada).

## 6. Global error handler (disarankan)

```ts
function handleGlobalError(err: ApiError) {
  switch (err.status) {
    case 401:   // UNAUTHORIZED | INVALID_TOKEN | SESSION_INVALIDATED -> sesi habis / berubah / belum login
      redirectToLogin(); break;
    case 403:
      if (err.code === 'ACCOUNT_DEACTIVATED') { redirectToLogin({ reason: 'deactivated' }); break; }
      toast.error('Kamu tidak punya akses untuk aksi ini.'); break;   // FORBIDDEN_* lainnya
    case 429:
      toast.warn('Terlalu banyak request, coba beberapa saat lagi.'); break;
    // 422 jangan di-toast global: tampilkan per field di form (lihat 01-conventions.md)
  }
}
```

| HTTP | `error` umum | Tindakan UI |
|---|---|---|
| 401 | `UNAUTHORIZED`, `INVALID_TOKEN`, `SESSION_INVALIDATED` | Redirect ke login (untuk `SESSION_INVALIDATED`, tampilkan pesan bahwa hak akses/divisi telah diperbarui dan cookie sudah dihapus backend) |
| 403 | `ACCOUNT_DEACTIVATED` | Redirect ke login + pesan akun nonaktif (cookie sudah dihapus backend) |
| 403 | `FORBIDDEN_*` (permission / resource) | Toast / halaman "tidak punya akses" |
| 422 | `VALIDATION_ERROR` | Map `details[]` ke field form |
| 429 | `RATE_LIMIT_EXCEEDED` | Toast, retry nanti |

Daftar lengkap error code ada di [01-conventions.md](./01-conventions.md#4-error-code-umum).

## 7. Bootstrap saat aplikasi dibuka

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant API as KMS API
    FE->>API: GET /auth/me (credentials: include)
    alt 200
        API-->>FE: user + role + permissions
        FE->>FE: simpan ke store, render menu sesuai permission
        FE->>API: GET /notifications/stream (SSE)
    else 401
        API-->>FE: UNAUTHORIZED / INVALID_TOKEN
        FE->>FE: redirect ke /login
    end
```

Detail lengkap: [flows/01-auth-session.md](./flows/01-auth-session.md) dan [flows/02-permission-based-ui.md](./flows/02-permission-based-ui.md).

## 8. Download file & SSE

- **Download dokumen** (private) lewat endpoint API dengan cookie, bukan URL statis. Lihat [flows/09-upload-dokumen.md](./flows/09-upload-dokumen.md).
- **SSE**: `new EventSource(BASE_URL + '/notifications/stream', { withCredentials: true })`. Lihat [flows/10-notifikasi-sse.md](./flows/10-notifikasi-sse.md).
- **Riwayat AI Chat**: Disimpan per-user di `sessionStorage` dengan key `kms_ai_chat_history_v1_<userId>` (maks 50 pesan, dibersihkan otomatis saat logout / clear session).
