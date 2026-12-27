# KMS Refactoring, Security Hardening & Anti-`if/else` Plan

> **Status Implementasi (Sinkronisasi Terakhir: Desember 2026):**
> Mayoritas rencana di bawah sudah **SELESAI** diterapkan pada codebase (termasuk Phase 1 security hardening, Phase 2 concurrency & SSE stability, Phase 3 `useJobPoller.ts`, Phase 4.2 `section-sync.helper.ts`, Phase 4.3 split controllers `auto-doc`/`soldes-import`/`kms-doc-export`, Phase 5 dead-code/dependency cleanup, serta unit/security test suites di `backend/tests/` & `frontend/tests/`).
> **Catatan Phase 4.1:** File terpisah `useApplicationSectionsCrud.ts` **sengaja ditunda/dilewati**, namun rantai `else if` di `applications/[id].vue` sudah turun drastis menjadi tinggal `1` kemunculan.

> **Panduan untuk Eksekutor (Junior Programmer / Model Lebih Kecil):**
> Kerjakan **urut dari Fase 0 ke Fase 5**. Jangan lompat fase, jangan ubah file di luar daftar tugas fase yang sedang dikerjakan, dan **wajib jalankan verifikasi di akhir setiap fase** sebelum `git commit`.

---

## Aturan Wajib (Jangan Dilanggar)
1. **Backend wajib pakai path alias `@/*`** di `backend/src/` — **0** import relatif (`./` atau `../`).
2. **Jangan ubah kontrak API yang sudah jalan** (nama field JSON, URL endpoint, HTTP status) kecuali memang diperbaiki oleh tugas di bawah.
3. **Semua pesan error/toast untuk user wajib Bahasa Indonesia.**
4. **Jangan ubah `backend/prisma/schema.prisma`** di plan ini (tidak ada migrasi database).
5. **Satu fase = satu commit kecil**, dan wajib lulus verifikasi sebelum lanjut.

---

## Daftar Isi Cepat
- [Fase 0 — Emergency Crash & Jaring Pengaman Test](#fase-0--emergency-crash--jaring-pengaman-test)
- [Fase 1 — Security Must-Fix (Backend & Frontend)](#fase-1--security-must-fix-backend--frontend)
- [Fase 2 — Backend Concurrency, Bug RAG & SSE Stability](#fase-2--backend-concurrency-bug-rag--sse-stability)
- [Fase 3 — Frontend Bug, Memory Leak & Kontrak API](#fase-3--frontend-bug-memory-leak--kontrak-api)
- [Fase 4 — Pangkas `if / else if` & Pecah Spaghetti / God Files](#fase-4--pangkas-if--else-if--pecah-spaghetti--god-files)
- [Fase 5 — Bersih-Bersih Dead Code & Dependency Mubazir](#fase-5--bersih-bersih-dead-code--dependency-mubazir)
- [Kapan Harus Berhenti & Lapor ke Senior](#kapan-harus-berhenti--lapor-ke-senior)

---

## Fase 0 — Emergency Crash & Jaring Pengaman Test

> **Target:** Matikan crash aktif di `/approvals`, hentikan AI Chat yang ketutup tiap pindah halaman, dan perbaiki `npm test` sebelum menyentuh kode lain.

- [ ] **0.1 Fix Runtime Crash (`ReferenceError: isLoading`) di `/approvals`**
  - **File:** `frontend/app/pages/approvals/index.vue` (baris 39–62)
  - **Langkah:** Pindahkan blok `const { triggerAutoTour } = useProductTour()` dan `watch([isLoading, canAccessApprovalInbox], ...)` (baris 39–50) ke **bawah** deklarasi `const { ..., isLoading } = usePendingApprovals(...)` (setelah baris 61).

- [ ] **0.2 Fix Tour Menutup AI Chat Setiap Pindah Halaman**
  - **File:** `frontend/app/composables/useProductTour.ts` (baris 157–170) & `frontend/app/layouts/default.vue` (baris 15–20)
  - **Langkah:**
    1. Tambahkan early return di `destroyActiveTour()` agar `closeAllInteractivePanels()` hanya jalan kalau tour memang aktif:
       ```ts
       const destroyActiveTour = () => {
         clearTourTimers()
         cleanupPanelWatcher()
         if (!activeDriver) return
         closeAllInteractivePanels()
         const instance = activeDriver
         activeDriver = null
         try {
           instance.destroy()
         } catch {
           // ignore if already destroyed
         }
       }
       ```
    2. Di `frontend/app/layouts/default.vue`, tambahkan `onUnmounted(destroyActiveTour)`.

- [ ] **0.3 Perbaiki 4 Assertion Lama di Integration Test Runner**
  - **File:** `backend/tests/run-phases.ts` (baris 201, 897, 921–923, 933)
  - **Langkah:**
    1. Baris 201: ubah `total_permissions >= 42` -> `total_permissions >= 39`.
    2. Baris 897: hapus assertion `tier_1_approval.signature_hash` pada response `submit` (karena submit hanya ubah status ke `IN_REVIEW`, tidak auto-approve Tier 1).
    3. Baris 921–923: jalankan step approve Tier 1 memakai akun PIC terlebih dahulu sebelum mengecek inbox PIC Project.
    4. Baris 933: ubah ekspektasi error `'FORBIDDEN_TIER_PERMISSION'` -> `'FORBIDDEN_RESOURCE'`.

### Verifikasi Fase 0
```powershell
cd d:\Magang\KMS\backend
npx tsc --noEmit
npm test

cd d:\Magang\KMS\frontend
npx nuxt typecheck
```
*(Commit jika typecheck lulus; jika MySQL lokal menyala, pastikan Phase 1 & 5 di `npm test` PASS.)*

---

## Fase 1 — Security Must-Fix (Backend & Frontend)

> **Target:** Tutup seluruh celah keamanan kritis (arbitrary delete, IDOR, path traversal, XSS, kebocoran kredensial & RBAC).

- [ ] **1.1 Kunci `deleteFileSafe` & Batasi `readPublicStorageFileAsBase64`**
  - **File:**
    - `backend/src/utils/file-hash.ts` (baris 47–71)
    - `backend/src/services/documentation.service.ts` (baris 464–538)
    - `backend/src/helpers/kms-doc-export.helper.ts` (baris 27–41)
  - **Langkah:**
    1. Buat helper baru di `backend/src/utils/file-hash.ts`:
       ```ts
       export function resolveSafeStoragePath(
         relativePath: string,
         subRoot: 'storage' | 'storage/public' | 'storage/private' = 'storage'
       ): string | null {
         const baseDir = path.resolve(process.cwd(), subRoot);
         const normalized = relativePath.replace(/^\/+/, '');
         const resolved = path.resolve(process.cwd(), normalized);
         return resolved.startsWith(baseDir + path.sep) ? resolved : null;
       }
       ```
    2. Pakai `resolveSafeStoragePath(relativePath, 'storage')` di `deleteFileSafe()` dan `deleteDirectorySafe()` — jika `null`, langsung `return`.
    3. Di `deleteFeatureFlow`, `deleteFeatureScreen`, dan `deleteFeature` (`documentation.service.ts`), hanya panggil `deleteFileSafe(url)` jika `url.startsWith(\`/storage/public/applications/\${appId}/versions/\${versionId}/\`)`.
    4. Di `readPublicStorageFileAsBase64` (`kms-doc-export.helper.ts:37`), ubah validasi folder dari `'storage'` menjadi `resolveSafeStoragePath(relativePath, 'storage/public')`.

- [ ] **1.2 Fix IDOR Tulis Lintas Versi di `replaceRoles`**
  - **File:** `backend/src/services/documentation.service.ts` (baris 198–233)
  - **Langkah:**
    1. Ambil ID role yang valid milik `versionId` dulu:
       ```ts
       const validRows = await tx.application_roles.findMany({
         where: { application_version_id: versionId },
         select: { id: true }
       });
       const validIdSet = new Set(validRows.map((r) => r.id));
       for (const item of existingItems) {
         if (!validIdSet.has(item.id!)) {
           throw AppError.forbidden('FORBIDDEN_RESOURCE', 'ID peran tidak termasuk dalam versi aplikasi ini.');
         }
       }
       ```
    2. Ganti `tx.application_roles.upsert(...)` menjadi `tx.application_roles.updateMany({ where: { id: item.id!, application_version_id: versionId }, data: ... })`.

- [ ] **1.3 Fix Upload Path Traversal (`:versionId`) & Stored XSS (SVG / Spoofed Extension)**
  - **File:** `backend/src/middlewares/upload.middleware.ts` (baris 17–153) & `backend/src/app.ts` (baris 89)
  - **Langkah:**
    1. Di `resolveUploadDestination()` (`upload.middleware.ts`), validasi `projectId`, `appId`, `versionId` terhadap `/^(unassigned|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i`. Jika tidak cocok, lempar `AppError.badRequest('INVALID_UPLOAD_PATH', 'Parameter path unggahan tidak valid.')`.
    2. Pastikan `path.resolve(fullPath).startsWith(path.resolve(root, 'storage') + path.sep)` sebelum `fs.mkdirSync`.
    3. Hapus `'image/svg+xml'` dari `uploadImage`, `uploadRoleUseCaseFiles`, dan `uploadArchitectureDiagramFiles`.
    4. Tambahkan peta `MIME_TO_ALLOWED_EXT` di `upload.middleware.ts` untuk memverifikasi `path.extname(file.originalname).toLowerCase()` cocok dengan `file.mimetype`.
    5. Di `backend/src/app.ts:89`, tambahkan `setHeaders` pada `express.static`:
       ```ts
       app.use(
         '/storage/public',
         express.static(path.join(process.cwd(), 'storage', 'public'), {
           setHeaders: (res) => {
             res.setHeader('X-Content-Type-Options', 'nosniff');
             res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
           }
         })
       );
       ```

- [ ] **1.4 Fix IDOR Job Auto-Doc / SolDes / Export + Hak Akses + Cek Editability Ulang**
  - **File:**
    - `backend/src/services/auto-doc.service.ts` (baris 157–221)
    - `backend/src/services/soldes-import.service.ts` (baris 147–207)
    - `backend/src/services/kms-doc-export.service.ts` (baris 144–340)
    - `backend/src/routes/documentation.routes.ts` (baris 330–373)
  - **Langkah:**
    1. Wajibkan `existingMeta` ada **dan** `existingMeta.appId === appId && existingMeta.versionId === versionId` di `getJobStatusAndFinalize`, `getSoldesParseStatus`, `applySoldesImport`, dan `getGenerateFromSectionsStatus`. Jika tidak ada atau berbeda, lempar `AppError.notFound('JOB_NOT_FOUND', 'Job tidak ditemukan untuk versi aplikasi ini.')`.
    2. Di `kms-doc-export.service.ts`, panggil ulang `VersionHelper.verifyEditableVersion(appId, versionId)` sebelum menyimpan `.docx`/diagram ke Section 10 / DB (`L243–310`).
    3. Di `documentation.routes.ts` (baris 335 dan 368): `GET /documents/auto-generate/:jobId` memakai `PERMISSIONS.DOC_SECTION_FILES_UPLOAD`, sedangkan `POST/GET/download /documents/generate-from-sections*` **sengaja** memakai `PERMISSIONS.VERSION_VIEW` agar pengguna dengan akses baca tetap bisa mengekspor dokumen *read-only* dari versi `PUBLISHED`.

- [ ] **1.5 Fix Kebocoran RBAC AI Chat + SSRF `repo_url` + Prompt Escape**
  - **File:**
    - `frontend/app/composables/useAiChat.ts` (baris 4–62) & `frontend/app/composables/useAuth.ts` (baris 71–90)
    - `backend/src/utils/ai-cache.ts` (baris 30–46) & `backend/src/services/ai.service.ts` (baris 142–143)
    - `backend/src/helpers/ai-rag.helper.ts` (baris 940–1014)
    - `backend/src/validations/documentation.validation.ts` (baris 250–262)
  - **Langkah:**
    1. Di `useAiChat.ts`: buat `getStorageKey(userId)` (`kms_ai_chat_history_v1_${userId}`) dan panggil `clearChat()` dari `useAuth.ts:logout()`.
    2. Di `ai-cache.ts` + `ai.service.ts`: sertakan `user.roleCode` pada `AiQueryCache.buildKey(enrichedQuery, allowedAppIds, user.roleCode)`. Di `ai-rag.helper.ts:943–956`, masukkan `'SYSTEM_KMS'` ke `appIdSet` jika chunk berasal dari platform guide.
    3. Di `ai-rag.helper.ts:982–1014`: tambahkan fungsi `escapeXml(str)` (ubah `<` -> `&lt;`, `>` -> `&gt;`) untuk `userMessage`, `history`, dan `currentUser.name`.
    4. Di `documentation.validation.ts:250–262`: tambahkan `.refine()` pada `repo_url` agar hanya mengizinkan `https:` dan menolak host internal (`localhost`, `127.*`, `10.*`, `192.168.*`, `169.254.*`, `::1`, `0.0.0.0`).

- [ ] **1.6 Fix Rate-Limit Spoofing, Kredensial Produksi, Verify IDOR, Search Perms, Stale JWT & Project Guard**
  - **File:** `rate-limit.middleware.ts`, `approval.controller.ts`, `application.controller.ts`, `app.ts`, `swagger.ts`, `login.vue`, `approval.service.ts`, `search.service.ts`, `permission-cache.ts`, `auth.middleware.ts`, `user.service.ts`, `resource.middleware.ts`
  - **Langkah:**
    1. Hapus parsing manual `req.headers['x-forwarded-for']` di `rate-limit.middleware.ts:18-25`, `approval.controller.ts:58`, `application.controller.ts:210`, dan `app.ts:45-50` — gunakan `req.ip || req.socket?.remoteAddress || '127.0.0.1'`.
    2. Di `app.ts:91-108`: bungkus `/api-docs` dan `/api-docs.json` dengan `if (env.NODE_ENV !== 'production')`. Hapus kredensial literal dari `swagger.ts:76`.
    3. Di `login.vue`: kosongkan default `email = ref('')`, `password = ref('')`, dan tambahkan `v-if="isDev"` (`const isDev = import.meta.dev`) pada tombol `"Akun Pengujian"`.
    4. Di `approval.service.ts:465`: ganti `findUnique({ where: { id: versionId } })` jadi `findFirst({ where: { id: versionId, ...(actor ? { application: ResourceScopeHelper.buildApplicationScopeWhere(actor) } : {}) } })`.
    5. Di `search.service.ts:32-33`: ganti `'manage_roles'` -> `PERMISSIONS.ROLE_VIEW` dan `'manage_users'` -> `PERMISSIONS.USER_VIEW`.
    6. Di `permission-cache.ts` + `user.service.ts` + `auth.middleware.ts`: simpan `userInvalidBefore = new Map<string, number>()` saat `role_id` atau `function_id` user berubah, dan tolak JWT yang `(decoded.iat ?? 0) * 1000 < invalidBefore`.
    7. Di `resource.middleware.ts:112-136`: select juga `manager_id` dan `vp_id`, lalu izinkan akses jika `pic_project_id`, `manager_id`, atau `vp_id` sama dengan `user.userId`.

### Verifikasi Fase 1
```powershell
cd d:\Magang\KMS\backend; npx tsc --noEmit; npm run build
cd d:\Magang\KMS\frontend; npx nuxt typecheck
```

---

## Fase 2 — Backend Concurrency, Bug RAG & SSE Stability

> **Target:** Hilangkan race condition transaksi, crash `sortBy`, bug RAG context/cache, dan leak SSE/RAM.

- [ ] **2.1 Row Lock Transaksi Approval & `addVersion` + Allowlist `sortBy`**
  - **File:** `backend/src/services/approval.service.ts`, `backend/src/services/version.service.ts`, `backend/src/utils/pagination.ts`, plus 5 list service (`user`, `application`, `project`, `version`, `function`)
  - **Langkah:**
    1. Di awal `prisma.$transaction` pada `processApprovalAction`: `await tx.$queryRaw\`SELECT id FROM application_versions WHERE id = \${versionId} FOR UPDATE\``.
    2. Di awal `prisma.$transaction` pada `addVersion`: `await tx.$queryRaw\`SELECT id FROM applications WHERE id = \${appId} FOR UPDATE\``, dan masukkan `VERSION_STATUS.REJECTED` ke cek versi aktif (`L91`).
    3. Di `deleteDraftVersion`: pakai `deleteMany({ where: { id: versionId, application_id: appId, status: { in: [VERSION_STATUS.DRAFT, VERSION_STATUS.REJECTED] } } })` dan lempar `AppError` jika `count === 0`.
    4. Di `pagination.ts`: tambah parameter `allowedSortFields?: readonly string[]`; jika `sortBy` di luar allowlist, fallback ke `defaultSortBy`. Terapkan allowlist eksplisit di `user.service.ts` (tanpa `password`), `application.service.ts`, `project.service.ts`, `version.service.ts`, dan `function.service.ts`.

- [ ] **2.2 Fix RAG `candidateMap`, Cache Error & Client Disconnect**
  - **File:** `backend/src/services/ai.service.ts` (baris 45–72, 178–212, 286–294) & `backend/src/controllers/ai.controller.ts` (baris 18–21)
  - **Langkah:**
    1. Gunakan key seragam `chunk.id` (bukan `source_label`) pada `candidateMap`.
    2. Deteksi semua pesan error dari `AiProvider` agar tidak masuk `AiQueryCache`.
    3. Di `ensureVectorStoreBootstrapped()`, skip re-index saat startup jika row LanceDB aplikasi sudah ada (`existingCount > 0`).
    4. Di `ai.controller.ts:18-21`, ganti `req.on('close', ...)` menjadi `res.on('close', () => { if (!res.writableEnded) abortController.abort(); })`.

- [ ] **2.3 Fix SSE Leak, Shutdown Hang, Sidecar Timeout & N+1 Notifikasi**
  - **File:** `sse-manager.ts`, `server.ts`, `notification.helper.ts`, `notification.service.ts`, `auto-doc.service.ts`, `kms-doc-export.service.ts`
  - **Langkah:**
    1. Di `sse-manager.ts`: batasi max 5 koneksi per `userId`, panggil `this.removeClient(userId, res)` di catch heartbeat, dan tambah `SseManager.closeAll()`. Panggil `SseManager.closeAll()` di `server.ts` sebelum `server.close()`.
    2. Di `notification.helper.ts:157`: filter `application_versions.findMany` hanya untuk versi di mana `userId` adalah `pic_id`/`pic_project_id`/`manager_id`/`vp_id`, batch-query notifikasi yang sudah ada dalam 1 `findMany`, dan hapus panggilan sync dari `getUnreadCount()`.
    3. Tambahkan `AbortSignal.timeout(30_000)` pada semua `fetch()` ke sidecar serta pruning TTL 1 jam pada `jobMetaStore` & `exportJobStore`.

### Verifikasi Fase 2
```powershell
cd d:\Magang\KMS\backend; npx tsc --noEmit; npm run build; npm test
```

---

## Fase 3 — Frontend Bug, Memory Leak & Kontrak API

> **Target:** Bereskan bug navigasi, retry 4xx, pagination kosong, double-fetch, error TypeScript, dan memory leak polling.

- [ ] **3.1 Fix `vue-query.ts`, Pagination, Deep-Link & TypeScript Error**
  - **File:** `vue-query.ts`, `functions.vue`, `notifications/index.vue`, `useNotifications.ts`, `useToast.ts`, `notification-resolver.ts`
  - **Langkah:**
    1. `vue-query.ts:12`: ubah menjadi `const status = error?.status ?? error?.statusCode; if (status && status < 500) return false`.
    2. `functions.vue:335,499` & `notifications/index.vue:60,324`: ganti `meta.total` -> `meta.total_items`.
    3. `useNotifications.ts`: tambahkan `export type { NotificationItem } from '~/composables/useNotificationQueries'`.
    4. `useToast.ts`: perluas tipe `actionRoute?: string | { path: string; query?: Record<string, any> }`.
    5. `notification-resolver.ts:44-49`: arahkan `APPROVAL_REQUIRED` / `VERSION_RESUBMITTED` ke `/approvals` dan `VERSION_APPROVED` / `VERSION_REJECTED` ke `?tab=verify` (menggantikan `?tab=approval` yang tidak ada).

- [ ] **3.2 Fix Detail Page Stale, Double-Fetch & 403 `/projects`**
  - **File:** `applications/[id].vue`, `projects/[id].vue`, `projects/index.vue`, `users.vue`, `roles.vue`
  - **Langkah:**
    1. Tambahkan `watch(() => route.params.id, (newId, oldId) => { if (newId && newId !== oldId) loadApp() })` di `applications/[id].vue` (dan `loadProject()` di `projects/[id].vue`).
    2. Hapus pemanggilan ganda `await loadSections()` di `loadApp()` ketika `selectedVersionId` sudah memicu watcher, serta hapus watcher duplikat `route.query.tab` (`L782–802`).
    3. Di `projects/index.vue:403`: panggil `loadFunctions()` hanya jika `canFilterByFunction.value` bernilai `true`.
    4. Di `users.vue` & `roles.vue`: hapus manual `loadUsers()` / `loadRoles()` yang menduplikasi reactive `useQuery`.

- [x] **3.3 Ekstrak `frontend/app/composables/useJobPoller.ts` (Anti-Leak)**
  - **Buat file baru:** `frontend/app/composables/useJobPoller.ts` (~45 baris) yang mengatur `isRunning`, `elapsedSeconds`, `setInterval(1000)`, `AbortController`, dan `onUnmounted(() => stop())`.
  - **Ganti 3 loop polling duplikat di:** `applications/[id].vue`, `GenerateFromSectionsTab.vue`, dan `SoldesImportModal.vue`.

### Verifikasi Fase 3
```powershell
cd d:\Magang\KMS\frontend; npx nuxt typecheck; npm run build
```

---

## Fase 4 — Pangkas `if / else if` & Pecah Spaghetti / God Files

> **Target:** Pangkas 45 rantai `else if` di `applications/[id].vue`, ratakan nesting 6–7 level di helper backend jadi <= 3 level, dan pisahkan controller yang gemuk.

- [ ] **4.1 Pangkas 5 Rantai `if / else if` di `applications/[id].vue` (Ditunda sebagai file terpisah; `else if` aktual kini tersisa 1)**
  - **Buat file baru:** `frontend/app/composables/useApplicationSectionsCrud.ts`
  - **Langkah (kerjakan berurutan agar aman):**
    1. **Lookup Map Hapus (`DELETE_TARGET`)**: ganti 50 baris `if/else if` di `confirmDeleteSectionItem` (`L2203-2253`) dengan:
       ```ts
       const DELETE_TARGET: Record<string, { path: (i: any) => string; label: string }> = {
         link:           { path: (i) => `links/${i.id}`,                             label: 'Tautan' },
         architecture:   { path: (i) => `architecture/${i.id}`,                      label: 'Layer arsitektur' },
         role:           { path: (i) => `roles/${i.id}`,                             label: 'Peran' },
         feature:        { path: (i) => `features/${i.id}`,                          label: 'Fitur' },
         tech_stack:     { path: (i) => `tech-stacks/${i.id}`,                       label: 'Stack teknologi' },
         history:        { path: (i) => `history/${i.id}`,                           label: 'Riwayat' },
         team:           { path: (i) => `team/${i.id}`,                              label: 'Anggota tim' },
         document:       { path: (i) => `documents/${i.id}`,                         label: 'Berkas dokumen' },
         feature_flow:   { path: (i) => `features/${i.featureId}/flows/${i.id}`,     label: 'Diagram alur' },
         feature_screen: { path: (i) => `features/${i.featureId}/screens/${i.id}`,   label: 'Mockup layar' },
       }
       ```
    2. **Helper List Section Generik (`saveListSection`)**: gabungkan pola duplikat `if (editingItemId) PUT { items } else POST item` untuk 6 tab (`links`, `tech_stacks`, `architecture`, `roles`, `history`, `team`) jadi 1 fungsi kecil.
    3. **Section Dispatch Table (`SECTION_HANDLERS`)**: pindahkan `openEditItemModal`, `openSectionEditor`, `validateSectionForm`, dan `handleSaveSection` ke `Record<SectionTabKey, { initCreate, initEdit?, validate, save }>`. Fungsi di `.vue` cukup memanggil `SECTION_HANDLERS[activeTab.value]?.save()`.

- [x] **4.2 Ratakan Nesting 6–7 Level di `soldes-import.helper.ts` & `auto-doc.helper.ts`**
  - **Buat file baru:** `backend/src/helpers/section-sync.helper.ts`
  - **Langkah:**
    1. Pindahkan logika duplikat ke `section-sync.helper.ts`: `mergeField(current, incoming, isOverwrite)`, `syncAboutSection(...)`, dan `savePublicImageAsset(...)`.
    2. Pecah tiap `if (sectionSet.has(N))` di `soldes-import.helper.ts` dan `auto-doc.helper.ts` menjadi helper kecil per section dengan **early return** (`if (!items.length) return 0;`), dan naikkan timeout transaksi ke `{ timeout: 30000 }`.
    3. Hapus hardcoded path Windows `d:/Magang/KMS/frontend/public/images/LogoPertaminaBlue.png` (`auto-doc.helper.ts:36`) — ganti dengan `process.env.CORPORATE_LOGO_PATH` atau `path.resolve(process.cwd(), '../frontend/public/images/LogoPertaminaBlue.png')`.

- [x] **4.3 Ringkas `if/else if` & Nesting di `rbac.helper.ts`, `project.service.ts`, `ai-provider.ts` & Pecah `documentation.controller.ts`**
  - **Langkah:**
    1. `rbac.helper.ts:153-160`: ganti 6 `if/else if` dengan lookup array prioritas:
       ```ts
       const rolePriority: Array<[boolean, UserApplicationAccessDto['effective_role_in_app']]> = [
         [isSuperAdmin, 'SUPER_ADMIN'],
         [isVp, 'VP'],
         [isManager, 'MANAGER'],
         [isPicProject, 'PIC_PROJECT'],
         [isPic, 'PIC'],
         [isMember, 'MEMBER']
       ];
       const effectiveRole = rolePriority.find(([match]) => match)?.[1] ?? 'VIEWER';
       ```
    2. `project.service.ts:297-359`: gabungkan 3 blok copy-paste notifikasi `pic_project_id` / `manager_id` / `vp_id` menjadi 1 loop (sekalian kirim unassign saat di-set `null`).
    3. `ai-provider.ts:263-310`: ekstrak `OPENROUTER_ERROR_MAP` untuk status `401`/`402` dan fungsi kecil `parseSseLines` untuk meratakan nesting 7 level.
    4. Pisahkan endpoint Auto-Doc, SolDes, dan Export dari `documentation.controller.ts` ke 3 controller tipis (`auto-doc.controller.ts`, `soldes-import.controller.ts`, `kms-doc-export.controller.ts`).

### Verifikasi Fase 4
```powershell
cd d:\Magang\KMS\backend; npx tsc --noEmit; npm run build
cd d:\Magang\KMS\frontend; npx nuxt typecheck; npm run build

# Pastikan else-if turun drastis dan 0 relative import di backend/src:
(Select-String -LiteralPath "d:\Magang\KMS\frontend\app\pages\applications\[id].vue" -Pattern 'else\s+if\s*\(').Count
git -C "d:\Magang\KMS" grep -n "from '\." -- backend/src
```

---

## Fase 5 — Bersih-Bersih Dead Code & Dependency Mubazir

> **Target:** Hapus ~700+ baris dead code terverifikasi dan 3 package tidak terpakai.

- [x] **5.1 Frontend Cleanup**
  - Hapus file mati: `frontend/app/components/search/OmniboxModal.vue`, `frontend/app/composables/useAdminQueries.ts`, `frontend/app/components/skeletons/AppShellSkeleton.vue`.
  - Bersihkan import `OmniboxModal` + `isSearchOpen` di `frontend/app/layouts/default.vue`, emit `open-search` di `Header.vue`, dan export `useProjectDetail` di `useProjectQueries.ts`.
  - Hapus `"geist"` dari `frontend/package.json`.

- [x] **5.2 Backend Cleanup**
  - Hapus `"yamljs"` dan `"@types/yamljs"` dari `backend/package.json`.
  - Hapus 4 konstanta mati `APPROVAL_ACTION_*` di `backend/src/constants/permissions.ts` dan filter manualnya di `backend/src/services/role.service.ts`.
  - Perbarui pesan sukses kadaluarsa di `backend/src/controllers/application.controller.ts:222`, dan delegasikan `catch` di `backend/src/controllers/auth.controller.ts` langsung ke `next(err)`.

### Verifikasi Fase 5
```powershell
cd d:\Magang\KMS\backend; npx tsc --noEmit; npm run build
cd d:\Magang\KMS\frontend; npx nuxt typecheck; npm run build
```

---

## Kapan Harus Berhenti & Lapor ke Senior
Berhenti mengerjakan dan minta review senior jika:
1. `npx nuxt typecheck` gagal karena error lama di luar fase yang sedang dikerjakan.
2. Python sidecar (`AUTO_DOC_SERVICE_URL`) terputus/error setelah perubahan permission atau validasi job di Fase 1.4.
3. Refactoring `<script setup>` di `applications/[id].vue` (Fase 4.1) memutus binding variabel pada `<template>` — jangan ubah `<template>` sebelum `<script>` bersih dan lolos `nuxt typecheck`.
