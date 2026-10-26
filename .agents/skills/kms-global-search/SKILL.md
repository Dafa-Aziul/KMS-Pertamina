---
name: kms-global-search
description: >-
  Use this skill when implementing or modifying the Omnibox Global Search engine,
  which executes concurrent multi-entity queries across Applications, Projects, Features, and Documents.
---

# KMS Global Omnibox Search Engine Runbook

## 1. Search Contract & Parameters
- **Endpoint**: `GET /api/v1/search?q={keyword}&limit={limitPerCategory}`
- **Security**: `authGuard`
- **Default Limit**: 5 items per category (Maximum 20).

## 2. Implementation Blueprint (`src/services/search.service.ts`)

```typescript
import { prisma } from '../config/database';

export interface GlobalSearchResult {
  query: string;
  total_matches: number;
  results: {
    applications: Array<{ id: string; name: string; app_code: string; description: string | null; project_name: string }>;
    projects: Array<{ id: string; name: string; function_name: string }>;
    features: Array<{ id: string; name: string; complexity: string; version_number: string }>;
    documents: Array<{ id: string; file_name: string; document_type: string; file_hash: string }>;
  };
}

export async function searchGlobal(keyword: string, limitPerCategory = 5): Promise<GlobalSearchResult> {
  const cleanKeyword = keyword.trim();
  if (!cleanKeyword) {
    return {
      query: '',
      total_matches: 0,
      results: { applications: [], projects: [], features: [], documents: [] }
    };
  }

  // Execute 4 categorical searches concurrently in parallel
  const [apps, projs, feats, docs] = await Promise.all([
    // 1. Applications
    prisma.applications.findMany({
      where: {
        OR: [
          { application_name: { contains: cleanKeyword } },
          { description: { contains: cleanKeyword } }
        ]
      },
      take: limitPerCategory,
      select: {
        id: true,
        application_name: true,
        description: true,
        project: { select: { project_name: true } }
      }
    }),

    // 2. Projects
    prisma.projects.findMany({
      where: {
        OR: [
          { project_name: { contains: cleanKeyword } },
          { description: { contains: cleanKeyword } }
        ]
      },
      take: limitPerCategory,
      select: {
        id: true,
        project_name: true,
        function: { select: { name: true } }
      }
    }),

    // 3. Features
    prisma.application_features.findMany({
      where: {
        OR: [
          { feature_name: { contains: cleanKeyword } },
          { description: { contains: cleanKeyword } }
        ]
      },
      take: limitPerCategory,
      select: {
        id: true,
        feature_name: true,
        complexity: true,
        version: { select: { version_number: true } }
      }
    }),

    // 4. Documents
    prisma.application_documents.findMany({
      where: {
        OR: [
          { file_name: { contains: cleanKeyword } },
          { document_type: { contains: cleanKeyword } }
        ]
      },
      take: limitPerCategory,
      select: {
        id: true,
        file_name: true,
        document_type: true,
        file_hash: true
      }
    })
  ]);

  const totalMatches = apps.length + projs.length + feats.length + docs.length;

  return {
    query: cleanKeyword,
    total_matches: totalMatches,
    results: {
      applications: apps.map((a) => ({
        id: a.id,
        name: a.application_name,
        app_code: a.id.slice(0, 8),
        description: a.description,
        project_name: a.project.project_name
      })),
      projects: projs.map((p) => ({
        id: p.id,
        name: p.project_name,
        function_name: p.function.name
      })),
      features: feats.map((f) => ({
        id: f.id,
        name: f.feature_name,
        complexity: f.complexity,
        version_number: f.version.version_number
      })),
      documents: docs.map((d) => ({
        id: d.id,
        file_name: d.file_name,
        document_type: d.document_type,
        file_hash: d.file_hash
      }))
    }
  };
}
```
