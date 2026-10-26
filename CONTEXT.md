# KMS Backend — Quick Context Cheat Sheet (`CONTEXT.md`)

> **Usage:** Fast context injection for junior developers and budget AI models. Keep under 100 lines.

---

## 1. System Core Hierarchy
`Function (Divisi)` $\rightarrow$ `Project` $\rightarrow$ `Application` $\rightarrow$ `Application Version` $\rightarrow$ `10 Sections`

## 2. Definitive Tech Stack
- **Runtime:** Node.js v24 (Express.js + TypeScript)
- **Database & ORM:** MySQL 8.0+ / MariaDB (XAMPP / Laragon compatible) + Prisma ORM
- **Authentication:** HttpOnly Secure Cookies (`cookie-parser`, `jsonwebtoken`) with `cors(credentials: true)`
- **Password Hashing:** `bcryptjs` (Pure JS, no C++ compilation error on Windows)
- **Cryptography:** Node.js `crypto` (Canonical JSON SHA-256 `content_hash` + HMAC-SHA256 `signature_hash`)
- **Storage:** Local Disk Storage (`./storage/documents/applications/{app_id}/`)

## 3. Crucial Enums & Statuses
- **VersionStatus:** `DRAFT` | `IN_REVIEW` | `PUBLISHED` | `REJECTED`
- **ApprovalTier:** `PIC` (Tier 1) | `TEAM_LEADER` (Tier 2) | `MANAGER` (Tier 3) | `VP` (Tier 4)
- **ApprovalAction:** `APPROVED` | `REJECTED`
- **ApplicationType:** `WEB_APPLICATION` | `MOBILE_APPLICATION` | `BACKEND_SERVICE` | `INTEGRATION_SYSTEM`
- **DevStatus:** `DEVELOPMENT` | `PRODUCTION` | `MAINTENANCE` | `DEPRECATED`

## 4. The 8 Golden Rules
1. **Strict Immutability:** `PUBLISHED` versions are **PERMANENTLY LOCKED**. Updates MUST use `addVersion` (deep-clone to `DRAFT`).
2. **Approval Sequence:** Sequential: PIC $\rightarrow$ Team Leader $\rightarrow$ Manager $\rightarrow$ VP. Stops at `approval_tier_target`. Final tier approval auto-switches `is_active = true` and locks old version.
3. **Database Transactions:** `addVersion` and `publishVersion` MUST use `prisma.$transaction`.
4. **The 3 Security Guards:** Protect routes with `authGuard` $\rightarrow$ `requirePermission(code)` $\rightarrow$ `requireResourceAccess('project' | 'application')`.
5. **Cryptographic Signing:** Approvals generate `approval_code`, SHA-256 `content_hash`, HMAC `signature_hash`, and log `ip_address` + `user_agent`.
6. **Virtual Mindmap:** Dynamic query from 4 tables (`application_roles`, `features`, `tech_stack`, `documents`). No physical mindmap table!
7. **Clean Controller:** Controllers only parse HTTP & call Services. Zero business logic in controllers.
8. **Pagination & Search:** Listing endpoints MUST parse `?page=1&limit=10&search=...` (max limit 100). Database queries MUST execute `Promise.all([findMany, count])`. Global search at `GET /api/v1/search?q=...`.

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

## 6. Key Database Tables (24 Tables)
- **Core:** `functions`, `projects`, `applications`, `application_versions`
- **RBAC & Assignment:** `roles`, `permissions`, `role_permissions`, `users`, `user_projects`, `user_applications`
- **Approval & Audit:** `version_approval_logs` (`approval_code`, `content_hash`, `signature_hash`, `ip_address`, `user_agent`)
- **Sections (Scoped to version_id):** `application_about`, `application_information`, `application_links`, `application_roles`, `application_features`, `role_feature_access`, `feature_flows`, `feature_screens`, `application_architecture_layers`, `application_technology_stack`, `application_development_history`, `application_team_developers`, `application_documents` (with `file_hash`).

## 7. Essential CLI Runbook
- `npm run dev` : Start dev server with hot reload (`tsx watch src/server.ts`)
- `npx prisma migrate dev --name init` : Run migrations
- `npx prisma db seed` : Seed Super Admin, Roles, & Master Permissions
- `npm run build` : Compile TypeScript
