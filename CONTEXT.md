# KMS Backend — Quick Context Cheat Sheet (`CONTEXT.md`)

> **Usage:** Fast context injection for junior developers and budget AI models. Keep under 100 lines.

---

## 1. System Core Hierarchy
`Function (Divisi)` $\rightarrow$ `Project` $\rightarrow$ `Application` $\rightarrow$ `Application Version` $\rightarrow$ `10 Sections`

## 2. Definitive Tech Stack
- **Runtime:** Node.js v20+ (Express.js + TypeScript)
- **Database & ORM:** MySQL 8.0+ / MariaDB (XAMPP / Laragon compatible) + Prisma ORM
- **Authentication:** HttpOnly Secure Cookies (`cookie-parser`, `jsonwebtoken` `HS256`) with `cors(credentials: true)` and `isTokenStale` (`401 SESSION_INVALIDATED`)
- **Password Hashing:** `bcryptjs` (Pure JS, no C++ compilation error on Windows)
- **Cryptography:** Node.js `crypto` (Canonical JSON SHA-256 `content_hash` + HMAC-SHA256 `signature_hash`)
- **Storage:** Local Disk Storage (`./storage/public/...` & `./storage/private/applications/{appId}/versions/{versionId}/documents/`)
- **AI & Vector Store:** Google Gemini (`@google/genai`), OpenRouter, or Local Fallback (`AI_PROVIDER`) + LanceDB Embedded (`./storage/vectors/` - Zero Docker)
- **Auto-Doc Sidecar:** Python FastAPI (`auto_doc/`, `AUTO_DOC_SERVICE_URL="http://127.0.0.1:8000"`) for SDD/UAT `.docx`, SolDes Import, & KMS Export

## 3. Crucial Enums & Statuses
- **VersionStatus:** `DRAFT` | `IN_REVIEW` | `PUBLISHED` | `REJECTED`
- **ApprovalTier:** `PIC` (Tier 1) | `PIC_PROJECT` (Tier 2) | `MANAGER` (Tier 3) | `VP` (Tier 4)
- **ApprovalAction:** `APPROVED` | `REJECTED`
- **ApplicationType:** `WEB_APPLICATION` | `MOBILE_APPLICATION` | `BACKEND_SERVICE` | `INTEGRATION_SYSTEM`
- **DevStatus:** `DEVELOPMENT` | `PRODUCTION` | `MAINTENANCE` | `DEPRECATED`

## 4. The 9 Golden Rules
1. **Strict Immutability & Single Pipeline:** `PUBLISHED` versions are **PERMANENTLY LOCKED** (`422 IMMUTABLE_VERSION`). Updates MUST use `addVersion` (SemVer manual input, deep-clone to `DRAFT`, compare via `GET /applications/:appId/versions/compare`). Single Pipeline: Max 1 active non-published version (`DRAFT`/`IN_REVIEW`/`REJECTED`) per app (`FOR UPDATE` row lock). `POST /applications` supports direct logo upload, auto-creates Version `1.0.0` DRAFT & auto-syncs `pic_id` to `user_applications` in atomic transaction.
2. **Approval Sequence & Strict Audit:** Sequential: PIC $\rightarrow$ PIC Project $\rightarrow$ Manager $\rightarrow$ VP (stops & auto-publishes at `approval_tier_target`). `submitForReview` (allowed for PIC, App Member, PIC Project, or Super Admin) validates 10 sections + full approval-chain assignees (`422 INCOMPLETE_APPROVAL_CHAIN`), sets `IN_REVIEW` WITHOUT auto-approving PIC, and notifies Tier 1 PIC. Approval authority is **hardcoded via explicit assignment only** (`pic_id`, `pic_project_id`, `manager_id`, `vp_id`) with **no `APPROVAL_ACTION_*` PBAC** and **no `SUPER_ADMIN` bypass**. Approval Inbox (`/approvals`) is visible to all users and scoped to their approval chain.
3. **Database Transactions:** `addVersion` and `publishVersion` MUST use `prisma.$transaction`.
4. **The 3 Security Guards & Strict App/Division Isolation:** Protect routes with `authGuard` $\rightarrow$ `requirePermission(code)` (In-Memory 0ms across 39 active Role Management permissions; Audit Trail uses `APPROVAL_VIEW_LOGS`/`APPROVAL_VERIFY_INTEGRITY`) $\rightarrow$ `requireResourceAccess('project' | 'application')`. Roles below VP (`MANAGER`, `PIC_PROJECT`, `DEVELOPER`, Custom) are strictly bound to their `function_id` on project create/update/list (`AND`-combined filters). Unified All-in-One role creation & mutation (`POST /roles`, `PUT /roles/:roleId`). Strict app isolation for collaborator devs.
5. **Cryptographic Signing:** Approvals generate `approval_code`, SHA-256 `content_hash`, HMAC `signature_hash`, and log `ip_address` + `user_agent`.
6. **Virtual Mindmap:** Dynamic query from 4 tables (`application_roles`, `features`, `tech_stack`, `documents`). No physical mindmap table!
7. **Clean Controller & Anti-Spaghetti (DRY):** Controllers only parse HTTP & call Services. Zero business logic or Prisma queries in controllers. Flat DTOs, centralized DTO formatters, guard clauses / early returns, max 60 lines per method. See `07-clean-code-and-dry.md` and skill `kms-clean-code`.
8. **Pagination & Search:** Listing endpoints MUST parse `?page=1&limit=10&search=...` (max limit 100). Database queries MUST execute `Promise.all([findMany, count])`. Global search at `GET /api/v1/search?q=...`.
9. **Hybrid RAG & Strict AI Scoping:** AI Assistant (`POST /ai/chat`) queries 10 sections + extracted PDF/DOCX from LanceDB with strict RBAC scoping (`WHERE app_id IN (...)`), returning real-time SSE streams with citations [1], [2]. Only PUBLISHED versions are indexed. Re-index at `POST /ai/reindex`.

## 5. API Response Envelopes & Pagination (`src/utils/api-response.ts`, `src/utils/pagination.ts`)
```json
// Success with Pagination Meta (200)
{
  "success": true,
  "message": "Applications retrieved successfully",
  "data": [ ... ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total_items": 45,
    "total_pages": 5,
    "has_next": true,
    "has_prev": false
  }
}

// Error (400 / 401 / 403 / 404 / 500)
{ "success": false, "message": "...", "error": "FORBIDDEN_RESOURCE", "details": [ ... ] }
```

## 6. Key Database Tables (26 Tables)
- **Core:** `functions`, `projects`, `applications`, `application_versions`
- **RBAC & Assignment:** `roles`, `permissions`, `role_permissions`, `users` (incl. `completed_tours Json?` for DB-backed Product Tour), `user_applications`, `notifications`
- **Approval & Audit:** `version_approval_logs` (`approval_code`, `content_hash`, `signature_hash`, `ip_address`, `user_agent`)
- **Sections (Scoped to version_id):** `application_about`, `application_information` (with PREMCO identity, demographics, access & security fields), `application_links`, `application_roles`, `application_role_attachments`, `application_features`, `role_feature_access`, `feature_flows`, `feature_screens`, `application_architecture_layers`, `application_architecture_diagrams` (System Architecture, ERD & Component Integration gallery), `application_technology_stack`, `application_development_history`, `application_team_developers`, `application_documents` (with `file_hash`).

## 7. Essential CLI Runbook
- `npm run dev` : Start dev server with hot reload (`tsx watch src/server.ts`)
- `npx prisma migrate dev --name init` : Run migrations
- `npx prisma db seed` : Seed Super Admin, Roles, & Master Permissions
- `npm run build` : Compile TypeScript
