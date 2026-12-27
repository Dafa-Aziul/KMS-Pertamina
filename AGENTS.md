# Knowledge Management System (KMS)
# AI Agent & Developer Operating Manual (`AGENTS.md`)

**Target Systems:** Autonomous AI Coding Agents, LLM Code Assistants, & Junior Software Engineers  
**Project Identifier:** Enterprise Knowledge Management System (KMS) Backend API  
**Language Specification:** Bilingual (Technical directives in English for deterministic AI execution; Domain context in Indonesian)  
**Version:** 2.0.0-PROD  

---

## 1. Project Mission & High-Level Architecture
Knowledge Management System (KMS) is an enterprise-grade documentation and system architecture platform. It organizes technical documentation across divisions with strict multi-tier review, version snapshotting, and cryptographic auditability.

```
ORGANIZATION CORE HIERARCHY:
    FUNCTION (Divisi: IT Digital, Finance, HC, dll.)
        │
        ▼ (1:N)
     PROJECT (Container for related applications; assigned to PIC Project, Manager, VP)
        │
        ▼ (1:N)
   APPLICATION (The technical entity; assigned to PIC Lead Developer)
        │
        ▼ (1:N)
APPLICATION VERSION (Snapshot container with Draft -> Review -> Published states)
        │
        ▼
10 DOCUMENTATION SECTIONS (About, Info, Links, Roles, Features, Arch, Tech, History, Team, Docs)
```

---

## 2. Modular Rules Index (`.agents/rules/`)
Detailed architectural directives, security guards, and coding guidelines are modularized in the `.agents/rules/` directory:
- **Tech Stack & Architecture**: [.agents/rules/01-tech-stack-and-architecture.md](.agents/rules/01-tech-stack-and-architecture.md)
- **The 8 Golden Rules**: [.agents/rules/02-golden-rules.md](.agents/rules/02-golden-rules.md)
- **Security & Middleware Guards**: [.agents/rules/03-security-and-guards.md](.agents/rules/03-security-and-guards.md)
- **API & Coding Standards**: [.agents/rules/04-api-and-coding-standards.md](.agents/rules/04-api-and-coding-standards.md)
- **Database & Prisma Conventions**: [.agents/rules/05-database-and-prisma-conventions.md](.agents/rules/05-database-and-prisma-conventions.md)
- **Error Handling & Validation**: [.agents/rules/06-error-handling-and-validation.md](.agents/rules/06-error-handling-and-validation.md)
- **Anti-Spaghetti Code & DRY**: [.agents/rules/07-clean-code-and-dry.md](.agents/rules/07-clean-code-and-dry.md)
- **Anti-Slop UI & Design System**: [.agents/rules/08-antislop.md](.agents/rules/08-antislop.md)

---

## 3. Specialized Runbooks / Skills Index (`.agents/skills/`)
Multi-step procedures and runbooks are loaded on demand via Antigravity Skills:
- **Authentication & Dynamic RBAC Engine**: [.agents/skills/kms-auth-and-rbac/SKILL.md](.agents/skills/kms-auth-and-rbac/SKILL.md)
- **Approval Engine & Cryptographic Integrity**: [.agents/skills/kms-approval-flow/SKILL.md](.agents/skills/kms-approval-flow/SKILL.md)
- **Version Deep-Cloning (`addVersion`)**: [.agents/skills/kms-version-cloning/SKILL.md](.agents/skills/kms-version-cloning/SKILL.md)
- **Virtual Mindmap Aggregation**: [.agents/skills/kms-virtual-mindmap/SKILL.md](.agents/skills/kms-virtual-mindmap/SKILL.md)
- **Database Migration & Seeding**: [.agents/skills/kms-db-seeder-migration/SKILL.md](.agents/skills/kms-db-seeder-migration/SKILL.md)
- **10 Documentation Sections**: [.agents/skills/kms-documentation-sections/SKILL.md](.agents/skills/kms-documentation-sections/SKILL.md)
- **Document Upload & SHA-256**: [.agents/skills/kms-document-upload/SKILL.md](.agents/skills/kms-document-upload/SKILL.md)
- **Global Omnibox Search Engine**: [.agents/skills/kms-global-search/SKILL.md](.agents/skills/kms-global-search/SKILL.md)
- **Hybrid Real-Time Notifications (DB + SSE)**: [.agents/skills/kms-notification-sse/SKILL.md](.agents/skills/kms-notification-sse/SKILL.md)
- **Hybrid RAG AI Chatbot Assistant**: [.agents/skills/kms-ai-chatbot/SKILL.md](.agents/skills/kms-ai-chatbot/SKILL.md)
- **Auto Document Generator (SDD & UAT + Section/ERD Auto-Fill)**: [.agents/skills/kms-auto-doc-generator/SKILL.md](.agents/skills/kms-auto-doc-generator/SKILL.md)
- **Interactive Product Tour (Driver.js RBAC-Aware)**: [.agents/skills/kms-product-tour/SKILL.md](.agents/skills/kms-product-tour/SKILL.md)
- **Clean Code & Anti-Spaghetti Refactoring**: [.agents/skills/kms-clean-code/SKILL.md](.agents/skills/kms-clean-code/SKILL.md)

---

## 4. Core Summary
1. **Tech Stack & Path Aliases**: Node.js v20+, TypeScript (Strict) with mandatory `@/*` path aliases (`0` relative `./` or `../` imports), Express.js, Prisma ORM, MySQL (UUID v4, 26 tables), `bcryptjs`, HttpOnly JWT cookies (`kms_token`), Server-Sent Events (SSE), and Interactive Swagger UI at `/api-docs` (non-production only).
2. **Immutability, Single Pipeline & Unified Single-Endpoint Media Upload**: Published versions are permanently read-only (`422 IMMUTABLE_VERSION`). An application can have at most ONE non-published version (`DRAFT`, `IN_REVIEW`, or `REJECTED`) at a time. Both **Projects** (`POST /projects` & `PUT /projects/:projectId` via field `image`) and **Applications** (`POST /applications` & `PUT /applications/:appId` via field `icon`) support direct single-endpoint image upload (`multipart/form-data` or `application/json`, max 10 MB, no SVG), and `POST /applications` auto-creates Version `1.0.0` DRAFT & auto-syncs `pic_id` to `user_applications` in `prisma.$transaction`.
3. **Atomic Transactions & Anti-N+1**: Deep-cloning (`addVersion` via pre-generated UUIDs + batch `createMany`), application auto-init, Unified All-in-One role creation/mutation (`POST /roles` & `PUT /roles/:roleId` calling `PermissionCache.refresh()` **after** transaction commit), and publish transitions must run in `prisma.$transaction`.
4. **Three Mandatory Guards, Contextual PIC Engine (`user_access`), User Active/Non-Active Status & Assignment-Driven Scoping**:
   - `authGuard` (validates HttpOnly JWT cookie + 0 ms `PermissionCache.isUserInactive` check → `403 ACCOUNT_DEACTIVATED` + `PermissionCache.isTokenStale` check on role/function change → `401 SESSION_INVALIDATED`; new users default to `ACTIVE` on `POST /users`, `ACTIVE`/`INACTIVE` status is managed on Edit User via `PUT /users/:userId`, and `PATCH /auth/tour-progress` persists `users.completed_tours`).
   - `requirePermission` (In-Memory 0 ms PBAC across 39 active Role Management permissions + Contextual PIC bypass when `applications.pic_id === req.user.userId`; `submit` uses `requireResourceAccess('application')` + `VersionService.submitForReview`, while 4-tier approval actions are hardcoded by explicit assignment).
   - `requireResourceAccess` & `ResourceScopeHelper` (4-Tier Hierarchy + Assignment-Driven Scoping: projects have structural leaders `pic_project_id`, `manager_id`, `vp_id` with no `user_projects` table; `ROLE_MANAGER` is strictly isolated to `function_id === user.functionId` via `AND`-combined filters so `?function_id=` cannot bypass division scope; roles below VP cannot create or move projects into another `function_id`; developers `ROLE_DEVELOPER` and custom roles like `ROLE_INTERN` assigned at `user_applications` automatically see their parent project and only their assigned applications; `user_access.can_submit_version` includes `isMember`).
5. **Strict Assignment 4-Tier Approval, Virtual Mindmap, Global Search, Executive Dashboard, & Hybrid Real-Time Notifications (DB + SSE)**:
   - Sequential 4-Tier Approval (`PIC -> PIC_PROJECT -> MANAGER -> VP`, stopping at `approval_tier_target`) is **hardcoded via explicit assignment** (`app.pic_id`, `project.pic_project_id`, `project.manager_id`, `project.vp_id`) with **Strict Audit** (no `APPROVAL_ACTION_*` PBAC checks, no division-role fallback, and **no `ROLE_SUPER_ADMIN` approval bypass**). `submitForReview` transitions `DRAFT`/`REJECTED` purely to `IN_REVIEW` (does **not** auto-approve Tier 1 `PIC`), validates 10-section & approval-chain assignee completeness (`422 INCOMPLETE_APPROVAL_CHAIN`), and notifies Tier 1 (`PIC`). The **Approval Inbox** menu (`/approvals`) is always visible to logged-in users and `GET /approvals/pending` returns only items in the user's approval chain (`SUPER_ADMIN` may monitor all `IN_REVIEW` read-only in `mode=all_in_review`).
   - Computed on-the-fly (`GET /applications/:appId/mindmap`, `GET /search`, `GET /dashboard/summary`, `GET /approvals/pending`).
   - Hybrid Notification Engine (`GET /notifications/stream`, `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `PATCH /notifications/:id/restore`, `DELETE /notifications/:id` with Soft Delete) persisting 12 notification types in MySQL (`notifications` table) + pushing real-time SSE via `SseManager` with explicit Reference UUIDs (`reference_type`, `reference_id`, `project_id`, `application_id`, `version_id`) for Frontend-driven routing (`/approvals` and deep-linked tabs `?tab=documents`, `?tab=verify`, `?tab=about`).
6. **4-Pillar Clean Architecture (`services/` + `helpers/` + `mappers/` + `utils/`)**:
   - **`src/controllers/`**: Thin HTTP request parsing & response formatting only (zero Prisma queries or business logic; includes split controllers `auto-doc.controller.ts`, `soldes-import.controller.ts`, `kms-doc-export.controller.ts`).
   - **`src/services/`**: Main business use-cases and `prisma.$transaction` orchestration (~150–250 lines per file).
   - **`src/helpers/`**: Shared/heavy business sub-routines (`ApprovalHelper`, `VersionHelper`, `VersionDiffHelper`, `RbacHelper`, `NotificationHelper`, `SectionSyncHelper`, `AiIngestionHelper`, `AiRagHelper`, `AutoDocHelper`, `SoldesImportHelper`, `KmsDocExportHelper`) so services stay concise.
   - **`src/mappers/`**: Domain-separated DTO / JSON formatters (`ProjectMapper`, `ApplicationMapper`, `ApprovalMapper`, `RbacMapper`, `NotificationMapper`).
   - **`src/utils/`**: Pure technical utilities (`AppError`, `ResourceScopeHelper`, `PermissionCache`, `SseManager`, `file-hash`, `crypto-integrity`, `pagination`, `api-response`).


<!-- antislop:start -->
## 5. antislop UI & Design System Enforcement (MANDATORY)
For all UI, layout, typography, components, and copywriting in `frontend/`, the AI Agent MUST strictly obey `.agents/antislop.md` and `DESIGN.md`.

- **UI / Visual Standard**: Follow `.agents/skills/antislop-ui/SKILL.md` (Zero generic purple-cyan gradients, zero excessive border-radius/pill buttons everywhere, zero dark-mode neon glows, zero cards-within-cards clutter).
- **Brand Palette (Pertamina Corporate)**: Primary `#0066B3` (Pertamina Blue), Accent `#C8102E` (Pertamina Red), Background `#F8FAFC`, Sidebar Navy `#072B5E` to `#12539A`.
- **Copywriting Standard**: Follow `.agents/skills/antislop-copywriting/SKILL.md` (Crisp, human, straightforward enterprise copy; zero robot boilerplate).
- **Design Ground Truth**: Read `DESIGN.md` before generating any Vue component or styling.
<!-- antislop:end -->
