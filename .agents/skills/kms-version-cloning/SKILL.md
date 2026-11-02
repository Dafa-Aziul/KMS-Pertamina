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
- **Single Pipeline Constraint (Pencegahan Konflik Dokumen)**: Verify that **NO** version with status `DRAFT` or `IN_REVIEW` currently exists for this application. If an active draft exists, reject with `400 ACTIVE_DRAFT_EXISTS` (*"Aplikasi ini masih memiliki versi berjalan (DRAFT atau IN_REVIEW). Harap selesaikan atau batalkan versi tersebut terlebih dahulu."*).
- **Manual SemVer Input**: User/PIC explicitly inputs `version_number` (e.g. `1.1.0` or `2.0.0`) and `change_note`.
- Verify the new version string is unique for this application (`uq_app_version`).
- Locate the source version to clone from (the currently active `PUBLISHED` version where `is_active = true`).

## 2. The 10 Documentation Sections to Clone
The cloning process **MUST** copy records across all 10 documentation sections atomically:
1. `application_about` (Description, vision, architecture overview)
2. `application_information` (Metadata, category, tier target)
3. `application_links` (Repository, staging, production, docs URLs)
4. `application_roles` (Business and technical roles)
5. `application_features` (Functional capabilities)
6. `application_architecture` (Diagrams, sequence flows, tech diagrams)
7. `application_technology_stack` (Languages, frameworks, databases, libraries)
8. `application_history` (Changelog, release milestones)
9. `application_teams` (Assigned members, PIC, contributors)
10. `application_documents` (Attached specification documents, diagrams, checksums)

## 3. Atomic Transaction Flow (`prisma.$transaction`)

```typescript
export async function addVersion(applicationId: string, versionNumber: string, userId: string) {
  return await prisma.$transaction(async (tx) => {
    // 1. Fetch current active published version
    const activeVersion = await tx.application_versions.findFirst({
      where: { application_id: applicationId, is_active: true },
      include: {
        application_about: true,
        application_information: true,
        application_links: true,
        application_roles: true,
        application_features: true,
        application_architecture: true,
        application_technology_stack: true,
        application_history: true,
        application_teams: true,
        application_documents: true,
      }
    });

    if (!activeVersion) {
      throw new Error('Active source version not found for cloning');
    }

    // 2. Create new version container in DRAFT state
    const newVersion = await tx.application_versions.create({
      data: {
        application_id: applicationId,
        version_number: versionNumber,
        status: 'DRAFT',
        is_active: false,
        created_by: userId
      }
    });

    // 3. Clone child rows for all 10 sections
    // Note: Strip old IDs, foreign keys, timestamps, and set version_id = newVersion.id
    if (activeVersion.application_about) {
      const { id, created_at, updated_at, version_id, ...aboutData } = activeVersion.application_about;
      await tx.application_about.create({
        data: { ...aboutData, version_id: newVersion.id }
      });
    }

    // Clone array sections (links, roles, features, tech stack, documents, etc.)
    for (const link of activeVersion.application_links) {
      const { id, created_at, updated_at, version_id, ...linkData } = link;
      await tx.application_links.create({
        data: { ...linkData, version_id: newVersion.id }
      });
    }

    // Repeat for remaining sections...

    return newVersion;
  });
}
```

## 4. Verification Check
- Ensure the newly created version has `status = 'DRAFT'` and `is_active = false`.
- Ensure old active version remains untouched (`is_active = true`, `status = 'PUBLISHED'`).
- Ensure child records count matches the source version count across all 10 sections.
