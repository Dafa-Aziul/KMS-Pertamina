---
name: kms-global-search
description: >-
  Use this skill when implementing or modifying the Omnibox Global Search engine,
  which executes concurrent multi-entity queries across Applications, Projects, Features, and Documents.
---

# KMS Global Omnibox Search Engine Runbook

## 1. Search Contract & Parameters
- **Endpoint**: `GET /api/v1/search?q={keyword}&limit={limitPerCategory}`
- **Security**: `authGuard`, `searchComputeLimiter` + `ResourceScopeHelper` RBAC scoping (`roles` and `users` categories additionally gated by `ROLE_VIEW` / `USER_VIEW`)
- **Default Limit**: 5 items per category (Maximum 20).

## 2. Implementation Blueprint (`src/services/search.service.ts`)

```typescript
import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { ResourceScopeHelper } from '@/utils/resource-scope';

export async function globalSearch(user: UserSession, keyword: string, limitPerCategory = 5) {
  const cleanKeyword = keyword.trim();
  const limit = Math.min(20, Math.max(1, limitPerCategory));
  const appScope = ResourceScopeHelper.buildApplicationScopeWhere(user);
  const projectScope = ResourceScopeHelper.buildProjectScopeWhere(user);

  // Representative version filter (active PUBLISHED, or latest DRAFT/IN_REVIEW if none published)
  const representativeVersionFilter = {
    application: appScope,
    OR: [
      { is_active: true },
      {
        status: { in: ['DRAFT', 'IN_REVIEW'] },
        application: { versions: { none: { is_active: true } } }
      }
    ]
  };

  // Execute categorical searches concurrently in parallel via Promise.all
  const [applications, projects, features, documents, functions, roles, users] = await Promise.all([
    prisma.applications.findMany({
      where: {
        AND: [
          appScope,
          { OR: [{ application_name: { contains: cleanKeyword } }, { description: { contains: cleanKeyword } }] }
        ]
      },
      take: limit,
      select: { id: true, application_name: true, application_type: true, development_status: true, description: true, image_url: true, project: { select: { id: true, project_name: true, function: { select: { name: true } } } } }
    }),
    prisma.projects.findMany({
      where: {
        AND: [
          projectScope,
          { OR: [{ project_name: { contains: cleanKeyword } }, { description: { contains: cleanKeyword } }] }
        ]
      },
      take: limit,
      select: { id: true, project_name: true, description: true, image_url: true, function: { select: { id: true, name: true } } }
    }),
    prisma.application_features.findMany({
      where: {
        version: representativeVersionFilter,
        OR: [{ feature_name: { contains: cleanKeyword } }, { description: { contains: cleanKeyword } }]
      },
      take: limit,
      select: { id: true, feature_name: true, description: true, version: { select: { id: true, version_number: true, status: true, application: { select: { id: true, application_name: true } } } } }
    }),
    prisma.application_documents.findMany({
      where: {
        version: representativeVersionFilter,
        OR: [
          { document_name: { contains: cleanKeyword } },
          { file_name: { contains: cleanKeyword } },
          { category: { contains: cleanKeyword } },
          { summary: { contains: cleanKeyword } }
        ]
      },
      take: limit,
      select: { id: true, document_name: true, category: true, file_name: true, file_extension: true, file_size: true, file_hash: true, version: { select: { id: true, version_number: true, application: { select: { id: true, application_name: true } } } } }
    }),
    // functions, PBAC-guarded roles (ROLE_VIEW), and PBAC-guarded users (USER_VIEW)...
    ...
  ]);

  // Note: `complexity` and `document_type` do NOT exist in schema.prisma;
  // use `feature_name`/`description` for features and `document_name`/`category` for documents.
}
```
