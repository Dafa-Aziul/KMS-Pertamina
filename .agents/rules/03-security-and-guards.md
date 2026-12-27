# Security & Middleware Guards

Protected endpoints must pass through the pipeline in strict order:
1. `authGuard`: Validates HttpOnly cookie JWT (`HS256`) + checks 0 ms `PermissionCache.isUserInactive(userId)` (blocking `INACTIVE` / `NON-ACTIVE` users immediately) and `PermissionCache.isTokenStale(userId, iat)` (invalidating stale sessions after role/division/logout updates) $\rightarrow$ attaches `req.user`.
2. `requirePermission(code)`: Validates role permissions with 0 ms DB latency via In-Memory `PermissionCache` (plus contextual `req.appAccess` checks when already hydrated). Super Admin (`ROLE_SUPER_ADMIN`) bypasses. Covers ALL PBAC-managed modules (User Management, Role Management, Function, Project, Application, Version, Documents, and Approval Audit Logs/Integrity) across 39 active Role Management permissions. *(Note: `POST .../versions/:versionId/submit` uses `requireResourceAccess('application')` + explicit caller validation in `VersionService.submitForReview`, and 4-tier approval actions `POST /approvals/:versionId/action` use hardcoded strict-assignment checks in `ApprovalHelper` rather than `APPROVAL_ACTION_*` PBAC.)*
3. `requireResourceAccess('project' | 'application')`: Validates 4-tier hierarchical resource scoping (VP $\rightarrow$ Manager $\rightarrow$ PIC Project (`projects.pic_project_id`) $\rightarrow$ PIC (`applications.pic_id`)) + Assignment-Driven Scoping (`user_applications`). **Applies ONLY to hierarchical resources** (`project` and `application`). **Important Guard Order on `:appId` Routes**: Mount `requireResourceAccess('application')` **BEFORE** `requirePermission(...)` on `/applications/:appId/...` routes so `req.appAccess` is hydrated for contextual PIC/Member/Viewer enforcement (whereas `/projects/:projectId` routes use `requirePermission` before `requireResourceAccess('project')`). Non-hierarchical modules (`/users`, `/roles`, `/functions`, `/notifications`, `/dashboard`, `/approvals/pending`) do not use Guard 3 (`ProjectService.listProjects` & `ApplicationService.listApplications` combine `ResourceScopeHelper` filters using explicit `AND` so `?function_id=` cannot override Manager division boundaries, and roles below VP cannot create or move projects into another `function_id`).

### Critical Dynamic PBAC Directives:
- **Default Lockdown:** By default, User Management (`/users`) and Role Management (`/roles`) are inaccessible to VP, Manager, PIC Project, and PIC.
- **Dynamic Delegation & Unified Update:** Super Admin can flexibly grant or revoke any permission to any role at runtime via `PUT /api/v1/roles/:roleId/permissions`, or update role metadata and permissions simultaneously via `PUT /api/v1/roles/:roleId` (Unified All-in-One).
- **Project View-Only:** Roles with `PROJECT_VIEW` (e.g. PIC Project or PIC) can view/browse the projects catalog, but cannot create or modify projects unless granted `PROJECT_CREATE` or `PROJECT_UPDATE`.
- **Frontend Sync Contract:** The frontend queries `GET /api/v1/auth/me` on startup. Menus and action buttons render conditionally based on `permissions.includes(...)`, while the **Approval Inbox** menu (`/approvals`) is always shown to logged-in users and dynamically displays only items in their approval chain (`can_act_now` + strict assignment).

---

## 1. Auth Middleware & Cookie Extractor (`src/middlewares/auth.middleware.ts`)
```typescript
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env';
import { ApiResponse } from '@/utils/api-response';
import { AUTH_COOKIE_NAME, getAuthClearCookieOptions } from '@/utils/auth-cookie';
import { PermissionCache } from '@/utils/permission-cache';
import type { UserApplicationAccessDto } from '@/helpers/rbac.helper';

export interface UserSession {
  userId: string;
  email: string;
  name: string;
  roleId: string;
  roleCode: string;
  functionId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserSession;
      appAccess?: UserApplicationAccessDto;
    }
  }
}

export function authGuard(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (!token) {
    ApiResponse.error(res, 'Autentikasi diperlukan. Silakan login terlebih dahulu.', 'UNAUTHORIZED', 401);
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256']
    }) as UserSession & { iat?: number };

    if (PermissionCache.isUserInactive(decoded.userId)) {
      res.clearCookie(AUTH_COOKIE_NAME, getAuthClearCookieOptions());
      ApiResponse.error(
        res,
        'Akun pengguna Anda telah dinonaktifkan. Silakan hubungi Administrator.',
        'ACCOUNT_DEACTIVATED',
        403
      );
      return;
    }

    if (PermissionCache.isTokenStale(decoded.userId, decoded.iat)) {
      res.clearCookie(AUTH_COOKIE_NAME, getAuthClearCookieOptions());
      ApiResponse.error(
        res,
        'Hak akses atau divisi Anda telah diperbarui. Silakan login kembali.',
        'SESSION_INVALIDATED',
        401
      );
      return;
    }

    req.user = decoded;
    next();
  } catch (err) {
    ApiResponse.error(res, 'Sesi login tidak valid atau telah kedaluwarsa. Silakan login kembali.', 'INVALID_TOKEN', 401);
    return;
  }
}
```

---

## 2. Permission Guard (`src/middlewares/permission.middleware.ts`)
```typescript
import { Request, Response, NextFunction } from 'express';
import { PermissionCache } from '@/utils/permission-cache';
import { ApiResponse } from '@/utils/api-response';
import { SYSTEM_ROLES } from '@/constants/status';
import {
  CONTEXTUAL_PIC_EXCLUSIVE_PERMISSIONS,
  CONTEXTUAL_PIC_GRANTED_PERMISSIONS,
  CONTEXTUAL_VIEWER_BLOCKED_PERMISSIONS
} from '@/helpers/rbac.helper';

export function requirePermission(permissionCode: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      ApiResponse.error(res, 'Autentikasi diperlukan sebelum memeriksa izin akses.', 'UNAUTHORIZED', 401);
      return;
    }

    // 1. Super Admin bypass
    if (req.user.roleCode === SYSTEM_ROLES.SUPER_ADMIN) {
      next();
      return;
    }

    // 2. Contextual Application Scope Check (when req.appAccess is hydrated on :appId routes)
    if (req.appAccess) {
      if (
        req.appAccess.effective_role_in_app === 'VIEWER' &&
        CONTEXTUAL_VIEWER_BLOCKED_PERMISSIONS.has(permissionCode)
      ) {
        ApiResponse.error(res, 'Akses ditolak. Anda hanya memiliki akses baca pada aplikasi ini.', 'FORBIDDEN', 403);
        return;
      }

      if (
        CONTEXTUAL_PIC_EXCLUSIVE_PERMISSIONS.has(permissionCode) &&
        (req.appAccess.effective_role_in_app === 'MEMBER' || req.appAccess.effective_role_in_app === 'VIEWER')
      ) {
        ApiResponse.error(res, 'Akses ditolak. Hanya PIC Utama pada aplikasi ini atau pimpinan proyek yang berwenang melakukan aksi tersebut.', 'FORBIDDEN', 403);
        return;
      }

      if (
        (req.appAccess.is_pic || req.appAccess.is_pic_project) &&
        CONTEXTUAL_PIC_GRANTED_PERMISSIONS.has(permissionCode)
      ) {
        next();
        return;
      }
    }

    // 3. Standard In-Memory PBAC Check (0 ms DB Latency)
    const hasPermission = PermissionCache.hasPermission(req.user.roleId, permissionCode);
    if (!hasPermission) {
      ApiResponse.error(res, 'Akses ditolak. Anda tidak memiliki izin untuk melakukan aksi ini.', 'FORBIDDEN', 403);
      return;
    }

    next();
  };
}
```

---

## 3. Resource Access Guard (`src/middlewares/resource.middleware.ts`)
Implements 4-tier organizational scoping: VP $\rightarrow$ Manager $\rightarrow$ PIC Project $\rightarrow$ PIC.
*Note: Guard 3 is only attached to routes operating on a specific Project (`/projects/:projectId/...`) or Application (`/applications/:appId/...`). Global administrative modules (`/users`, `/roles`) do NOT use Guard 3.*

```typescript
import { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/database';
import { ApiResponse } from '@/utils/api-response';
import { SYSTEM_ROLES } from '@/constants/status';
import { RbacHelper } from '@/helpers/rbac.helper';

export function requireResourceAccess(targetType: 'project' | 'application') {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      ApiResponse.error(res, 'Autentikasi diperlukan sebelum memeriksa otorisasi sumber daya.', 'UNAUTHORIZED', 401);
      return;
    }

    const { userId, roleCode, functionId } = req.user;

    // RESOURCE SCOPE: APPLICATION (hydrates req.appAccess BEFORE Super Admin/VP bypass)
    if (targetType === 'application') {
      const appId = req.params.appId;
      if (!appId) {
        ApiResponse.error(res, 'ID aplikasi wajib disertakan.', 'BAD_REQUEST', 400);
        return;
      }

      const app = await prisma.applications.findUnique({
        where: { id: appId },
        select: {
          id: true,
          pic_id: true,
          project_id: true,
          project: { select: { function_id: true, pic_project_id: true, manager_id: true, vp_id: true } },
          members: { where: { user_id: userId }, select: { user_id: true } }
        }
      });

      if (!app) {
        ApiResponse.error(res, 'Aplikasi tidak ditemukan.', 'NOT_FOUND', 404);
        return;
      }

      const appAccess = RbacHelper.buildUserApplicationAccess(app, req.user);
      req.appAccess = appAccess;

      if (roleCode === SYSTEM_ROLES.SUPER_ADMIN || roleCode === SYSTEM_ROLES.VP) return next();
      if (roleCode === SYSTEM_ROLES.MANAGER) {
        if (app.project.function_id === functionId) return next();
        ApiResponse.error(res, 'Aplikasi ini tidak berada di bawah divisi Anda.', 'FORBIDDEN_RESOURCE', 403);
        return;
      }
      if (app.project.pic_project_id === userId || app.project.manager_id === userId || app.project.vp_id === userId) {
        return next();
      }
      if (appAccess.is_pic || appAccess.is_member) return next();

      // Custom Roles (e.g. ROLE_INTERN, Auditor, Viewer, Staff): Division-level GET read access
      if (roleCode !== SYSTEM_ROLES.DEVELOPER && roleCode !== SYSTEM_ROLES.PIC_PROJECT) {
        if (req.method === 'GET' && app.project.function_id === functionId) return next();
      }

      ApiResponse.error(res, 'Anda tidak memiliki hak akses ke aplikasi ini.', 'FORBIDDEN_RESOURCE', 403);
      return;
    }

    if (roleCode === SYSTEM_ROLES.SUPER_ADMIN || roleCode === SYSTEM_ROLES.VP) return next();

    // RESOURCE SCOPE: PROJECT
    if (targetType === 'project') {
      const projectId = req.params.projectId;
      if (!projectId) {
        ApiResponse.error(res, 'ID proyek wajib disertakan.', 'BAD_REQUEST', 400);
        return;
      }

      const project = await prisma.projects.findUnique({
        where: { id: projectId },
        select: { id: true, function_id: true, pic_project_id: true, manager_id: true, vp_id: true }
      });

      if (!project) {
        ApiResponse.error(res, 'Proyek tidak ditemukan.', 'NOT_FOUND', 404);
        return;
      }

      if (roleCode === SYSTEM_ROLES.MANAGER) {
        if (project.function_id === functionId || project.manager_id === userId) return next();
        ApiResponse.error(res, 'Proyek ini tidak berada di bawah divisi Anda.', 'FORBIDDEN_RESOURCE', 403);
        return;
      }
      if (project.pic_project_id === userId || project.manager_id === userId || project.vp_id === userId) {
        return next();
      }
      if (roleCode !== SYSTEM_ROLES.DEVELOPER && roleCode !== SYSTEM_ROLES.PIC_PROJECT) {
        if (project.function_id === functionId) return next();
      }

      const hasAssignedAppInProject = await prisma.applications.findFirst({
        where: {
          project_id: projectId,
          OR: [{ pic_id: userId }, { members: { some: { user_id: userId } } }]
        },
        select: { id: true }
      });
      if (hasAssignedAppInProject) return next();

      ApiResponse.error(res, 'Anda tidak memiliki hak akses ke proyek ini.', 'FORBIDDEN_RESOURCE', 403);
      return;
    }

    next();
  };
}
```

---

## 4. Strict Application Isolation & Dual-Directional User Assignment

1. **Strict Application Isolation**:
   - Any collaborator developer assigned via `user_applications` (including cross-division loaned engineers, e.g. IT developer working on a Finance app) receives access **ONLY to that specific application** (and can view its parent project container automatically, while other sibling applications in that project/division remain hidden).
   - Submitting a draft version for review (`POST .../versions/:versionId/submit`) is allowed for `ROLE_SUPER_ADMIN`, `app.pic_id`, `project.pic_project_id`, and assigned application members (`isMember` via `user_applications`). However, Tier 1 (`PIC`) approval authority belongs strictly to `applications.pic_id`.

2. **Dual-Directional Assignment Workflow**:
   - **Operational Field Entry (Self-Service)**: PIC Project and PIC can manage their application developer team directly via:
     - `POST /applications/:appId/users` (assign members)
     - `DELETE /applications/:appId/users/:userId` (remove members)
   - **Centralized Onboarding Entry**: Super Admin can assign applications directly when onboarding a new user via the User Management interface.
   - **Auto-Sync on App Creation**: Creating an application (`POST /applications`) automatically synchronizes `pic_id` into `user_applications` inside an atomic transaction.
