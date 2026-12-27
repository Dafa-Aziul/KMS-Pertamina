---
name: kms-approval-flow
description: >-
  Use this skill when implementing, testing, or reviewing the multi-tier sequential approval engine
  in KMS, including HMAC-SHA256 signature generation, Canonical JSON hashing, audit logging,
  and the automatic publish transition.
---

# KMS Multi-Tier Approval Engine Runbook

This skill outlines the strict sequence and cryptographic integrity steps required when processing an approval in KMS.

## 1. Approval Progression Pipeline & Submission Rules

Approval progression must follow the sequential order:
$$\text{Tier 1: PIC} \longrightarrow \text{Tier 2: PIC\_PROJECT} \longrightarrow \text{Tier 3: MANAGER} \longrightarrow \text{Tier 4: VP}$$

- **Submission (`POST /api/v1/applications/:appId/versions/:versionId/submit`)**:
  - Allowed callers: `ROLE_SUPER_ADMIN`, Application `pic_id`, assigned Application Members (`user_applications`), or Project `pic_project_id`. (Guarded by `authGuard` + `requireResourceAccess('application')` + `VersionService.submitForReview`, with no `requirePermission(VERSION_SUBMIT)` blocking app members).
  - Validates 10-section completeness (`VersionHelper.verifyAllSectionsComplete`) AND approval-chain assignee completeness up to `approval_tier_target` (`ApprovalHelper.validateApprovalChainComplete` $\rightarrow$ throws HTTP `422 INCOMPLETE_APPROVAL_CHAIN` if any required slot is empty).
  - Sets `status = 'IN_REVIEW'` **without** auto-approving Tier 1 (`PIC`) and **without** auto-publishing. Tier 1 (`PIC`) must review and approve manually.
- **Strict Assignment & Strict Audit (Hardcoded)**:
  - Tier authority (`ApprovalHelper.canUserApproveTier` / `verifyApproverAuthority`) is **hardcoded via explicit assignment only**:
    - `PIC` $\rightarrow$ `app.pic_id === user.userId`
    - `PIC_PROJECT` $\rightarrow$ `app.project.pic_project_id === user.userId`
    - `MANAGER` $\rightarrow$ `app.project.manager_id === user.userId`
    - `VP` $\rightarrow$ `app.project.vp_id === user.userId`
  - **No** `APPROVAL_ACTION_*` PBAC checks, **no** division/function role fallback, and **no `ROLE_SUPER_ADMIN` bypass** (Super Admin can monitor `IN_REVIEW` read-only in `GET /approvals/pending?mode=all_in_review`).
- An approver can only act if all preceding tiers are marked `APPROVED`.

## 2. Step-by-Step Execution Sequence

1. **Guard Validations**:
   - Verify caller has active session (`authGuard`).
   - Verify caller matches the explicit assignee for the current `pendingTier` (`ApprovalHelper.verifyApproverAuthority` — no PBAC `APPROVAL_ACTION_*` check and no `SUPER_ADMIN` bypass).
   - Verify target application version status is `IN_REVIEW` (reject if `PUBLISHED` or `DRAFT`).

2. **Sequential Precedence Check**:
   - Query `version_approval_logs` for `application_version_id`.
   - Ensure the previous tier is marked `APPROVED`.
   - Ensure the current tier has not already been approved or rejected.

3. **Deterministic Canonical JSON & Cryptographic Calculation**:
   - Fetch all 10 documentation sections and document checksums for this version snapshot.
   - Sort all keys canonically and construct the snapshot payload.
   - Calculate `content_hash`: Deterministic SHA-256 of Canonical JSON snapshot string.
   - Calculate `signature_hash`: HMAC-SHA256 using `process.env.APP_CRYPTO_SECRET`.
   - Extract `ip_address` and `user_agent` from request headers for non-repudiation.

4. **Atomic Write & Auto-Publish Check (`prisma.$transaction` with Row Lock)**:
   ```typescript
   await prisma.$transaction(async (tx) => {
     // 0. Acquire pessimistic row lock to prevent concurrent tier race conditions
     await tx.$queryRaw`SELECT id FROM application_versions WHERE id = ${versionId} FOR UPDATE`;

     // 1. Record approval log
     await tx.version_approval_logs.create({
       data: {
         application_version_id: versionId,
         tier_level: pendingTier,
         approver_id: user.userId,
         action: input.action, // 'APPROVED' | 'REJECTED'
         approval_code: integrity.approvalCode,
         content_hash: integrity.contentHash,
         signature_hash: integrity.signatureHash,
         ip_address: auditMeta.ipAddress,
         user_agent: auditMeta.userAgent,
         comments: input.comments ?? null
       }
     });

     // 2. Check if reached application approval_tier_target (no nextPendingTier)
     if (input.action === APPROVAL_ACTION.APPROVED && !nextPendingTier) {
       // Deactivate old active version
       await tx.application_versions.updateMany({
         where: { application_id: version.application_id, is_active: true },
         data: { is_active: false }
       });

       // Publish & activate this version
       await tx.application_versions.update({
         where: { id: versionId },
         data: {
           status: VERSION_STATUS.PUBLISHED,
           is_active: true
         }
       });
     }
   }, {
     maxWait: 5000,
     timeout: 15000,
     isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted
   });
   ```

5. **Post-Commit Real-Time Notification Dispatch (`NotificationHelper`) & AI Indexing**:
   - `NotificationHelper.resolveTierApproverUserIds` targets **only** the explicitly assigned user (`pic_id`, `pic_project_id`, `manager_id`, `vp_id`) with zero division-wide fallback broadcast.
   - After `prisma.$transaction` commits:
     - On `submitForReview`: Dispatches `APPROVAL_REQUIRED` (or `VERSION_RESUBMITTED` if previously `REJECTED`) to **Tier 1 (`PIC`)** and any prior rejector.
     - On `APPROVED` (intermediate tier): Dispatches `APPROVAL_REQUIRED` to the next tier approver + `VERSION_APPROVED` to the PIC & author.
     - On `APPROVED` (final tier): Dispatches `VERSION_PUBLISHED` to PIC, author, application members, and project leadership, AND calls **`AiIngestionQueue.enqueueVersion(versionId)`** (fire-and-forget post-commit vector indexing).
     - On `REJECTED`: Dispatches `VERSION_REJECTED` (including rejection `comments`) to PIC, author, application members, and prior-tier approvers.
     - On `GET /approvals/:versionId/verify` detecting `TAMPER_DETECTED`: Dispatches `SECURITY_TAMPER_ALERT` to all Super Admins, PIC, and project leadership.

6. **Verification**:
   - Verify `version_approval_logs` row exists with valid `content_hash` and `signature_hash`.
   - If target tier was reached, verify version status switched to `PUBLISHED` and `is_active = true`.
