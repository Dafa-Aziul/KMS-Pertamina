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
import { prisma } from '../config/database';

export async function getVirtualMindmap(versionId: string) {
  // 1. Query all 4 branches concurrently via Promise.all
  const [roles, features, techStack, documents] = await Promise.all([
    // Branch 1: Roles / Users
    prisma.application_roles.findMany({
      where: { version_id: versionId },
      select: { id: true, role_name: true, description: true }
    }),

    // Branch 2: Features (hierarchical tree)
    prisma.application_features.findMany({
      where: { version_id: versionId },
      select: { id: true, parent_id: true, feature_name: true, complexity: true }
    }),

    // Branch 3: Technology Stack
    prisma.application_technology_stack.findMany({
      where: { version_id: versionId },
      select: { id: true, tech_category: true, tech_name: true, version_string: true }
    }),

    // Branch 4: Documents
    prisma.application_documents.findMany({
      where: { version_id: versionId },
      select: { id: true, document_type: true, file_name: true, file_size_bytes: true, file_hash: true }
    })
  ]);

  // 2. Build feature tree (Root & Children)
  const rootFeatures = features.filter((f) => !f.parent_id);
  const childFeatures = features.filter((f) => f.parent_id);

  const featureNodes = rootFeatures.map((parent) => ({
    id: parent.id,
    name: parent.feature_name,
    complexity: parent.complexity,
    children: childFeatures
      .filter((child) => child.parent_id === parent.id)
      .map((child) => ({ id: child.id, name: child.feature_name, complexity: child.complexity }))
  }));

  // 3. Group tech stack by unique categories
  const techCategories = Array.from(new Set(techStack.map((t) => t.tech_category)));
  const techNodes = techCategories.map((cat) => ({
    category: cat,
    technologies: techStack
      .filter((t) => t.tech_category === cat)
      .map((t) => ({ id: t.id, name: t.tech_name, version: t.version_string }))
  }));

  // 4. Return unified JSON tree
  return {
    version_id: versionId,
    branches: {
      users: roles.map((r) => ({ id: r.id, name: r.role_name, description: r.description })),
      features: featureNodes,
      technology: techNodes,
      documents: documents.map((d) => ({
        id: d.id,
        type: d.document_type,
        name: d.file_name,
        size_bytes: Number(d.file_size_bytes),
        hash: d.file_hash
      }))
    }
  };
}
```

## 4. Endpoint & Controller Contract
- **Route**: `GET /api/v1/versions/:versionId/mindmap`
- **Middlewares**: `authGuard` $\rightarrow$ `requirePermission('MINDMAP_VIEW')`
- **Success Response (200)**: Wrapped in `ApiResponse.success(res, 'Virtual mindmap aggregated successfully', data)`.
