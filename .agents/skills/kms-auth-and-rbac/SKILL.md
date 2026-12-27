---
name: kms-auth-and-rbac
description: >-
  Use this skill when implementing, testing, or modifying the backend Authentication (HttpOnly JWT Cookies)
  and 2-Tier Dynamic RBAC engine in KMS, including In-Memory PermissionCache (0 ms Action Guard),
  Hierarchical Resource Scoping (VP cross-function, Manager per function, PIC Project per project, PIC per app),
  runtime permission mutation, dynamic delegation matrix, and frontend sync contracts.
---

# KMS Authentication & Dynamic RBAC Runbook (`kms-auth-and-rbac`)

This skill defines the technical directives, database schema, algorithms, and security guards required for managing Authentication and Dynamic Role-Based Access Control (PBAC + Hierarchical Resource Scoping) in the KMS Backend.

---

## 1. Enterprise Access Hierarchy & Dynamic Scoping Principles

KMS strictly enforces a **Two-Tier Dynamic Security Model**:

### Tier 1: Universal Action-Level PBAC (What can you do across ANY module?)
- Evaluated purely via granular `permissions` mapped dynamically to `roles` in the `role_permissions` database table.
- **Zero Hardcoded Role Checks:** Administrative modules (`User Management` at `/users`, `Role Management` at `/roles`, `Functions` at `/functions`, `Projects` at `/projects`) are NEVER locked to hardcoded role strings in controllers. They are guarded strictly by permission codes (`USER_*`, `ROLE_*`, `PROJECT_*`).
- **Dynamic Super Admin Delegation:** Super Admin has the master authority to grant or revoke ANY permission (including User and Role management) to ANY role (e.g., Manager, HR Admin, or custom roles) at runtime via the Permission Matrix API (`PUT /api/v1/roles/:roleId/permissions`).
- **Frontend Sync Contract:** The frontend strictly reflects these permissions: sidebar menus, protected page routes, and action buttons dynamically render based on `permissions.includes(code)`.

### Tier 2: Resource-Level Scoping (Where in the organization can you do it?)
Evaluated via the enterprise organizational tree across 4 tiers:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. SUPER ADMIN (Programmatic Master Key Bypass)                             │
│    - Programmatic bypass across all divisions, projects, and apps.           │
│    - Full authority to dynamically delegate any module to other roles.     │
├─────────────────────────────────────────────────────────────────────────────┤
│ 2. VICE PRESIDENT (ROLE_VP) — Cross-Function / Enterprise-Wide              │
│    - Automatically unlocks ALL Projects and Applications in ANY Function.   │
├─────────────────────────────────────────────────────────────────────────────┤
│ 3. MANAGER (ROLE_MANAGER) — Function-Level Scope                            │
│    - Automatically unlocks ALL Projects and Applications inside their       │
│      assigned Division (users.function_id == projects.function_id).         │
├─────────────────────────────────────────────────────────────────────────────┤
│ 4. PIC PROJECT (projects.pic_project_id) — Project-Level Scope              │
│    - Appointed directly on `projects.pic_project_id`.                       │
│    - Automatically unlocks the Project and ALL Applications inside it.      │
├─────────────────────────────────────────────────────────────────────────────┤
│ 5. CONTEXTUAL PIC vs APPLICATION MEMBER (`pic_id` vs `user_applications`)   │
│    - Any developer/staff appointed to `applications.pic_id` on Application A│
│      automatically gets full PIC authority on Application A (Submit Review, │
│      Add/Delete Version, Manage App Members, Edit 10 Sections).             │
│    - On Application B where the same user is ONLY in `user_applications`    │
│      (not `pic_id`), they act as a `MEMBER` (can edit sections and submit   │
│      versions for review via `can_submit_version`, but cannot add/delete    │
│      versions, update app metadata, or manage members).                     │
│    - Every Application DTO includes `user_access` (`is_pic`,                │
│      `effective_role_in_app`, `can_submit_version`, `can_manage_members`,   │
│      `can_create_version`, etc.) so the Frontend renders buttons dynamically│
│      with zero hardcoded role checks.                                       │
│    - Note: 4-tier approval actions are hardcoded via explicit assignment    │
│      only (`pic_id`, `pic_project_id`, `manager_id`, `vp_id`) with strict   │
│      audit (no `APPROVAL_ACTION_*` PBAC and no `ROLE_SUPER_ADMIN` bypass).  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Dynamic Permission Delegation Matrix

All features are governed by granular permissions in the `permissions` table. Super Admin can toggle any checkbox at runtime:

| Feature / Modul | Default Super Admin | Default VP | Default Manager | Default PIC Project | Default PIC | Custom Role (e.g. HR / Auditor) |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Role Management** (`/roles`) | ☑️ Full CRUD | ❌ No Access | ❌ *(Delegatable)* | ❌ No Access | ❌ No Access | ❌ *(Delegatable)* |
| **User Management** (`/users`) | ☑️ Full CRUD | ❌ No Access | ❌ *(Delegatable)* | ❌ No Access | ❌ No Access | ☑️ *(Can be assigned to HR)* |
| **Master Divisi** (`/functions`) | ☑️ Full CRUD | 👁️ View Only | 👁️ View Only | ❌ No Access | ❌ No Access | 👁️ View Only |
| **Manajemen Proyek** (`/projects`) | ☑️ Full CRUD | 👁️ View Cross-Fn | ☑️ Create & Edit | 👁️ **View Only** | 👁️ **View Only** | 👁️ View Only |
| **Manajemen Aplikasi** (`/apps`) | ☑️ Full CRUD | 👁️ View Cross-Fn | ☑️ Create & Edit | ☑️ Create & Edit | 👁️ View & Draf Versi | 👁️ View Only |
| **10 Seksi Dokumen Teknis** | ☑️ Full CRUD | 👁️ View All | ☑️ Review & Edit | ☑️ Review & Edit | ✏️ Isi & Edit Draf | 👁️ View Only |

*Key Enforcement Directives:*
1. **Default Lockdown of Admin Modules:** By default, neither VP, Manager, PIC Project, nor PIC have access to User Management (`/users`) or Role Management (`/roles`). These menus and pages are completely hidden in the frontend and blocked with `403 FORBIDDEN` on the backend.
2. **Dynamic Delegation by Super Admin:** Super Admin can grant `USER_VIEW`, `USER_CREATE`, `ROLE_VIEW`, etc., or `PROJECT_CREATE` to ANY role at runtime (e.g., delegating User Management to an HR Specialist or Department Manager).
3. **Project View-Only Mode:** PIC Project and PIC default to `PROJECT_VIEW` (View-Only). In the frontend, the project catalog is visible, but the `[+ Create Project]` button is hidden. Any manual `POST /projects` request is blocked by Guard 2 (`requirePermission('PROJECT_CREATE')`).
4. **Guard 3 Scope Applicability:** Guard 3 (`requireResourceAccess`) applies ONLY to hierarchical resources (`project` and `application`). Administrative modules (`/users`, `/roles`, `/functions`) are global and are guarded exclusively by Guard 1 (`authGuard`) and Guard 2 (`requirePermission`).

---

## 3. Database Schema: 6 Core Security Tables

All primary keys use UUID v4 (`VARCHAR(36)`). Timestamps use `DATETIME(3)`.

```mermaid
erDiagram
    functions ||--o{ users : "employs"
    functions ||--o{ projects : "contains"
    roles ||--o{ users : "assigned_to"
    roles ||--o{ role_permissions : "granted"
    permissions ||--o{ role_permissions : "includes"
    users ||--o{ user_applications : "assigned_to"
    applications ||--o{ user_applications : "manages"
    projects ||--o{ applications : "contains"
```

### Table Specifications (6 Core Security Tables: `functions`, `roles`, `permissions`, `role_permissions`, `users`, `user_applications`)

#### 1. `functions` (Organizational Divisions / Functions)
- `id` (VARCHAR(36), PK)
- `name` (VARCHAR(100), UNIQUE)
- `description` (TEXT, nullable)

#### 2. `roles` (System Role Catalog)
- `id` (VARCHAR(36), PK)
- `role_name` (VARCHAR(100), e.g. "Department Manager")
- `role_code` (VARCHAR(50), UNIQUE: `ROLE_SUPER_ADMIN`, `ROLE_VP`, `ROLE_MANAGER`, `ROLE_PIC_PROJECT`, `ROLE_DEVELOPER`)
- `description` (TEXT, nullable)
- `is_system` (BOOLEAN, default `false`)
- Note: **PIC** is NOT a static system role; it is a contextual per-application appointment (`applications.pic_id`).

#### 3. `permissions` (Granular Action Catalog — 39 Active Permissions)
- `id` (VARCHAR(36), PK)
- `permission_code` (VARCHAR(100), UNIQUE: e.g. `USER_VIEW`, `APPLICATION_CREATE`, `DOC_SECTION_FILES_UPLOAD`)
- `permission_name` (VARCHAR(150))
- `module` (VARCHAR(50): `FUNCTION`, `PROJECT`, `APPLICATION`, `VERSION`, `APPROVAL`, `DOCS`, `RBAC`)
- `type` (VARCHAR(30): `READ`, `WRITE`, `ACTION`)
- `description` (TEXT, nullable)

#### 4. `role_permissions` (Pivot Table for Runtime PBAC Mutation)
- `id` (VARCHAR(36), PK)
- `role_id` (VARCHAR(36), FK `roles.id`, `onDelete: Cascade`)
- `permission_id` (VARCHAR(36), FK `permissions.id`, `onDelete: Cascade`)
- `@@unique([role_id, permission_id])`

#### 5. `users` (User Accounts, Active/Non-Active Status & Tour Progress)
- `id` (VARCHAR(36), PK)
- `function_id` (VARCHAR(36), FK `functions.id` — Home Division)
- `role_id` (VARCHAR(36), FK `roles.id`, `onDelete: Restrict`)
- `name` (VARCHAR(150))
- `email` (VARCHAR(150), UNIQUE)
- `password` (VARCHAR(255) — pure JS `bcryptjs`)
- `job_title` (VARCHAR(100), nullable)
- `status` (VARCHAR(20), default `"ACTIVE"` — supports `"ACTIVE"` and `"INACTIVE"` / `"NON_ACTIVE"`)
- `completed_tours` (JSON, nullable — persists completed Driver.js product tour keys)
  - **Creation Rule (`POST /users`)**: New user accounts are always created with `status = "ACTIVE"`.
  - **Edit Rule (`PUT /users/:userId`)**: Changing a user's status between `ACTIVE` and `INACTIVE` (`NON_ACTIVE`, or `is_active: boolean`) is performed via Edit User (`PUT /users/:userId`).
  - **0 ms Session Enforcement**: `PermissionCache` tracks `inactiveUserIds` in memory (`PermissionCache.isUserInactive` & `PermissionCache.setUserStatus`). When an account is set to `INACTIVE` in `PUT /users/:userId`, `authGuard` immediately revokes their access (`403 ACCOUNT_DEACTIVATED`) and clears their `kms_token` cookie on their next request.
  - **DTO Response**: `RbacMapper.toUserDto` and `RbacMapper.toAuthResponseDto` return both `status: "ACTIVE" | "INACTIVE"` and `is_active: boolean`. `GET /users` also returns `meta.summary: { total_users, active_users, inactive_users }`.

#### 6. `user_applications` (Pivot: Application Member Scope for Devs / Interns)
- `id` (VARCHAR(36), PK)
- `user_id` (VARCHAR(36), FK `users.id`)
- `application_id` (VARCHAR(36), FK `applications.id`)
- `@@unique([user_id, application_id])`
- Note: Project leadership (`pic_project_id`, `manager_id`, `vp_id`) is stored directly on `projects`, and Application PIC (`pic_id`) is stored directly on `applications` (and synced to `user_applications`). There is no `user_projects` table.

---

## 4. The 3 Mandatory Middleware Guards Pipeline

Every protected route in KMS **MUST** execute the guards in strict sequence (note: on `/applications/:appId/...` routes, mount `requireResourceAccess('application')` **before** `requirePermission(CODE)` so `req.appAccess` is hydrated for contextual PIC/Member/Viewer enforcement):

```mermaid
flowchart LR
    REQ[HTTP Request] --> G1[Guard 1: authGuard]
    G1 -->|Valid HttpOnly Cookie| G2["Guard 2: requirePermission(CODE)"]
    G2 -->|Role Has Permission via Memory Cache| G3["Guard 3: requireResourceAccess(Scope)"]
    G3 -->|Scope Verified / Inherited| CTL[Controller -> Service]
```

---

### 4.1. Guard 1: Authentication Guard (`src/middlewares/auth.middleware.ts`)
Enforces strict HttpOnly Cookie verification (`kms_token`).

```typescript
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ApiResponse } from '@/utils/api-response';
import { AUTH_COOKIE_NAME, getAuthClearCookieOptions } from '@/utils/auth-cookie';
import { PermissionCache } from '@/utils/permission-cache';
import { env } from '@/config/env';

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
    }
  }
}

export function authGuard(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (!token) {
    return ApiResponse.error(res, 'Autentikasi diperlukan. Silakan login terlebih dahulu.', 'UNAUTHORIZED', 401);
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as UserSession & { iat?: number };
    if (PermissionCache.isUserInactive(decoded.userId)) {
      res.clearCookie(AUTH_COOKIE_NAME, getAuthClearCookieOptions());
      return ApiResponse.error(res, 'Akun pengguna Anda telah dinonaktifkan.', 'ACCOUNT_DEACTIVATED', 403);
    }
    if (PermissionCache.isTokenStale(decoded.userId, decoded.iat)) {
      res.clearCookie(AUTH_COOKIE_NAME, getAuthClearCookieOptions());
      return ApiResponse.error(res, 'Hak akses atau divisi Anda telah diperbarui. Silakan login kembali.', 'SESSION_INVALIDATED', 401);
    }
    req.user = decoded;
    next();
  } catch (err) {
    return ApiResponse.error(res, 'Sesi login tidak valid atau telah kedaluwarsa.', 'INVALID_TOKEN', 401);
  }
}
```

---

### 4.2. Guard 2: Action Permission Guard (`src/middlewares/permission.middleware.ts`)
Evaluates permissions across ANY module with **0 ms DB overhead** using the in-memory cache.

```typescript
import { Request, Response, NextFunction } from 'express';
import { PermissionCache } from '@/utils/permission-cache';
import { ApiResponse } from '@/utils/api-response';

export function requirePermission(permissionCode: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return ApiResponse.error(res, 'Unauthorized.', 'UNAUTHORIZED', 401);
    }

    // 1. Super Admin Programmatic Master Bypass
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

### 4.3. Guard 3: Hierarchical Resource Scoping Guard (`src/middlewares/resource.middleware.ts`)
Implements the 4-tier organizational access logic: VP $\rightarrow$ Manager $\rightarrow$ PIC Project $\rightarrow$ PIC.

```typescript
import { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/database';
import { ApiResponse } from '@/utils/api-response';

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
        select: { id: true, pic_id: true, project_id: true, project: { select: { function_id: true, pic_project_id: true, manager_id: true, vp_id: true } } }
      });

      if (!app) {
        return ApiResponse.error(res, 'Application not found.', 'NOT_FOUND', 404);
      }

      // 2. Manager Rule: Unlocks all applications inside their own Division/Function
      if (roleCode === 'ROLE_MANAGER') {
        if (app.project.function_id === functionId) return next();
        return ApiResponse.error(res, 'Application does not belong to your division.', 'FORBIDDEN_RESOURCE', 403);
      }

      // 3. Project Structural Leaders (PIC Project / Manager / VP of parent project)
      if (app.project.pic_project_id === userId || app.project.manager_id === userId || app.project.vp_id === userId) {
        return next();
      }

      // 4. Contextual PIC or Application Member Rule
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
        select: { id: true, function_id: true, pic_project_id: true, manager_id: true, vp_id: true }
      });

      if (!project) {
        return ApiResponse.error(res, 'Project not found.', 'NOT_FOUND', 404);
      }

      // 2. Manager Rule: Unlocks all projects inside their own Division/Function
      if (roleCode === 'ROLE_MANAGER') {
        if (project.function_id === functionId) return next();
        return ApiResponse.error(res, 'Project does not belong to your division.', 'FORBIDDEN_RESOURCE', 403);
      }

      // 3. Project Structural Leader Rule
      if (project.pic_project_id === userId || project.manager_id === userId || project.vp_id === userId) {
        return next();
      }

      // 4. Application PIC / Member Rule (automatic parent project visibility)
      const hasAppInProject = await prisma.applications.findFirst({
        where: {
          project_id: projectId,
          OR: [{ pic_id: userId }, { members: { some: { user_id: userId } } }]
        },
        select: { id: true }
      });
      if (hasAppInProject) return next();

      return ApiResponse.error(res, 'You do not have access to this project.', 'FORBIDDEN_RESOURCE', 403);
    }

    next();
  };
}
```

---

## 5. In-Memory `PermissionCache` Implementation (`src/utils/permission-cache.ts`)

To eliminate repeated DB queries on every request:
1. `initialize()` hydrates the in-memory map during server bootstrap.
2. `hasPermission()` performs $O(1)$ lookups in RAM.
3. `refresh()` invalidates and re-syncs the cache when Super Admin modifies permissions.

```typescript
import { prisma } from '@/config/database';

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

---

## 6. Runtime Role Permission Mutation Service

When Super Admin modifies a role's permissions via `PUT /api/v1/roles/:roleId/permissions`, execute the mutation inside an atomic transaction and trigger cache invalidation:

```typescript
// src/services/role.service.ts
import { prisma } from '@/config/database';
import { PermissionCache } from '@/utils/permission-cache';

export async function updateRolePermissions(roleId: string, permissionIds: string[]) {
  const result = await prisma.$transaction(async (tx) => {
    // 1. Wipe existing role permissions
    await tx.role_permissions.deleteMany({
      where: { role_id: roleId }
    });

    // 2. Insert new permission mappings
    const mappings = permissionIds.map((permId) => ({
      role_id: roleId,
      permission_id: permId
    }));

    await tx.role_permissions.createMany({
      data: mappings,
      skipDuplicates: true
    });

    return { success: true, total_granted: mappings.length };
  });

  // 3. Refresh In-Memory Cache AFTER transaction commits (prevents stale reads on rollback)
  await PermissionCache.refresh();

  return result;
}
```

---

## 7. Frontend Dynamic Integration & Synchronization Contracts

### 7.1. Profile Endpoint: `GET /api/v1/auth/me`
Returns the user identity and flat array of authorized permission codes:

```json
{
  "success": true,
  "message": "Profil sesi pengguna berhasil diambil.",
  "data": {
    "user": {
      "id": "usr-8f33-4b3c",
      "name": "Budi Santoso",
      "email": "budi@perusahaan.com",
      "role": "ROLE_MANAGER",
      "role_name": "Department Manager",
      "division": "IT Digital Development",
      "function_id": "fn-it-digital-001",
      "job_title": "Engineering Manager",
      "status": "ACTIVE",
      "is_active": true,
      "completed_tours": ["dashboard"]
    },
    "permissions": [
      "FUNCTION_VIEW",
      "PROJECT_VIEW",
      "PROJECT_CREATE",
      "APPLICATION_VIEW",
      "APPLICATION_CREATE",
      "VERSION_VIEW",
      "VERSION_CREATE",
      "APPROVAL_VIEW_LOGS"
    ]
  }
}
```

### 7.2. Frontend UI Behavior Rules
1. **Dynamic Navigation Sidebar:**
   - Menus with `permission: 'USER_VIEW'` or `permission: 'ROLE_VIEW'` are hidden completely if not in `permissions` array.
2. **Action Buttons:**
   - Create Project button `[+ Tambah Proyek]` renders only if `can('PROJECT_CREATE')` is true. If PIC Project/PIC only has `PROJECT_VIEW`, the button is omitted.
3. **Global 403 Response Interceptor:**
   - If Super Admin revokes permissions while a user is active, the next API call returns `403 FORBIDDEN`. The frontend interceptor triggers `refreshPermissions()` and immediately removes the revoked action buttons/menus from view.

### 7.3. User & Role Management REST API Endpoints Contract

All administrative endpoints are guarded exclusively by Guard 1 (`authGuard`) and Guard 2 (`requirePermission`):

| Method | Route | Guards | Description |
|---|---|---|---|
| `PATCH` | `/api/v1/auth/change-password` | `authGuard`, `passwordChangeLimiter` | Change authenticated user's password and reissue JWT cookie |
| `PATCH` | `/api/v1/auth/tour-progress` | `authGuard`, `standardWriteLimiter` | Persist completed tour key or reset all tours (`users.completed_tours`) |
| `GET` | `/api/v1/users/options` | `authGuard`, `standardReadLimiter` | Lightweight user selector list for leader/PIC dropdowns |
| `GET` | `/api/v1/users` | `authGuard`, `requirePermission('USER_VIEW')` | Paginated list of users with search, filters, & `meta.summary` |
| `POST` | `/api/v1/users` | `authGuard`, `requirePermission('USER_CREATE')` | Create new user account (default `ACTIVE`) |
| `GET` | `/api/v1/users/:userId` | `authGuard`, `requirePermission('USER_VIEW')` | Get specific user account profile |
| `PUT` | `/api/v1/users/:userId` | `authGuard`, `requirePermission('USER_UPDATE')` | Update user profile, division, role, or `ACTIVE`/`INACTIVE` status |
| `POST` | `/api/v1/users/:userId/applications` | `authGuard`, `requirePermission('USER_UPDATE')` | Sync user's assigned applications centrally |
| `DELETE` | `/api/v1/users/:userId` | `authGuard`, `requirePermission('USER_DELETE')` | Deactivate/delete user account |
| `GET` | `/api/v1/roles/permissions` | `authGuard`, `requirePermission('ROLE_VIEW')` | Fetch active 39-permission catalog grouped by module |
| `GET` | `/api/v1/roles` | `authGuard`, `requirePermission('ROLE_VIEW')` | List all roles with assigned permissions |
| `POST` | `/api/v1/roles` | `authGuard`, `requirePermission('ROLE_CREATE')` | Create custom enterprise role (Unified All-in-One: accepts `role_name`, `role_code`, `description`, & `permission_codes`/`permission_ids`) |
| `GET` | `/api/v1/roles/:roleId` | `authGuard`, `requirePermission('ROLE_VIEW')` | Get role details and current permissions |
| `PUT` | `/api/v1/roles/:roleId` | `authGuard`, `requirePermission('ROLE_UPDATE')` | Update role profile and/or permissions simultaneously (Unified All-in-One) |
| `PUT` | `/api/v1/roles/:roleId/permissions` | `authGuard`, `requirePermission('ROLE_UPDATE_PERMISSIONS')` | Dynamic permission mutation (triggers post-commit cache refresh) |
| `DELETE` | `/api/v1/roles/:roleId` | `authGuard`, `requirePermission('ROLE_DELETE')` | Delete custom role |

---

## 8. Verification Mandate & Testing Checklist

When implementing or reviewing changes to Auth and RBAC:
1. **[ ] Universal Guarding:** Verify User Management (`/users`) and Role Management (`/roles`) endpoints use `requirePermission('USER_*')` and `requirePermission('ROLE_*')`, with NO hardcoded role string checks.
2. **[ ] Dynamic Delegation:** Verify that granting `USER_VIEW` to `ROLE_MANAGER` immediately enables Manager to query `GET /api/v1/users` without restarting the backend.
3. **[ ] Project View Only:** Verify a role with only `PROJECT_VIEW` can query `GET /projects` but receives `403` on `POST /projects`.
4. **[ ] VP Cross-Function:** Verify `ROLE_VP` can view/edit projects across any `function_id`.
5. **[ ] Manager & Below-VP Division Boundary:** Verify `ROLE_MANAGER` CAN access projects in their division and CANNOT access projects belonging to other divisions (`403 FORBIDDEN_RESOURCE`), `?function_id=` on `GET /projects` never overwrites division scope (`AND`-combined), and no role below `ROLE_VP` can create or move a project to another division.
6. **[ ] PIC Project Project Boundary:** Verify PIC Project assigned to Project A can access all applications in Project A, but gets `403` when accessing applications in Project B.
7. **[ ] PIC Application Boundary:** Verify PIC assigned to Application 1 gets `403` when accessing Application 2.
8. **[ ] Zero DB Overhead:** Verify Guard 2 (`requirePermission`) does NOT invoke Prisma queries during request handling (reads strictly from `PermissionCache`).
