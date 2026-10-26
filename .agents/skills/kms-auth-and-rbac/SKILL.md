---
name: kms-auth-and-rbac
description: >-
  Use this skill when implementing, testing, or modifying the backend Authentication (HttpOnly JWT Cookies)
  and 2-Tier Dynamic RBAC engine in KMS, including In-Memory PermissionCache (0 ms Action Guard),
  Hierarchical Resource Scoping (VP cross-function, Manager per function, Team Leader per project, PIC per app),
  runtime permission mutation, and frontend sync contracts.
---

# KMS Authentication & Dynamic RBAC Runbook (`kms-auth-and-rbac`)

This skill defines the technical directives, database schema, algorithms, and security guards required for managing Authentication and Dynamic Role-Based Access Control (PBAC + Hierarchical Resource Scoping) in the KMS Backend.

---

## 1. Enterprise Access Hierarchy & Scoping Principles

KMS strictly enforces a **Two-Tier Security Model**:
1. **Tier 1: Action-Level PBAC (What can you do?):** Evaluated via granular `permissions` mapped to `roles`.
2. **Tier 2: Resource-Level Scoping (Where can you do it?):** Evaluated via the enterprise organizational tree.

### The 4-Tier Organizational Scope Matrix

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. SUPER ADMIN (Bypass All)                                                 │
│    - Programmatic bypass across all divisions, projects, and apps.           │
├─────────────────────────────────────────────────────────────────────────────┤
│ 2. VICE PRESIDENT (ROLE_VP) — Cross-Function / Enterprise-Wide              │
│    - Automatically unlocks ALL Projects and Applications in ANY Function.   │
├─────────────────────────────────────────────────────────────────────────────┤
│ 3. MANAGER (ROLE_MANAGER) — Function-Level Scope                            │
│    - Automatically unlocks ALL Projects and Applications inside their       │
│      assigned Division (users.function_id == projects.function_id).         │
├─────────────────────────────────────────────────────────────────────────────┤
│ 4. TEAM LEADER (ROLE_TEAM_LEADER / ROLE_ASST_MANAGER) — Project-Level Scope │
│    - Assigned to 1 specific Project (via user_projects).                    │
│    - Automatically unlocks the Project and ALL Applications inside it.      │
├─────────────────────────────────────────────────────────────────────────────┤
│ 5. PIC / DEVELOPER (ROLE_PIC) — Application-Level Scope                     │
│    - Assigned to specific Applications (via user_applications).             │
│    - Unlocks ONLY the explicitly assigned application(s).                   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Database Schema: 6 Core Security Tables

All primary keys use UUID v4 (`VARCHAR(36)`). Timestamps use `DATETIME(3)`.

```mermaid
erDiagram
    functions ||--o{ users : "employs"
    functions ||--o{ projects : "contains"
    roles ||--o{ users : "assigned_to"
    roles ||--o{ role_permissions : "granted"
    permissions ||--o{ role_permissions : "includes"
    users ||--o{ user_projects : "assigned_to"
    projects ||--o{ user_projects : "manages"
    users ||--o{ user_applications : "assigned_to"
    applications ||--o{ user_applications : "manages"
    projects ||--o{ applications : "contains"
```

### Table Specifications

#### 1. `roles` (System Role Catalog)
- `id` (VARCHAR(36), PK)
- `name` (VARCHAR(100), e.g. "Department Manager")
- `role_code` (VARCHAR(50), UNIQUE: `ROLE_SUPER_ADMIN`, `ROLE_VP`, `ROLE_MANAGER`, `ROLE_TEAM_LEADER`, `ROLE_PIC`)
- `description` (TEXT)

#### 2. `permissions` (Granular Action Catalog — 48 Master Permissions)
- `id` (VARCHAR(36), PK)
- `name` (VARCHAR(100))
- `permission_code` (VARCHAR(100), UNIQUE: e.g. `APPLICATION_CREATE`, `DOC_SECTION_FILES_UPLOAD`)
- `module_group` (VARCHAR(50): `FUNCTION`, `PROJECT`, `APPLICATION`, `VERSION`, `APPROVAL`, `DOCS`, `RBAC`)
- `description` (TEXT)

#### 3. `role_permissions` (Pivot Table for Runtime PBAC Mutation)
- `id` (VARCHAR(36), PK)
- `role_id` (VARCHAR(36), FK `roles.id`)
- `permission_id` (VARCHAR(36), FK `permissions.id`)
- `@@unique([role_id, permission_id])`

#### 4. `users` (User Accounts)
- `id` (VARCHAR(36), PK)
- `function_id` (VARCHAR(36), FK `functions.id` — Home Division)
- `role_id` (VARCHAR(36), FK `roles.id`)
- `full_name` (VARCHAR(150))
- `email` (VARCHAR(150), UNIQUE)
- `password_hash` (VARCHAR(255) — pure JS `bcryptjs`)
- `is_active` (BOOLEAN, default true)

#### 5. `user_projects` (Pivot: Project Scope for Team Leaders)
- `id` (VARCHAR(36), PK)
- `user_id` (VARCHAR(36), FK `users.id`)
- `project_id` (VARCHAR(36), FK `projects.id`)
- `@@unique([user_id, project_id])`

#### 6. `user_applications` (Pivot: Application Scope for PIC / Devs)
- `id` (VARCHAR(36), PK)
- `user_id` (VARCHAR(36), FK `users.id`)
- `application_id` (VARCHAR(36), FK `applications.id`)
- `@@unique([user_id, application_id])`

---

## 3. The 3 Mandatory Middleware Guards Pipeline

Every protected route in KMS **MUST** execute the guards in strict sequence:

```mermaid
flowchart LR
    REQ[HTTP Request] --> G1[Guard 1: authGuard]
    G1 -->|Valid HttpOnly Cookie| G2["Guard 2: requirePermission(CODE)"]
    G2 -->|Role Has Permission via Memory Cache| G3["Guard 3: requireResourceAccess(Scope)"]
    G3 -->|Scope Verified / Inherited| CTL[Controller -> Service]
```

---

### 3.1. Guard 1: Authentication Guard (`src/middlewares/auth.middleware.ts`)
Enforces strict HttpOnly Cookie verification (`kms_token`).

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

### 3.2. Guard 2: Action Permission Guard (`src/middlewares/permission.middleware.ts`)
Evaluates permissions with **0 ms DB overhead** using the in-memory cache.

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

### 3.3. Guard 3: Hierarchical Resource Scoping Guard (`src/middlewares/resource.middleware.ts`)
Implements the 4-tier organizational access logic: VP $\rightarrow$ Manager $\rightarrow$ Team Leader $\rightarrow$ PIC.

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

      // Fetch parent project and function of the application
      const app = await prisma.applications.findUnique({
        where: { id: appId },
        select: { id: true, project_id: true, project: { select: { function_id: true } } }
      });

      if (!app) {
        return ApiResponse.error(res, 'Application not found.', 'NOT_FOUND', 404);
      }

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

      if (!project) {
        return ApiResponse.error(res, 'Project not found.', 'NOT_FOUND', 404);
      }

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

---

## 4. In-Memory `PermissionCache` Implementation (`src/utils/permission-cache.ts`)

To eliminate repeated DB queries on every request:
1. `initialize()` hydrates the in-memory map during server bootstrap.
2. `hasPermission()` performs $O(1)$ lookups in RAM.
3. `refresh()` invalidates and re-syncs the cache when Super Admin modifies permissions.

```typescript
import { prisma } from '../config/database';

export class PermissionCache {
  private static cache = new Map<string, Set<string>>();

  /**
   * Hydrates permissions from MySQL into Node.js heap memory
   * Called in src/server.ts before app.listen()
   */
  static async initialize(): Promise<void> {
    const rolePerms = await prisma.role_permissions.findMany({
      include: { permission: true }
    });

    this.cache.clear();

    for (const rp of rolePerms) {
      if (!this.cache.has(rp.role_id)) {
        this.cache.set(rp.role_id, new Set());
      }
      this.cache.get(rp.role_id)!.add(rp.permission.permission_code);
    }

    console.log(`✅ [PermissionCache] Hydrated ${rolePerms.length} permissions across ${this.cache.size} roles.`);
  }

  /**
   * Fast O(1) in-memory permission check (0 ms DB latency)
   */
  static hasPermission(roleId: string, permissionCode: string): boolean {
    const permissions = this.cache.get(roleId);
    return permissions ? permissions.has(permissionCode) : false;
  }

  /**
   * Invalidation & Re-hydration hook triggered upon role mutation
   */
  static async refresh(): Promise<void> {
    await this.initialize();
  }
}

export default PermissionCache;
```

### Server Startup Integration (`src/server.ts`)

```typescript
import app from './app';
import { prisma } from './config/database';
import PermissionCache from './utils/permission-cache';

const PORT = process.env.PORT || 5000;

async function bootstrap() {
  try {
    await prisma.$connect();
    // Warm up permission cache before accepting user requests
    await PermissionCache.initialize();

    app.listen(PORT, () => {
      console.log(`🚀 KMS Backend running on port ${PORT}`);
    });
  } catch (error) {
    console.error('❌ Failed to bootstrap KMS server:', error);
    process.exit(1);
  }
}

bootstrap();
```

---

## 5. Runtime Role Permission Mutation Service

When Super Admin modifies a role's permissions via `PUT /api/v1/roles/:roleId/permissions`, execute the mutation inside an atomic transaction and trigger cache invalidation:

```typescript
// src/services/role.service.ts
import { prisma } from '../config/database';
import PermissionCache from '../utils/permission-cache';

export async function updateRolePermissions(roleId: string, permissionIds: string[]) {
  return await prisma.$transaction(async (tx) => {
    // 1. Wipe existing role permissions
    await tx.role_permissions.deleteMany({
      where: { role_id: roleId }
    });

    // 2. Insert new permission mappings
    const mappings = permissionIds.map(permId => ({
      role_id: roleId,
      permission_id: permId
    }));

    await tx.role_permissions.createMany({
      data: mappings
    });

    // 3. Immediately refresh In-Memory Cache
    await PermissionCache.refresh();

    return { success: true, total_granted: mappings.length };
  });
}
```

---

## 6. Authentication API Endpoints & Response Contracts

### 6.1. Login: `POST /api/v1/auth/login`
- **Request Body:** `{ email, password }`
- **Action:** Validates bcrypt password hash, signs JWT, sets HttpOnly cookie:
  ```typescript
  res.cookie('kms_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000 // 1 day
  });
  ```

### 6.2. Logout: `POST /api/v1/auth/logout`
- **Action:** Clears HttpOnly cookie `kms_token`.

### 6.3. User Session Profile: `GET /api/v1/auth/me`
- **Guards:** `authGuard`
- **Response Payload:** Returns user identity and the flat array of permission strings used by the frontend:
  ```json
  {
    "success": true,
    "message": "User session profile retrieved",
    "data": {
      "user": {
        "id": "usr-8f33-4b3c",
        "full_name": "Budi Santoso",
        "email": "budi@perusahaan.com",
        "role_code": "ROLE_TEAM_LEADER",
        "function_id": "fn-it-digital-001"
      },
      "permissions": [
        "APPLICATION_VIEW",
        "APPLICATION_CREATE",
        "VERSION_CREATE",
        "VERSION_SUBMIT",
        "DOC_SECTION_FILES_UPLOAD",
        "DOC_SECTION_FILES_DELETE"
      ]
    }
  }
  ```

---

## 7. Verification Mandate & Testing Checklist

When implementing or reviewing changes to Auth and RBAC:
1. **[ ] Programmatic Bypass:** Verify `ROLE_SUPER_ADMIN` can access any route even with empty `role_permissions`.
2. **[ ] VP Cross-Function:** Verify `ROLE_VP` can view/edit projects across any `function_id`.
3. **[ ] Manager Division Boundary:** Verify `ROLE_MANAGER` CAN access projects in their division and CANNOT access projects belonging to other divisions (`403 FORBIDDEN_RESOURCE`).
4. **[ ] Team Leader Project Boundary:** Verify Team Leader assigned to Project A can access all applications in Project A, but gets `403` when accessing applications in Project B.
5. **[ ] PIC Application Boundary:** Verify PIC assigned to Application 1 gets `403` when accessing Application 2.
6. **[ ] Zero DB Overhead:** Verify Guard 2 (`requirePermission`) does NOT invoke Prisma queries during request handling (reads strictly from `PermissionCache`).
7. **[ ] Realtime Cache Invalidation:** Verify that modifying role permissions via `updateRolePermissions` immediately updates `PermissionCache` without server restart.
