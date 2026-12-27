---
name: kms-virtual-mindmap
description: >-
  Use this skill when implementing, querying, or modifying the KMS Virtual Mindmap aggregation engine.
  The mindmap is dynamically derived on-the-fly across 4 branches (Users, Features, Technology, Documents)
  with NO physical database table.
---

# KMS Virtual Mindmap Aggregation Engine Runbook

## 1. Architectural Guardrail (Golden Rule 6)
- **NEVER** create a physical table named `application_mindmaps`.
- The mindmap is a **dynamically derived JSON tree** computed on-the-fly from active application version documentation sections.

## 2. The 4 Mindmap Branches
```
                     ┌── Branch 1: Users (application_roles)
                     │
[Virtual Mindmap] ───┼── Branch 2: Features (application_features tree)
  (version_id)       │
                     ├── Branch 3: Technology (application_technology_stack by category)
                     │
                     └── Branch 4: Documents (application_documents + file_hash)
```

## 3. Implementation Blueprint (`src/services/mindmap.service.ts`)

```typescript
import { prisma } from '@/config/database';

export async function getVirtualMindmap(appId: string, versionId?: string) {
  // Resolve target version (specific ID, active PUBLISHED version, or latest fallback)
  // ...

  // 1. Query all 4 branches concurrently via Promise.all
  const [roles, features, techStacks, documents] = await Promise.all([
    // Branch 1: Users (application_roles)
    prisma.application_roles.findMany({
      where: { application_version_id: version.id },
      orderBy: { created_at: 'asc' },
      select: { id: true, role_name: true, access_level: true, description: true }
    }),

    // Branch 2: Features (with role_accesses, flows, and screens — no parent_id or complexity column)
    prisma.application_features.findMany({
      where: { application_version_id: version.id },
      include: {
        role_accesses: { include: { role: { select: { id: true, role_name: true } } } },
        flows: { orderBy: { created_at: 'asc' }, select: { id: true, flow_name: true, flow_type: true, preview_url: true, source_url: true } },
        screens: { orderBy: { created_at: 'asc' }, select: { id: true, screen_name: true, image_url: true, description: true } }
      }
    }),

    // Branch 3: Technology Stack
    prisma.application_technology_stack.findMany({
      where: { application_version_id: version.id },
      orderBy: [{ category: 'asc' }, { technology_name: 'asc' }],
      select: { id: true, category: true, technology_name: true, value: true }
    }),

    // Branch 4: Documents
    prisma.application_documents.findMany({
      where: { application_version_id: version.id },
      orderBy: { last_updated: 'desc' },
      select: {
        id: true,
        document_name: true,
        category: true,
        version_number: true,
        file_name: true,
        file_extension: true,
        file_size: true,
        file_hash: true
      }
    })
  ]);

  // 2. Group tech stack by unique categories
  const categories = Array.from(new Set(techStacks.map((t) => t.category)));
  const technologyGroups = categories.map((category) => ({
    category,
    items: techStacks
      .filter((t) => t.category === category)
      .map((t) => ({ id: t.id, name: t.technology_name, value: t.value }))
  }));

  // 3. Return unified JSON tree
  return {
    root: { /* application_id, application_name, project_id, division, version */ },
    branches: {
      users: roles.map((r) => ({ id: r.id, name: r.role_name, access_level: r.access_level, description: r.description })),
      features: features.map((f) => ({
        id: f.id,
        name: f.feature_name,
        description: f.description,
        allowed_roles: f.role_accesses.map((ra) => ({ id: ra.role.id, name: ra.role.role_name })),
        flows: f.flows,
        screens: f.screens
      })),
      technology: technologyGroups,
      documents: documents.map((d) => ({
        id: d.id,
        name: d.document_name,
        category: d.category,
        version_number: d.version_number,
        file_name: d.file_name,
        file_extension: d.file_extension,
        file_size: Number(d.file_size),
        file_hash: d.file_hash
      }))
    }
  };
}
```

## 4. Endpoint & Controller Contract
- **Routes**:
  - `GET /api/v1/applications/:appId/mindmap` (active/latest version)
  - `GET /api/v1/applications/:appId/versions/:versionId/mindmap` (specific version)
- **Middlewares**: `authGuard` $\rightarrow$ `searchComputeLimiter` $\rightarrow$ `requireResourceAccess('application')` $\rightarrow$ `requirePermission('APPLICATION_VIEW')` *(note: `MINDMAP_VIEW` does not exist)*
- **Success Response (200)**: Wrapped in `ApiResponse.success(res, ..., data)`.
