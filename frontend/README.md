# KMS Frontend (`frontend/`)

Antarmuka SPA (**Nuxt 4**, `ssr: false`) untuk **Enterprise Knowledge Management System (KMS) — Pertamina**. Mengikuti panduan visual korporat Pertamina di [`../DESIGN.md`](../DESIGN.md) (Primary `#0066B3`, Accent `#C8102E`, font `Geist` / `Geist Mono`).

---

## Tech Stack

- **Framework:** Nuxt `4.6.3` (`ssr: false` SPA) & Vue `3.5.44`
- **Styling & Ikon:** Tailwind CSS `3.4.19` (`@nuxtjs/tailwindcss`), Lucide Vue Next
- **Data Fetching & State:** TanStack Vue Query `5.107.1` (`app/plugins/vue-query.ts`, `app/constants/queryKeys.ts`)
- **Keamanan & Rendering Markdown:** DOMPurify `3.4.17` & Marked `18.2.0` (`app/utils/sanitize.ts`)
- **Onboarding:** Driver.js `1.14.0` (RBAC-aware Product Tour tersinkron ke backend)
- **Typecheck & Testing:** `vue-tsc` (`nuxt typecheck`) & `node:test` (`tests/*.test.ts`)

---

## Struktur Utama (`app/`)

- **`pages/` (14 rute aktif):**
  - Publik / Utilitas: `/`, `/login`, `/403`
  - Utama: `/dashboard`, `/projects`, `/projects/:id`, `/applications/:id` *(memakai `?version_id=...&tab=...`)*, `/mindmap` *(redirect ke `/applications/:id?tab=mindmap`)*
  - Governance & Notifikasi: `/approvals`, `/approvals/audit`, `/notifications`
  - Manajemen: `/functions`, `/roles`, `/users`
- **`components/`:**
  - `layout/` (`Header`, `Sidebar`), `search/` (`HeaderSearch`), `auth/` (`ChangePasswordModal`, `KmsHeroAnimation`)
  - `applications/` (`AppApprovalActionModal`, `AppMembersModal`, `AddFeatureFlowModal`, `AddFeatureScreenModal`, `SectionEditorModal`)
  - `auto-doc/` (`AutoDocModal`, `GenerateFromSectionsTab`, `SoldesImportModal`)
  - `chat/` (`ChatWidget`, `ChatbotFloatingButton`, `ChatbotPanel`, `ChatMessageItem`)
  - `projects/` (`ProjectFormModal`), `roles/` (`RoleForm`)
  - `sections/` (`About`, `Information`, `Links`, `Roles`, `Features`, `Architecture`, `TechStacks`, `History`, `Team`, `Documents`, `Mindmap`, `Verification`, `VersionDiffBanner`) — `InformationSection` & `ArchitectureSection` mendukung toggle **Card / Table view**.
  - `ui/` (`BaseModal`, `ConfirmModal`, `ImageLightbox`, `ImageUpload`, `AppBreadcrumb`, `AppPagination`, `EmptyState`, `StatusBadge`, `ToastContainer`, `ToastItem`), `skeletons/`, `error/`
- **`composables/` (18 composables):** `useApi`, `useAuth`, `useSessionCleanup`, `useAiChat`, `useNotifications`, `useProductTour`, `useJobPoller`, `useApprovalIntegrityCheck`, `useFormValidation`, `useBreadcrumbs`, `useSidebar`, `useSmoothRefresh`, `useToast`, serta query hooks (`useApprovalQueries`, `useDashboardQueries`, `useNotificationQueries`, `useProjectQueries`).
- **`middleware/`:** `permission.global.ts` (penjaga rute global berbasis autentikasi & permission).
- **`utils/`:** `approval-access.ts`, `format.ts`, `notification-resolver.ts`, `sanitize.ts`.

---

## Konfigurasi Environment

Secara default frontend mengarah ke `http://localhost:5000/api/v1` (lihat `nuxt.config.ts`). Untuk mengubah URL backend:

```env
NUXT_PUBLIC_API_BASE=http://localhost:5000/api/v1
NUXT_DEVTOOLS=false
```

---

## Setup, Development, & Testing

```powershell
cd frontend
npm install

# Development server (http://localhost:3000)
npm run dev

# Build produksi & preview
npm run build
npm run preview
npm run start

# Verifikasi TypeScript & Unit Tests
npm run typecheck      # nuxt typecheck (vue-tsc)
npm test               # node --test tests/*.test.ts (security-and-utils.test.ts)
```

---

## Pola Keamanan & Sesi Klien

- **Cookie HttpOnly:** Seluruh panggilan API (`useApi.ts`) wajib menyertakan `credentials: 'include'`, dan koneksi SSE notifikasi memakai `withCredentials: true`.
- **Pembersihan Sesi Terpusat:** `useSessionCleanup.ts` (`clearAllClientSessionState`) otomatis menutup stream SSE, mereset AI chat, menghancurkan instance Driver.js, serta membersihkan Nuxt `useState` dan cache TanStack Query saat login, logout, `401`, atau `SESSION_INVALIDATED`.
- **AI Chat Storage:** Riwayat percakapan disimpan per-pengguna di **`sessionStorage`** (`kms_ai_chat_history_v1_${userId}`), dilengkapi `AbortController` dan timeout inaktivitas 25 detik.
- **Product Tour Hybrid Persistence:** Status penyelesaian tour disinkronkan ke backend (`PATCH /api/v1/auth/tour-progress` & `user.completed_tours`) dengan `localStorage` sebagai cache lokal.
- **Sanitasi XSS:** Render Markdown AI chatbot selalu disanitasi menggunakan DOMPurify (`app/utils/sanitize.ts`).

---

## Referensi Dokumentasi

- Panduan Integrasi API, Flows, & Endpoints: [`../docs/frontend/README.md`](../docs/frontend/README.md)
- Desain & Palet Warna Pertamina Corporate: [`../DESIGN.md`](../DESIGN.md)
- Dokumentasi Root Monorepo: [`../README.md`](../README.md)
