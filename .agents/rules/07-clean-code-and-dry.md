# Anti-Spaghetti Code & DRY (Don't Repeat Yourself) Mandates

To ensure long-term maintainability, zero technical debt, and maximum developer velocity across the KMS backend codebase, all developers and AI coding agents **MUST** strictly adhere to the following clean code directives. Any violation will be flagged as an architecture defect.

---

## 1. The Core Philosophy: Clean, Readable & Single-Responsibility

1. **Anti-Spaghetti (4-Pillar Separation & Slim Services)**:
   - Request flow is strictly **one-way**:
     $$\text{Route} \longrightarrow \text{Middlewares (Guards)} \longrightarrow \text{Controller} \longrightarrow \text{Service} \longrightarrow \text{Helpers / Mappers / Utils / Prisma}$$
   - **Never skip layers**: Routes do not execute business logic. Controllers do not query the database. Services do not touch HTTP objects (`req`, `res`).
   - **Keep `src/services/` Slim & Focused**: Never bloat `src/services/*.service.ts` with DTO formatters (`to...Dto`), 170-line sub-routines, or custom error factories (`createError`).
     - Place **DTO / JSON Response Mappers** in `src/mappers/` (`project.mapper.ts`, `application.mapper.ts`, `approval.mapper.ts`, `rbac.mapper.ts`).
     - Place **Shared/Heavy Domain Sub-Routines** in `src/helpers/` (`approval.helper.ts`, `version.helper.ts`, `rbac.helper.ts`).
     - Place **Pure Technical Utilities & `AppError`** in `src/utils/` (`app-error.ts`, `resource-scope.ts`, `file-hash.ts`, `crypto-integrity.ts`, `pagination.ts`, `api-response.ts`).
2. **Mandatory `@/*` Path Aliases**:
   - All imports across `src/**/*.ts` **MUST** use `@/...` path aliases (e.g., `import { AppError } from '@/utils/app-error'`). Relative imports (`./` or `../`) are strictly forbidden.
3. **DRY (Don't Repeat Yourself)**:
   - If a piece of logic, query builder, data transformer, or validation rule is used in more than one place, extract it into `src/helpers/` or `src/utils/` immediately.
   - Do not copy-paste code blocks across different endpoints or services.

---

## 2. Anti-Spaghetti Code Rules

### Rule 2.1: Zero Database Queries & Business Logic in Controllers
* **Controllers must remain thin (< 40 lines per action)**.
* Controllers only:
  1. Extract and validate input (`req.params`, `req.query`, `req.body`, `req.user`).
  2. Call the corresponding `Service` method.
  3. Send HTTP response using `ApiResponse.success(res, ...)` or let errors propagate to `error.middleware.ts`.
* ❌ **FORBIDDEN IN CONTROLLERS**:
  - `prisma.<model>.findMany()`, `prisma.<model>.create()`, etc.
  - Complex branching (`if / else if / else` checking business rules).
  - Data shaping, hashing, or cryptographic calculations.

### Rule 2.2: Prohibition of "God Services" & "God Functions"
* **Maximum Method Size**: No function or method in `services/` should exceed **60 lines of code**, and `services/` files must not be bloated with helper methods.
* Extract supporting logic out of `src/services/` into `src/helpers/` and `src/utils/`:
  - Error Throwing $\rightarrow$ Use `AppError` from `@/utils/app-error` (`AppError.notFound(...)`, `AppError.forbidden(...)`, `AppError.badRequest(...)`, `AppError.conflict(...)`). Never write `private static createError` inside services!
  - Data Formatting / DTO Mapping $\rightarrow$ Domain mappers in `src/mappers/` (`@/mappers`: `ProjectMapper`, `ApplicationMapper`, `ApprovalMapper`, `RbacMapper`, `NotificationMapper`).
  - Version Immutability & Deep-Cloning $\rightarrow$ `VersionHelper` in `@/helpers/version.helper`.
  - Approval Sequence & Authority Checks $\rightarrow$ `ApprovalHelper` in `@/helpers/approval.helper`.
  - Resource Scoping Filters $\rightarrow$ `ResourceScopeHelper` in `@/utils/resource-scope`.

### Rule 2.3: Guard Clauses & Early Returns (Kill the "Pyramid of Doom")
* Never nest conditional blocks more than **2 levels deep**.
* Use **Guard Clauses (Early Return)**: Check failure conditions first and throw/return early.

```typescript
// ❌ BAD: Deeply nested pyramid of doom
async function badApprove(versionId: string, user: any) {
  if (versionId) {
    const version = await findVersion(versionId);
    if (version) {
      if (version.status === VERSION_STATUS.IN_REVIEW) {
        if (canUserApprove(user)) {
          // 4 levels of indentation!
          return executeApproval(version);
        } else {
          throw new Error('Forbidden');
        }
      } else {
        throw new Error('Not in review');
      }
    } else {
      throw new Error('Not found');
    }
  }
}

// ✅ GOOD: Clean early returns / guard clauses (Flat & Readable)
async function goodApprove(versionId: string, user: any) {
  if (!versionId) throw AppError.badRequest('MISSING_VERSION_ID', 'ID versi wajib diisi.');

  const version = await findVersion(versionId);
  if (!version) throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');
  if (version.status !== VERSION_STATUS.IN_REVIEW) {
    throw AppError.unprocessable('INVALID_VERSION_STATE', 'Versi tidak dalam status review.');
  }
  if (!canUserApprove(user)) throw AppError.forbidden('FORBIDDEN', 'Akses ditolak.');

  return executeApproval(version);
}
```

### Rule 2.4: Eliminate Magic Strings & Magic Numbers
* Never hardcode status strings, role names, or constant values directly in queries or logic.
* Always import and use centralized constants:
  - `SYSTEM_ROLES.SUPER_ADMIN` instead of `'ROLE_SUPER_ADMIN'`
  - `VERSION_STATUS.PUBLISHED` / `VERSION_STATUS.IN_REVIEW` instead of `'PUBLISHED'` / `'IN_REVIEW'`
  - `APPROVAL_TIER.PIC` instead of `'PIC'`
  - Permission constants from `src/constants/permissions.ts`.

---

## 3. DRY (Don't Repeat Yourself) Rules

### Rule 3.1: Domain-Separated DTO Mapping in `src/mappers/`
* Never manually assemble response objects in multiple places or bloat `src/services/*.service.ts` with private `format...Dto` methods.
* Always define explicit TypeScript DTO interfaces and centralize transformations inside domain-specific mappers in `src/mappers/` (`ProjectMapper`, `ApplicationMapper`, `ApprovalMapper`, `RbacMapper`):

```typescript
// ✅ DRY: Domain-specific Mapper in src/mappers/rbac.mapper.ts
export class RbacMapper {
  static toUserDto(user: any): UserItemDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role_code: user.role?.role_code ?? '',
      role_name: user.role?.role_name ?? '',
      division: user.function?.name ?? '',
      status: user.status
    };
  }
}
```

### Rule 3.2: Flat DTO Design (Avoid Over-Nesting)
* Favor **flat, shallow JSON payloads** over deeply nested objects for user and master entity representations.
* Do not return nested `{ role: { id, role_name }, function: { id, name } }` when a flat `{ role, role_name, division }` is simpler for frontend consumption and saves bandwidth.
* For permissions: Use wildcard `["*"]` for Super Admin rather than dumping 40+ redundant strings.

### Rule 3.3: Reusable Query Filters & Assignment-Driven Scoping in `src/utils/resource-scope.ts`
* Do not duplicate Prisma `where` clause filters across different service methods.
* Use `ResourceScopeHelper` (`src/utils/resource-scope.ts`) which supports both 4-tier hierarchy and dynamic assignment-driven roles (e.g., `ROLE_INTERN` / "Anak Magang" assigned at the application level via `user_applications`).

### Rule 3.4: Atomic Transactions Helper Pattern
* When executing multi-table mutations, always group the operation in a transaction block.
* Keep transaction callbacks focused strictly on database writes (`tx.<model>...`), avoiding external network calls or heavy CPU work inside the transaction boundary.

---

## 4. Code Review Checklist for Anti-Spaghetti & DRY

Before submitting or approving any pull request or code addition, run through this checklist:
- [ ] Is the controller completely free of Prisma queries and business logic?
- [ ] Are all functions under 60 lines of code?
- [ ] Are guard clauses / early returns used instead of nested `if/else` ladders?
- [ ] Is there any duplicated response shaping logic that should be unified in a DTO formatter?
- [ ] Are all magic strings and numbers replaced by constants?
- [ ] Are Prisma `findMany` and `count` executed concurrently via `Promise.all` in paginated endpoints?
- [ ] Are TypeScript types explicit, with **zero usage of blind `any`**?
- [ ] Are all user-facing messages in **Bahasa Indonesia**?
