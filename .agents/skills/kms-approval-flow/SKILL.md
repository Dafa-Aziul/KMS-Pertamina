---
name: kms-approval-flow
description: >-
  Use this skill when implementing, testing, or reviewing the multi-tier sequential approval engine
  in KMS, including HMAC-SHA256 signature generation, Canonical JSON hashing, audit logging,
  and the automatic publish transition.
---

# KMS Multi-Tier Approval Engine Runbook

This skill outlines the strict sequence and cryptographic integrity steps required when processing an approval in KMS.

## 1. Approval Progression Pipeline

Approval progression must follow the sequential order:
$$\text{Tier 1: PIC} \longrightarrow \text{Tier 2: TEAM\_LEADER} \longrightarrow \text{Tier 3: MANAGER} \longrightarrow \text{Tier 4: VP}$$

An approver can only act if all preceding tiers are marked `APPROVED`.

## 2. Step-by-Step Execution Sequence

1. **Guard Validations**:
   - Verify caller has active session (`authGuard`).
   - Verify caller has permission for their tier (`requirePermission`).
   - Verify target application version status is `IN_REVIEW` (reject if `PUBLISHED` or `DRAFT`).

2. **Sequential Precedence Check**:
   - Query `version_approval_logs` for `version_id`.
   - Ensure the previous tier is marked `APPROVED`.
   - Ensure the current tier has not already been approved or rejected.

3. **Deterministic Canonical JSON & Cryptographic Calculation**:
   - Fetch all 10 documentation sections and document checksums for this version snapshot.
   - Sort all keys canonically and construct the snapshot payload.
   - Calculate `content_hash`: Deterministic SHA-256 of Canonical JSON snapshot string.
   - Calculate `signature_hash`: HMAC-SHA256 using `process.env.APP_CRYPTO_SECRET`.
   - Extract `ip_address` and `user_agent` from request headers for non-repudiation.

4. **Atomic Write & Auto-Publish Check (`prisma.$transaction`)**:
   ```typescript
   await prisma.$transaction(async (tx) => {
     // 1. Record approval log
     await tx.version_approval_logs.create({
       data: {
         version_id: versionId,
         approver_id: userId,
         approval_tier: tier,
         status: 'APPROVED',
         note: note || null,
         content_hash: contentHash,
         signature_hash: signatureHash,
         ip_address: ipAddress,
         user_agent: userAgent
       }
     });

     // 2. Check if reached application approval_tier_target
     const application = await tx.applications.findUnique({
       where: { id: appId },
       select: { approval_tier_target: true }
     });

     if (application.approval_tier_target === tier) {
       // Deactivate old active version
       await tx.application_versions.updateMany({
         where: { application_id: appId, is_active: true },
         data: { is_active: false }
       });

       // Publish & activate this version
       await tx.application_versions.update({
         where: { id: versionId },
         data: {
           status: 'PUBLISHED',
           is_active: true,
           published_at: new Date()
         }
       });
     }
   });
   ```

5. **Post-Commit Real-Time Notification Dispatch (`NotificationHelper`)**:
   - After `prisma.$transaction` commits:
     - On `submitForReview`: Dispatches `APPROVAL_REQUIRED` (or `VERSION_RESUBMITTED` if previously `REJECTED`) to Tier 2 (`TEAM_LEADER`) and any prior rejector.
     - On `APPROVED` (intermediate tier): Dispatches `APPROVAL_REQUIRED` to the next tier approver + `VERSION_APPROVED` to the PIC & author.
     - On `APPROVED` (final tier): Dispatches `VERSION_PUBLISHED` to PIC, author, application members, and project leadership.
     - On `REJECTED`: Dispatches `VERSION_REJECTED` (including rejection `comments`) to PIC, author, application members, and prior-tier approvers.
     - On `GET /approvals/:versionId/verify` detecting `TAMPER_DETECTED`: Dispatches `SECURITY_TAMPER_ALERT` to all Super Admins, PIC, and project leadership.

6. **Verification**:
   - Verify `version_approval_logs` row exists with valid `content_hash` and `signature_hash`.
   - If target tier was reached, verify version status switched to `PUBLISHED` and `is_active = true`.
