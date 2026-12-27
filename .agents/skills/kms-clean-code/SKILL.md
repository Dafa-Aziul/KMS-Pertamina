---
name: kms-clean-code
description: >-
  Use this skill when auditing, refactoring, or authoring backend code in KMS to eliminate spaghetti code,
  enforce DRY (Don't Repeat Yourself) principles, separate Domain Helpers (`src/helpers/`) and Technical Utilities (`src/utils/`)
  from Services (`src/services/`), enforce `@/*` path aliases, and maintain clean Flat DTOs.
---

# KMS Clean Code & Anti-Spaghetti Refactoring Runbook

This skill provides step-by-step instructions and recipes for detecting code smells, refactoring spaghetti logic, and enforcing strict DRY patterns across the KMS backend codebase.

---

## 1. Strict 4-Pillar Responsibility Boundaries (`services/` vs `helpers/` vs `mappers/` vs `utils/`)

To prevent `src/services/*.service.ts` from becoming bloated 600-line files, strictly separate responsibilities across four folders:

1. **`src/services/*.service.ts` (Main Business Use-Cases & Atomic Transactions)**
   - Contains **only** public business methods (`list`, `getById`, `create`, `update`, `delete`, `submitForReview`, etc.) and `prisma.$transaction` blocks.
   - **NEVER** define `private static createError(...)` or `private static format...Dto(...)` inside a Service!
2. **`src/helpers/*.helper.ts` (Shared / Heavy Business Sub-Routines)**
   - `src/helpers/approval.helper.ts` (`ApprovalHelper`): Multi-tier sequence calculation (`getCurrentCycleApprovedTiers`, `determineNextPendingTier`, `canUserApproveTier`, `verifyApproverAuthority`).
   - `src/helpers/version.helper.ts` (`VersionHelper`): Immutability guard (`verifyEditableVersion`) and 10-section batch `createMany` deep-cloning (`deepCloneVersionSections`).
   - `src/helpers/version-diff.helper.ts` (`VersionDiffHelper`): Cross-version structured diff computation.
   - `src/helpers/rbac.helper.ts` (`RbacHelper`): Permission ID/code resolution (`resolvePermissions`) & `user_access` builder (`buildUserApplicationAccess`).
   - `src/helpers/notification.helper.ts` (`NotificationHelper`): 12-type post-commit DB + SSE notification dispatcher.
   - `src/helpers/ai-ingestion.helper.ts` & `src/helpers/ai-rag.helper.ts`: AI RAG indexing, chunking, retrieval, and guardrails.
   - `src/helpers/auto-doc.helper.ts`, `soldes-import.helper.ts`, `kms-doc-export.helper.ts`, `section-sync.helper.ts`: Auto-Doc / SolDes / Export sidecar orchestration helpers.
3. **`src/mappers/*.mapper.ts` (Domain-Separated DTO / JSON Response Formatters)**
   - `src/mappers/project.mapper.ts` (`ProjectMapper`): `toFunctionDto`, `toProjectDto`.
   - `src/mappers/application.mapper.ts` (`ApplicationMapper`): `toApplicationDto`, `toVersionDto`, `toFeatureDto`, `toDocumentDto` (converts `BigInt` `file_size` to `Number`).
   - `src/mappers/approval.mapper.ts` (`ApprovalMapper`): `toApprovalLogDto`, `toPendingInboxItemDto`, `mapGroupByCount`.
   - `src/mappers/rbac.mapper.ts` (`RbacMapper`): `toAuthResponseDto`, `toUserDto`, `toRoleDto`.
   - `src/mappers/notification.mapper.ts` (`NotificationMapper`): `toNotificationDto`.
4. **`src/utils/*.ts` (Pure Technical Utilities & `AppError`)**
   - `src/utils/app-error.ts` (`AppError`): Strongly-typed HTTP exception class (`AppError.badRequest`, `AppError.unauthorized`, `AppError.forbidden`, `AppError.notFound`, `AppError.conflict`, `AppError.unprocessable`).
   - `src/utils/resource-scope.ts` (`ResourceScopeHelper`): Centralized Prisma `where` clause builders for 4-tier & assignment-driven scoping.
   - `src/utils/file-hash.ts`: Streaming SHA-256 (`calculateFileHash`), `copyVersionFiles`, `resolveSafeStoragePath`, and safe file cleanup (`deleteFileSafe`, `deleteDirectorySafe`).
   - `src/utils/crypto-integrity.ts`: Canonical JSON SHA-256 & HMAC-SHA256 snapshot signer.
   - `src/utils/auth-cookie.ts`, `permission-cache.ts`, `sse-manager.ts`, `sidecar-job-store.ts`, `platform-guide-loader.ts`, `ai-provider.ts`, `ai-queue.ts`, `ai-cache.ts`, `ai-audit-logger.ts`, `vector-store.ts`.

---

## 2. Code Smells & Immediate Fix Recipes

### Smell 1: The Bloated Controller (Fat Controller, Anemic Service)
* **Symptom**: A controller method has 50+ lines, imports `prisma`, runs queries, validates domain state, and catches specific database error codes.
* **Refactoring Recipe**:
  1. Move all `prisma.*` queries and business rule checks into `src/services/<domain>.service.ts`.
  2. Keep the controller method under 25 lines using `@/*` path aliases:
     ```typescript
     import { Request, Response, NextFunction } from 'express';
     import { ProjectService } from '@/services/project.service';
     import { ApiResponse } from '@/utils/api-response';
     import { parsePaginationParams } from '@/utils/pagination';

     export class ProjectController {
       static async listProjects(req: Request, res: Response, next: NextFunction) {
         try {
           const pagination = parsePaginationParams(req.query);
           const result = await ProjectService.listProjects(req.user!, pagination);
           return ApiResponse.success(res, 'Daftar proyek berhasil diambil.', result.items, 200, result.meta);
         } catch (error) {
           next(error);
         }
       }
     }
     ```

### Smell 2: Bloated Service with Inline DTO Formatters & `createError`
* **Symptom**: A service file has `private static createError(...)`, `private static format...Dto(...)`, and 150-line helper methods mixed with core business logic.
* **Refactoring Recipe**:
  1. Replace all `createError` or `const error: any = new Error(...)` with `AppError` from `@/utils/app-error`.
  2. Move DTO mapping into domain-separated mappers in `src/mappers/` (`@/mappers`).
  3. Move domain calculation helpers into `@/helpers/<domain>.helper`.

### Smell 3: Pyramid of Doom (Nested If/Else)
* **Refactoring Recipe**:
  1. Invert conditions to create **Guard Clauses (Early Exit)** with `AppError`:
     ```typescript
     if (!project) throw AppError.notFound('PROJECT_NOT_FOUND', 'Proyek tidak ditemukan.');
     if (project.function_id !== user.functionId) throw AppError.forbidden('FORBIDDEN_RESOURCE', 'Akses ditolak.');
     ```

---

## 3. Standard Slim Service Template

Every service class in `src/services/` **MUST** follow this slim, clean pattern:

```typescript
import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { AppError } from '@/utils/app-error';
import { ResourceScopeHelper } from '@/utils/resource-scope';
import { PaginationParams, buildPaginationMeta } from '@/utils/pagination';
import { ProjectMapper } from '@/mappers';

export class ProjectService {
  static async listProjects(user: UserSession, pagination: PaginationParams) {
    const where = ResourceScopeHelper.buildProjectScopeWhere(user);

    const [rows, total] = await Promise.all([
      prisma.projects.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { [pagination.sortBy]: pagination.sortOrder },
        include: { function: { select: { id: true, name: true } } }
      }),
      prisma.projects.count({ where })
    ]);

    return {
      items: rows.map((row) => ProjectMapper.toProjectDto(row)),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit)
    };
  }
}
```

---

## 4. Verification Protocol

When refactoring or adding new features:
1. **Build & Resolve `@/*` Path Aliases**:
   ```bash
   npm run build
   npx tsc --noEmit
   ```
2. **Review Checklist**:
   - Are all imports using `@/*` path aliases (zero `./` or `../`)?
   - Are DTO mappers placed in `src/mappers/` and domain helpers in `src/helpers/` instead of `src/services/`?
   - Is `AppError` used everywhere instead of untyped `new Error(...)`?
   - Are all user-facing messages in **Bahasa Indonesia**?
