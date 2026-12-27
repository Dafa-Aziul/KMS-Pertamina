---
name: kms-version-cloning
description: >-
  Use this skill when implementing, modifying, or testing the KMS `addVersion` feature,
  which deep-clones all 10 documentation sections from an existing published or active version
  into a new draft version inside an atomic transaction.
---

# KMS Version Deep-Cloning (`addVersion`) Runbook

Because published versions in KMS are strictly immutable (Golden Rule 1), all edits to an existing application require creating a new draft version via deep-cloning.

## 0. Initial Version Auto-Creation (On `POST /applications`)
When a new application is created in KMS:
- The system executes an atomic transaction `prisma.$transaction`.
- Automatically assigns `pic_id` to `user_applications` (auto-sync).
- Automatically initializes **Version `1.0.0`** with status `DRAFT`, `is_active = false`, and `created_by = pic_id` so the engineering team can immediately begin authoring the 10 documentation sections without extra manual steps.

## 1. Preconditions & Validation for `addVersion`
- Ensure caller has permission `VERSION_CREATE`.
- Ensure caller has resource access to the target application (`requireResourceAccess('application')`).
- **Single Pipeline Constraint (Pencegahan Konflik Dokumen)**: Lock the parent application row (`SELECT id FROM applications WHERE id = ${appId} FOR UPDATE`) inside `prisma.$transaction` and verify that **NO** version with status `DRAFT`, `IN_REVIEW`, or `REJECTED` currently exists for this application. If an active draft/review/rejected version exists, reject with `400 ACTIVE_DRAFT_EXISTS` (*"Aplikasi ini masih memiliki versi '...' yang sedang berjalan. Harap selesaikan versi tersebut terlebih dahulu sebelum membuat versi baru."*).
- **Manual SemVer Input**: User/PIC explicitly inputs `version_number` (e.g. `1.1.0` or `2.0.0`) and `change_note`.
- Verify the new version string is unique for this application (`uq_app_version`).
- Locate the source version to clone from (the currently active `PUBLISHED` version where `is_active = true`).

## 2. The 10 Documentation Sections to Clone (13 Related Child Tables)
The cloning process (`VersionHelper.deepCloneVersionSections`) **MUST** copy records across all 10 documentation sections atomically using pre-generated UUIDs and batch `createMany` (zero N+1 loops), followed by `copyVersionFiles(appId, sourceVersionId, newVersionId)` after the transaction commits:
1. `application_about` (`about`) — Overview, objective, target user
2. `application_information` (`information`) — Operational & PREMCO metadata
3. `application_links` (`links`) — Repository, staging, production, docs URLs
4. `application_roles` (`roles`) + `application_role_attachments` (`role_attachments`) — Roles & Use Case diagrams
5. `application_features` (`features`) + `feature_flows` (`flows`) + `feature_screens` (`screens`) + `role_feature_access` (`role_accesses`)
6. `application_architecture_layers` (`layers`) + `application_architecture_diagrams` (`architecture_diagrams`)
7. `application_technology_stack` (`tech_stacks`) — Categories, technology names, values
8. `application_development_history` (`history`) — Changelog & release milestones
9. `application_team_developers` (`team`) — Assigned members & PREMCO cover team roles
10. `application_documents` (`documents`) — Attached files, checksums, & versioned paths

## 3. Atomic Transaction Flow (`prisma.$transaction` + `VersionHelper.deepCloneVersionSections`)

```typescript
import { prisma } from '@/config/database';
import { VERSION_STATUS } from '@/constants/status';
import { VersionHelper } from '@/helpers/version.helper';
import { copyVersionFiles } from '@/utils/file-hash';

export async function addVersion(appId: string, versionNumber: string, userId: string) {
  let sourceVersionIdToCopy: string | null = null;

  const createdVersion = await prisma.$transaction(async (tx) => {
    // 1. Pessimistic row lock on parent application to enforce Single Pipeline
    await tx.$queryRaw`SELECT id FROM applications WHERE id = ${appId} FOR UPDATE`;

    const activePipeline = await tx.application_versions.findFirst({
      where: {
        application_id: appId,
        status: { in: [VERSION_STATUS.DRAFT, VERSION_STATUS.IN_REVIEW, VERSION_STATUS.REJECTED] }
      }
    });
    if (activePipeline) {
      throw AppError.badRequest('ACTIVE_DRAFT_EXISTS', 'Aplikasi masih memiliki versi berjalan.');
    }

    // 2. Fetch active source version with all relations
    const sourceVersion = await tx.application_versions.findFirst({
      where: { application_id: appId, is_active: true },
      include: {
        about: true,
        information: true,
        links: true,
        roles: true,
        role_attachments: true,
        features: { include: { flows: true, screens: true, role_accesses: true } },
        layers: true,
        architecture_diagrams: true,
        tech_stacks: true,
        history: true,
        team: true,
        documents: true
      }
    });

    // 3. Create new version container in DRAFT state
    const newVersion = await tx.application_versions.create({
      data: {
        application_id: appId,
        version_number: versionNumber,
        status: VERSION_STATUS.DRAFT,
        is_active: false,
        created_by: userId
      }
    });

    // 4. Batch deep-clone all sections using pre-generated UUIDs & createMany (no N+1 loops)
    if (sourceVersion) {
      sourceVersionIdToCopy = sourceVersion.id;
      await VersionHelper.deepCloneVersionSections(tx, sourceVersion, newVersion.id);
    }

    return newVersion;
  });

  // 5. Copy physical public & private version files AFTER commit
  if (sourceVersionIdToCopy) {
    await copyVersionFiles(appId, sourceVersionIdToCopy, createdVersion.id);
  }

  return createdVersion;
}
```

## 4. Verification Check
- Ensure the newly created version has `status = 'DRAFT'` and `is_active = false`.
- Ensure old active version remains untouched (`is_active = true`, `status = 'PUBLISHED'`).
- Ensure child records count matches the source version count across all 10 sections.
