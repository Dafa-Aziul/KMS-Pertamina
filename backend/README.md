# KMS Backend API (`backend/`)

Backend API untuk **Enterprise Knowledge Management System (KMS) — Pertamina**. Dibangun menggunakan **Node.js (v20+)**, **TypeScript (Strict + `@/*` path aliases)**, **Express.js**, **Prisma ORM**, dan **MySQL 8.0+ (26 tabel)**.

---

## Tech Stack

- **Runtime & Bahasa:** Node.js v20+ LTS, TypeScript `5.6` (`strict`, alias `@/*` tanpa relative import `./` atau `../`)
- **Framework:** Express `4.21` + `helmet`, `cors`, `compression`, `morgan`, `express-rate-limit`
- **Database & ORM:** MySQL 8.0+ / MariaDB 10.4+ dengan Prisma ORM `5.20` (**26 tabel**)
- **Autentikasi & Kriptografi:** `jsonwebtoken` (`HS256` dalam HttpOnly cookie `kms_token`), `bcryptjs`, Node `crypto` (SHA-256 & HMAC-SHA256)
- **Upload & Validasi:** `multer` (5 middleware tervalidasi MIME + ekstensi + UUID path guard), `zod`
- **AI & Vector Store:** LanceDB Embedded (`@lancedb/lancedb`), Google Gemini (`@google/genai`), OpenRouter, Local Fallback, `unpdf`, `mammoth`
- **Dokumentasi API:** Swagger UI Express (`/api-docs`, aktif hanya pada `NODE_ENV !== 'production'`)

---

## Arsitektur 4-Pilar (`src/`)

```text
backend/src/
├── config/          # database.ts, env.ts (Zod env validation), swagger.ts
├── constants/       # permissions.ts (39 active PBAC codes), status.ts
├── controllers/     # 16 thin HTTP controllers (zero Prisma / business logic)
│   ├── ai.controller.ts, application.controller.ts, approval.controller.ts, auth.controller.ts
│   ├── auto-doc.controller.ts, dashboard.controller.ts, documentation.controller.ts, function.controller.ts
│   ├── kms-doc-export.controller.ts, mindmap.controller.ts, notification.controller.ts, project.controller.ts
│   └── role.controller.ts, search.controller.ts, soldes-import.controller.ts, user.controller.ts
├── routes/          # 13 Express routers (mounted at /api/v1 dan /)
├── middlewares/     # auth, permission, resource, rate-limit, upload, error
├── services/        # 17 domain services & prisma.$transaction orchestrators
├── helpers/         # 11 domain sub-routines (approval, version, version-diff, rbac, notification,
│                    # ai-ingestion, ai-rag, auto-doc, soldes-import, kms-doc-export, section-sync)
├── mappers/         # 5 Flat DTO formatters (application, approval, notification, project, rbac)
├── validations/     # 8 Zod request schemas
└── utils/           # app-error, api-response, auth-cookie, permission-cache, resource-scope,
                     # crypto-integrity, file-hash, pagination, sse-manager, sidecar-job-store,
                     # ai-provider, ai-cache, ai-queue, ai-audit-logger, vector-store, platform-guide-loader
```

---

## Environment Variables (`backend/.env`)

Salin dari `.env.example` dan sesuaikan nilainya (validasi otomatis di `src/config/env.ts`):

| Variabel | Default | Keterangan |
|---|---|---|
| `PORT` | `5000` | Port HTTP backend |
| `NODE_ENV` | `development` | `development` \| `production` \| `test` (`/api-docs` mati di `production`) |
| `DATABASE_URL` | *(wajib)* | Connection string MySQL |
| `JWT_SECRET` | *(wajib, min 16)* | Secret signing JWT (`HS256`) |
| `JWT_EXPIRES_IN` | `1d` | Masa aktif cookie sesi `kms_token` |
| `APP_CRYPTO_SECRET` | *(wajib, min 16)* | Secret HMAC-SHA256 untuk tanda tangan audit approval |
| `CLIENT_URL` | `http://localhost:3000` | Origin frontend untuk CORS (`credentials: true`) |
| `UPLOAD_DIR` | `./storage` | Root direktori `storage/public` & `storage/private` |
| `MAX_FILE_SIZE_MB` | `25` | Nilai config env (batas aktual Multer per tipe di bawah) |
| `AI_PROVIDER` | `gemini` | `gemini` \| `openrouter` \| `local` |
| `GEMINI_API_KEY` | `""` | API key Google Gemini |
| `OPENROUTER_API_KEY` | `""` | API key OpenRouter (jika `AI_PROVIDER=openrouter`) |
| `OPENROUTER_BASE_URL` | `https://openrouter.ai/api/v1` | Endpoint OpenRouter |
| `AI_EMBEDDING_MODEL` | `gemini-embedding-001` | Model embedding 768-dimensi |
| `AI_CHAT_MODEL` | `gemini-2.5-flash` | Model chat LLM |
| `VECTOR_STORAGE_PATH` | `./storage/vectors` | Direktori database LanceDB embedded |
| `AI_AUDIT_LOG_PATH` | `./storage/logs/ai-audit.jsonl` | Log audit query AI & knowledge gap |
| `AUTO_DOC_SERVICE_URL` | `http://127.0.0.1:8000` | URL sidecar Python [`../auto_doc`](../auto_doc/README.md) |
| `ALLOWED_GIT_HOSTS` | `github.com,gitlab.com,bitbucket.org` | Allowlist host Git untuk anti-SSRF Auto-Doc |
| `RATE_LIMIT_ENABLED` | `true` | Aktif/nonaktifkan rate limiter (`express-rate-limit`) |

---

## Script CLI & Pengujian

```powershell
# Instalasi, Prisma, & Seeder
npm install
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed      # 5 system roles, 39 active permissions, Super Admin (admin@kms.local)

# Development & Production
npm run dev              # tsx watch src/server.ts
npm run build            # tsc && node scripts/resolve-paths.js
npm run start            # node dist/server.js

# Typecheck & Test Suite
npx tsc --noEmit
npm test                 # 6-phase integration test runner (tests/run-phases.ts)
npm run test:phase1      # atau phase2..phase6
```

File test di `backend/tests/`: `run-phases.ts`, `auto-doc-helper.test.ts`, `refactor-batch4b.test.ts`, `security-batch1.test.ts`, `security-batch2.test.ts`.

---

## Keamanan, RBAC, & Batas Upload

- **3 Security Guards:** `authGuard` (HttpOnly cookie `kms_token`, `isUserInactive` → `403 ACCOUNT_DEACTIVATED`, `isTokenStale` → `401 SESSION_INVALIDATED`) → pada route `:appId`, `requireResourceAccess('application')` dijalankan **sebelum** `requirePermission(...)` agar `req.appAccess` terhidrasi.
- **Strict 4-Tier Approval:** `PIC` → `PIC_PROJECT` → `MANAGER` → `VP` (berhenti di `approval_tier_target`). Hardcoded berdasarkan penugasan eksplisit, **tanpa** PBAC `APPROVAL_ACTION_*` dan **tanpa** bypass `ROLE_SUPER_ADMIN`. `POST .../submit` mengubah `DRAFT`/`REJECTED` murni ke `IN_REVIEW` tanpa auto-approve Tier 1 `PIC`.
- **Single Pipeline:** Maksimal 1 versi non-published (`DRAFT`, `IN_REVIEW`, atau `REJECTED`) per aplikasi dengan row lock `FOR UPDATE`. Versi `PUBLISHED` & `IN_REVIEW` read-only (`422 IMMUTABLE_VERSION`).
- **5 Middleware Multer (`src/middlewares/upload.middleware.ts`):**
  - `uploadImage` (`POST/PUT /projects` field `image`, `POST/PUT /applications` field `icon`, flow/screen): maks **10 MB**, `JPEG/PNG/WEBP` (tanpa `.svg`), **Public** (`/storage/public/...`, header `nosniff` + `CSP: default-src 'none'; sandbox`).
  - `uploadRoleUseCaseFiles` (`.../role-usecases`, field `files` maks 10) & `uploadArchitectureDiagramFiles` (`.../architecture-diagrams`, field `files` maks 10): maks **15 MB/file**, `PNG/JPG/WEBP/PDF`, **Public**.
  - `uploadDocument` (`.../documents`, field `file`): maks **100 MB**, `.pdf, .docx, .doc, .xlsx, .xls, .zip, .png, .jpg, .jpeg`, **Private** (`/storage/private/...`).
  - `uploadSoldesTemp` (`.../soldes/parse`, field `file`): maks **100 MB**, `.docx, .pdf`, **Private** (`/storage/private/_tmp/soldes/`).

---

## Referensi Dokumentasi Terkait

- Root Monorepo: [`../README.md`](../README.md)
- Katalog Endpoint & Flow API: [`../docs/frontend/README.md`](../docs/frontend/README.md)
- Auto-Doc Sidecar: [`../auto_doc/README.md`](../auto_doc/README.md)
- Arsitektur AI Chatbot: [`../docs/AI_CHATBOT_ARCHITECTURE.md`](../docs/AI_CHATBOT_ARCHITECTURE.md)
- Governance AI & Developer: [`../AGENTS.md`](../AGENTS.md)
