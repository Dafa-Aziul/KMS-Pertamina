# Security & Middleware Guards

Protected endpoints must pass through the pipeline in strict order:
1. `authGuard`: Validates HttpOnly cookie JWT + checks 0 ms `PermissionCache.isUserInactive(userId)` (blocking `INACTIVE` / `NON-ACTIVE` users immediately) $\rightarrow$ attaches `req.user`.
2. `requirePermission(code)`: Validates role permissions with 0 ms DB latency via In-Memory `PermissionCache`. Super Admin (`ROLE_SUPER_ADMIN`) bypasses. Covers ALL PBAC-managed modules (User Management, Role Management, Function, Project, Application, Version, Documents, and Approval Audit Logs/Integrity) across 39 active Role Management permissions. *(Note: `POST .../versions/:versionId/submit` uses `requireResourceAccess('application')` + explicit caller validation in `VersionService.submitForReview`, and 4-tier approval actions `POST /approvals/:versionId/action` use hardcoded strict-assignment checks in `ApprovalHelper` rather than `APPROVAL_ACTION_*` PBAC.)*
3. `requireResourceAccess('project' | 'application')`: Validates 4-tier hierarchical resource scoping (VP $\rightarrow$ Manager $\rightarrow$ PIC Project (`projects.pic_project_id`) $\rightarrow$ PIC (`applications.pic_id`)) + Assignment-Driven Scoping (`user_applications`). **Applies ONLY to hierarchical resources** (`project` and `application`). Non-hierarchical modules (`/users`, `/roles`, `/functions`, `/notifications`, `/dashboard`, `/approvals/pending`) do not use Guard 3 (`ProjectService.listProjects` & `ApplicationService.listApplications` combine `ResourceScopeHelper` filters using explicit `AND` so `?function_id=` cannot override Manager division boundaries, and roles below VP cannot create or move projects into another `function_id`).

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
import { ApiResponse } from '../utils/api-response';

export interface UserSession {
  userId: string;
  email: string;
  roleId: string;
  roleCode: string;
  functionId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserSession;
    }
  }
}

export function authGuard(req: Request, res: Response, next: NextFunction) {
  // Extract token from HttpOnly cookie
  const token = req.cookies?.kms_token;

  if (!token) {
    return ApiResponse.error(res, 'Authentication required. No session cookie found.', 'UNAUTHORIZED', 401);
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as UserSession;
    req.user = decoded;
    next();
  } catch (err) {
    return ApiResponse.error(res, 'Invalid or expired session token.', 'INVALID_TOKEN', 401);
  }
}
```

---

## 2. Permission Guard (`src/middlewares/permission.middleware.ts`)
```typescript
import { Request, Response, NextFunction } from 'express';
import PermissionCache from '../utils/permission-cache';
import { ApiResponse } from '../utils/api-response';

export function requirePermission(permissionCode: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return ApiResponse.error(res, 'Unauthorized.', 'UNAUTHORIZED', 401);
    }

    // 1. Super Admin Programmatic Bypass
    if (req.user.roleCode === 'ROLE_SUPER_ADMIN') {
      return next();
    }

    // 2. High-Performance In-Memory Check (0 ms DB Latency)
    const hasPermission = PermissionCache.hasPermission(req.user.roleId, permissionCode);
    if (!hasPermission) {
      return ApiResponse.error(res, 'Access denied. Missing required permission.', 'FORBIDDEN', 403);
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
import { prisma } from '../config/database';
import { ApiResponse } from '../utils/api-response';

export function requireResourceAccess(targetType: 'project' | 'application') {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return ApiResponse.error(res, 'Unauthorized.', 'UNAUTHORIZED', 401);

    const { userId, roleCode, functionId } = req.user;

    // 1. Super Admin & VP Bypass (Cross-function & cross-project)
    if (roleCode === 'ROLE_SUPER_ADMIN' || roleCode === 'ROLE_VP') {
      return next();
    }

    // ==========================================
    // RESOURCE SCOPE: APPLICATION
    // ==========================================
    if (targetType === 'application') {
      const appId = req.params.appId;
      if (!appId) return ApiResponse.error(res, 'Application ID missing.', 'BAD_REQUEST', 400);

      const app = await prisma.applications.findUnique({
        where: { id: appId },
        select: { id: true, pic_id: true, project_id: true, project: { select: { function_id: true, pic_project_id: true } } }
      });

      if (!app) return ApiResponse.error(res, 'Application not found.', 'NOT_FOUND', 404);

      // 2. Manager Rule: Unlocks all applications inside their own Division/Function
      if (roleCode === 'ROLE_MANAGER') {
        if (app.project.function_id === functionId) return next();
        return ApiResponse.error(res, 'Application does not belong to your division.', 'FORBIDDEN_RESOURCE', 403);
      }

      // 3. PIC Project Rule: Unlocks all applications under their assigned project
      if (app.project.pic_project_id === userId) return next();

      // 4. PIC / Developer Rule: Unlocks specifically assigned applications
      if (app.pic_id === userId) return next();
      const appAssignment = await prisma.user_applications.findUnique({
        where: { user_id_application_id: { user_id: userId, application_id: appId } }
      });
      if (appAssignment) return next();

      return ApiResponse.error(res, 'You do not have access to this application.', 'FORBIDDEN_RESOURCE', 403);
    }

    // ==========================================
    // RESOURCE SCOPE: PROJECT
    // ==========================================
    if (targetType === 'project') {
      const projectId = req.params.projectId;
      if (!projectId) return ApiResponse.error(res, 'Project ID missing.', 'BAD_REQUEST', 400);

      const project = await prisma.projects.findUnique({
        where: { id: projectId },
        select: { id: true, function_id: true, pic_project_id: true }
      });

      if (!project) return ApiResponse.error(res, 'Project not found.', 'NOT_FOUND', 404);

      // 2. Manager Rule: Unlocks all projects inside their own Division/Function
      if (roleCode === 'ROLE_MANAGER') {
        if (project.function_id === functionId) return next();
        return ApiResponse.error(res, 'Project does not belong to your division.', 'FORBIDDEN_RESOURCE', 403);
      }

      // 3. PIC Project Rule: Assigned to this specific project
      if (project.pic_project_id === userId) return next();

      // 4. Child Application Assignment Rule: PIC or member of any app in this project can view parent project
      const hasAssignedAppInProject = await prisma.applications.findFirst({
        where: {
          project_id: projectId,
          OR: [{ pic_id: userId }, { members: { some: { user_id: userId } } }]
        },
        select: { id: true }
      });
      if (hasAssignedAppInProject) return next();

      return ApiResponse.error(res, 'You do not have access to this project.', 'FORBIDDEN_RESOURCE', 403);
    }

    next();
  };
}
```

---

## 4. Strict Application Isolation & Dual-Directional User Assignment

1. **Strict Application Isolation**:
   - Any collaborator developer assigned via `user_applications` (including cross-division loaned engineers, e.g. IT developer working on a Finance app) receives access **ONLY to that specific application**.
   - They cannot view, list, or access other applications or the parent project in that division.
   - `applications.pic_id` represents the **Single Responsible PIC** who holds the sole authority to submit draft documentation to the approval pipeline (Tier 1).

2. **Dual-Directional Assignment Workflow**:
   - **Operational Field Entry (Self-Service)**: PIC Project and PIC can manage their application developer team directly via:
     - `POST /applications/:appId/users` (assign members)
     - `DELETE /applications/:appId/users/:userId` (remove members)
   - **Centralized Onboarding Entry**: Super Admin can assign applications directly when onboarding a new user via the User Management interface.
   - **Auto-Sync on App Creation**: Creating an application (`POST /applications`) automatically synchronizes `pic_id` into `user_applications` inside an atomic transaction.
