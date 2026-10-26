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
import { prisma } from '../config/database';
import { ApiResponse } from '../utils/api-response';

export function requirePermission(permissionCode: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return ApiResponse.error(res, 'Unauthorized.', 'UNAUTHORIZED', 401);
    }

    // Super Admin Bypass
    if (req.user.roleCode === 'ROLE_SUPER_ADMIN') {
      return next();
    }

    // Check role_permissions pivot table
    const hasPermission = await prisma.role_permissions.findFirst({
      where: {
        role_id: req.user.roleId,
        permission: { permission_code: permissionCode }
      }
    });

    if (!hasPermission) {
      return ApiResponse.error(res, 'Access denied. Missing required permission.', 'FORBIDDEN', 403);
    }

    next();
  };
}
```

---

## 3. Resource Access Guard (`src/middlewares/resource.middleware.ts`)
```typescript
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';
import { ApiResponse } from '../utils/api-response';

export function requireResourceAccess(targetType: 'project' | 'application') {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return ApiResponse.error(res, 'Unauthorized.', 'UNAUTHORIZED', 401);
    if (req.user.roleCode === 'ROLE_SUPER_ADMIN') return next();

    const userId = req.user.userId;

    if (targetType === 'application') {
      const appId = req.params.appId;
      if (!appId) return ApiResponse.error(res, 'Application ID missing.', 'BAD_REQUEST', 400);

      // 1. Direct application assignment
      const direct = await prisma.user_applications.findUnique({
        where: { user_id_application_id: { user_id: userId, application_id: appId } }
      });
      if (direct) return next();

      // 2. Inherited project assignment
      const app = await prisma.applications.findUnique({ where: { id: appId }, select: { project_id: true } });
      if (app) {
        const inherited = await prisma.user_projects.findUnique({
          where: { user_id_project_id: { user_id: userId, project_id: app.project_id } }
        });
        if (inherited) return next();
      }

      return ApiResponse.error(res, 'You do not have access to this application.', 'FORBIDDEN_RESOURCE', 403);
    }

    if (targetType === 'project') {
      const projectId = req.params.projectId;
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
