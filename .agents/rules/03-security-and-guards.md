# Security & Middleware Guards

Protected endpoints must pass through the pipeline in strict order:
1. `authGuard`: Validates HttpOnly cookie JWT $\rightarrow$ attaches `req.user`.
2. `requirePermission(code)`: Validates role permissions from DB or token. Super Admin (`ROLE_SUPER_ADMIN`) bypasses.
3. `requireResourceAccess('project' | 'application')`: Validates user assignment in `user_projects` or `user_applications`.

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
Implements 4-tier organizational scoping: VP $\rightarrow$ Manager $\rightarrow$ Team Leader $\rightarrow$ PIC.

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
        select: { id: true, project_id: true, project: { select: { function_id: true } } }
      });

      if (!app) return ApiResponse.error(res, 'Application not found.', 'NOT_FOUND', 404);

      // 2. Manager Rule: Unlocks all applications inside their own Division/Function
      if (roleCode === 'ROLE_MANAGER') {
        if (app.project.function_id === functionId) return next();
        return ApiResponse.error(res, 'Application does not belong to your division.', 'FORBIDDEN_RESOURCE', 403);
      }

      // 3. Team Leader Rule: Unlocks all applications under their assigned project
      const projectAssignment = await prisma.user_projects.findUnique({
        where: { user_id_project_id: { user_id: userId, project_id: app.project_id } }
      });
      if (projectAssignment) return next();

      // 4. PIC / Developer Rule: Unlocks specifically assigned applications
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
        select: { id: true, function_id: true }
      });

      if (!project) return ApiResponse.error(res, 'Project not found.', 'NOT_FOUND', 404);

      // 2. Manager Rule: Unlocks all projects inside their own Division/Function
      if (roleCode === 'ROLE_MANAGER') {
        if (project.function_id === functionId) return next();
        return ApiResponse.error(res, 'Project does not belong to your division.', 'FORBIDDEN_RESOURCE', 403);
      }

      // 3. Team Leader Rule: Assigned to this specific project
      const assigned = await prisma.user_projects.findUnique({
        where: { user_id_project_id: { user_id: userId, project_id: projectId } }
      });
      if (assigned) return next();

      return ApiResponse.error(res, 'You do not have access to this project.', 'FORBIDDEN_RESOURCE', 403);
    }

    next();
  };
}
```
