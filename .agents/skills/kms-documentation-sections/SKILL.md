---
name: kms-documentation-sections
description: >-
  Use this skill when reading, creating, updating, or deleting content across the 10 documentation
  sections of an application version. Enforces strict immutability checks on published or review versions.
---

# KMS 10 Documentation Sections Management Runbook

## 1. Golden Rule 1: The Immutability Pre-Check
Before executing **ANY** create, update, or delete operation on any documentation section, the service **MUST** check the target version status:

```typescript
const version = await prisma.application_versions.findUnique({
  where: { id: versionId },
  select: { status: true }
});

if (!version) {
  const error: any = new Error('Versi aplikasi tidak ditemukan.');
  error.statusCode = 404;
  error.errorConstant = 'VERSION_NOT_FOUND';
  throw error;
}

if (version.status !== 'DRAFT') {
  const error: any = new Error('Dokumentasi hanya dapat dimodifikasi ketika versi berstatus DRAFT.');
  error.statusCode = 422;
  error.errorConstant = 'IMMUTABLE_VERSION';
  throw error;
}
```

## 2. The 10 Documentation Sections Reference

| Section # | Table Name | Cardinality per Version | Description & Key Fields |
|---|---|---|---|
| **1. About** | `application_about` | `1:1` | Vision, executive summary, overview (`overview`, `objective`, `target_user`). |
| **2. Information** | `application_information` | `1:1` | Operational & PREMCO metadata (`status`, `first_developed`, `last_updated`, `total_users`, `developer` + PREMCO Identity/Codification/RFC, Demographics, How to Access, and Application Security Checklist fields). |
| **3. Links** | `application_links` | `1:N` | Repository, staging, docs URLs (`link_type`, `url`, `label`). Auto-synced 2-way with Auto-Doc Generator (`REPOSITORY`). |
| **4. Roles** | `application_roles` + `application_role_attachments` | `1:N` | User roles & actors (`role_name`, `access_level`, `description`) + Use Case diagram image gallery (`application_role_attachments` with SHA-256 `file_hash`). Used by Mindmap. |
| **5. Features** | `application_features` | `1:N` (Hierarchical) | System features with role matrix (`role_feature_access`), process/activity flow diagrams (`feature_flows`), and UI screens (`feature_screens`). |
| **6. Architecture** | `application_architecture_layers` + `application_architecture_diagrams` | `1:N` | Architecture layer components (`layer_order`, `layer_name`, `layer_type`, `description`) + Visual Architecture & Database Schema (ERD) diagram gallery (`application_architecture_diagrams` with `diagram_type`: `SYSTEM_ARCHITECTURE`, `ERD`, `COMPONENT_INTEGRATION`, `OTHER` and SHA-256 `file_hash`). |
| **7. Technology** | `application_technology_stack` | `1:N` | Languages, frameworks, DBs (`category`, `technology_name`, `value`). Used by Mindmap. |
| **8. History** | `application_development_history` | `1:N` | Milestones & changelog (`history_date`, `title`, `description`). |
| **9. Teams** | `application_team_developers` | `1:N` | Team members & developers (`name`, `role`, `contact`). Standardized around the 7 PREMCO Cover Team Roles (`Application Requestor`, `Business Process Owner`, `PIC`, `Lead Coordinator`, `IT Solution Analyst`, `Developer`, `Design UI/UX`). |
| **10. Documents** | `application_documents` | `1:N` | Attached files & Auto-Generated SDD/UAT `.docx` with streaming SHA-256 (`document_name`, `category`, `file_name`, `file_path`, `file_hash`). Used by Mindmap. |

## 3. Atomic Updates & Batch Replace Pattern
For 1:N sections (e.g. updating the full list of tech stacks or links during a save), wrap deletion and re-creation in a transaction:

```typescript
export async function updateTechStack(versionId: string, items: Array<{ tech_category: string; tech_name: string; version_string?: string }>) {
  return await prisma.$transaction(async (tx) => {
    // 1. Verify DRAFT immutability
    const version = await tx.application_versions.findUnique({ where: { id: versionId } });
    if (version?.status !== 'DRAFT') throw new Error('IMMUTABLE_VERSION');

    // 2. Remove existing entries
    await tx.application_technology_stack.deleteMany({ where: { version_id: versionId } });

    // 3. Batch insert new entries
    await tx.application_technology_stack.createMany({
      data: items.map(item => ({ ...item, version_id: versionId }))
    });

    return await tx.application_technology_stack.findMany({ where: { version_id: versionId } });
  });
}
```
