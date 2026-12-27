import crypto from 'crypto';
import fs from 'fs';
import { Prisma } from '@prisma/client';
import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { ResourceScopeHelper } from '@/utils/resource-scope';
import { AppError, assertFound } from '@/utils/app-error';
import { VERSION_STATUS, APPROVAL_ACTION, APPROVAL_TIER, ApprovalTier, SYSTEM_ROLES } from '@/constants/status';
import { PaginationParams, buildPaginationMeta } from '@/utils/pagination';
import { computeVersionSnapshotIntegrity } from '@/utils/crypto-integrity';
import { calculateFileHash, resolveSafeStoragePath } from '@/utils/file-hash';
import { ApprovalMapper } from '@/mappers';
import { ApprovalHelper } from '@/helpers/approval.helper';
import { NotificationHelper } from '@/helpers/notification.helper';
import { AiIngestionQueue } from '@/utils/ai-queue';
import { ApprovalActionInput } from '@/validations/approval.validation';

export class ApprovalService {
  // List pending approvals

  private static buildApprovalChainWhere(userId: string): Prisma.applicationsWhereInput {
    return {
      OR: [
        { pic_id: userId },
        { project: { pic_project_id: userId } },
        { project: { manager_id: userId } },
        { project: { vp_id: userId } }
      ]
    };
  }

  static async listPendingApprovals(
    user: UserSession,
    pagination: PaginationParams,
    options?: { mode?: 'my_turn' | 'all_in_review'; applicationId?: string }
  ) {
    const mode = options?.mode === 'all_in_review' ? 'all_in_review' : 'my_turn';
    const isSuperAdminMonitor = user.roleCode === SYSTEM_ROLES.SUPER_ADMIN && mode === 'all_in_review';

    const where: Prisma.application_versionsWhereInput = {
      status: VERSION_STATUS.IN_REVIEW,
      ...(!isSuperAdminMonitor && { application: this.buildApprovalChainWhere(user.userId) }),
      ...(options?.applicationId && { application_id: options.applicationId }),
      ...(pagination.search && {
        OR: [
          { version_number: { contains: pagination.search } },
          { change_note: { contains: pagination.search } },
          { application: { application_name: { contains: pagination.search } } }
        ]
      })
    };

    const versionsInReview = await prisma.application_versions.findMany({
      where,
      orderBy: { updated_at: pagination.sortOrder },
      include: {
        author: { select: { id: true, name: true, email: true, job_title: true } },
        application: {
          include: {
            pic: { select: { id: true, name: true } },
            project: {
              include: {
                function: { select: { id: true, name: true } },
                pic_project: { select: { id: true, name: true } },
                vp: { select: { id: true, name: true, role_id: true, role: { select: { role_code: true } } } },
                manager: { select: { id: true, name: true, role_id: true, role: { select: { role_code: true } } } }
              }
            }
          }
        },
        approval_logs: {
          orderBy: { action_at: 'asc' },
          include: {
            approver: { select: { id: true, name: true, email: true, job_title: true } }
          }
        }
      }
    });

    const relevantVersions = isSuperAdminMonitor
      ? versionsInReview
      : versionsInReview.filter((v) =>
          ApprovalHelper.isUserInApprovalChain(user, v.application.approval_tier_target, v.application)
        );

    const mappedItems = relevantVersions.map((v) => {
      const currentCycleLogs = ApprovalHelper.getCurrentCycleLogs(v.approval_logs);
      const approvedTiersInCycle = ApprovalHelper.getCurrentCycleApprovedTiers(v.approval_logs);
      const currentPendingTier = ApprovalHelper.determineNextPendingTier(
        v.application.approval_tier_target,
        approvedTiersInCycle
      );
      const canActNow = currentPendingTier
        ? ApprovalHelper.canUserApproveTier(user, currentPendingTier, v.application)
        : false;

      return ApprovalMapper.toPendingInboxItemDto(
        v,
        approvedTiersInCycle,
        currentPendingTier,
        canActNow,
        currentCycleLogs
      );
    });

    const filteredItems =
      mode === 'my_turn'
        ? mappedItems.filter((item) => item.approval_progress.can_act_now)
        : mappedItems;

    const total = filteredItems.length;
    const paginatedItems = filteredItems.slice(pagination.skip, pagination.skip + pagination.limit);

    return {
      mode,
      items: paginatedItems,
      meta: buildPaginationMeta(total, pagination.page, pagination.limit)
    };
  }

  static async countMyPendingApprovals(user: UserSession): Promise<number> {
    const where: any = {
      status: VERSION_STATUS.IN_REVIEW,
      application: this.buildApprovalChainWhere(user.userId)
    };

    const versionsInReview = await prisma.application_versions.findMany({
      where,
      select: {
        id: true,
        application: {
          select: {
            id: true,
            pic_id: true,
            project_id: true,
            approval_tier_target: true,
            project: {
              select: {
                function_id: true,
                pic_project_id: true,
                manager_id: true,
                vp_id: true,
                vp: { select: { id: true, role_id: true, role: { select: { role_code: true } } } },
                manager: { select: { id: true, role_id: true, role: { select: { role_code: true } } } }
              }
            }
          }
        },
        approval_logs: {
          orderBy: { action_at: 'asc' },
          select: { tier_level: true, action: true, action_at: true }
        }
      }
    });

    let count = 0;
    for (const v of versionsInReview) {
      const approvedTiersInCycle = ApprovalHelper.getCurrentCycleApprovedTiers(v.approval_logs);
      const currentPendingTier = ApprovalHelper.determineNextPendingTier(
        v.application.approval_tier_target,
        approvedTiersInCycle
      );
      if (currentPendingTier && ApprovalHelper.canUserApproveTier(user, currentPendingTier, v.application)) {
        count++;
      }
    }
    return count;
  }

  // List approval audit logs

  static async listApprovalLogs(
    user: UserSession,
    pagination: PaginationParams,
    filters?: { tierLevel?: string; action?: string; versionId?: string; applicationId?: string }
  ) {
    const appScope = ResourceScopeHelper.buildApplicationScopeWhere(user);
    const hasAppScope = Object.keys(appScope).length > 0;
    const versionFilter: Prisma.application_versionsWhereInput | undefined =
      hasAppScope || filters?.applicationId
        ? {
            ...(hasAppScope ? { application: appScope as Prisma.applicationsWhereInput } : {}),
            ...(filters?.applicationId ? { application_id: filters.applicationId } : {})
          }
        : undefined;

    const where: Prisma.version_approval_logsWhereInput = {
      ...(versionFilter && { version: versionFilter }),
      ...(filters?.tierLevel && { tier_level: filters.tierLevel }),
      ...(filters?.action && { action: filters.action }),
      ...(filters?.versionId && { application_version_id: filters.versionId }),
      ...(pagination.search && {
        OR: [
          { approval_code: { contains: pagination.search } },
          { comments: { contains: pagination.search } }
        ]
      })
    };

    const [rows, total] = await Promise.all([
      prisma.version_approval_logs.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { action_at: pagination.sortOrder },
        include: {
          approver: { select: { id: true, name: true, email: true, job_title: true } },
          version: {
            select: {
              id: true,
              version_number: true,
              application: {
                select: {
                  id: true,
                  application_name: true,
                  project: {
                    select: {
                      id: true,
                      project_name: true,
                      function: { select: { id: true, name: true } }
                    }
                  }
                }
              }
            }
          }
        }
      }),
      prisma.version_approval_logs.count({ where })
    ]);

    return {
      items: rows.map((r) => ApprovalMapper.toApprovalLogDto(r)),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit)
    };
  }

  // Process sequential approval or rejection

  private static hashesEqual(a?: string | null, b?: string | null): boolean {
    if (!a || !b) return false;
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  private static async verifyPhysicalDocuments(
    documents: Array<{
      id: string;
      document_name: string;
      file_name: string;
      file_path: string;
      file_hash: string;
    }>
  ) {
    return Promise.all(
      documents.map(async (doc) => {
        const fullPath = resolveSafeStoragePath(doc.file_path, 'storage/private');
        const exists = Boolean(fullPath && fs.existsSync(fullPath));
        const liveFileHash = exists && fullPath ? await calculateFileHash(fullPath) : null;
        const isFileIntact = exists && this.hashesEqual(liveFileHash, doc.file_hash);

        return {
          document_id: doc.id,
          document_name: doc.document_name,
          file_name: doc.file_name,
          recorded_file_hash: doc.file_hash,
          live_file_hash: liveFileHash,
          file_exists_on_disk: exists,
          is_intact: isFileIntact
        };
      })
    );
  }

  static async processApprovalAction(
    versionId: string,
    input: ApprovalActionInput,
    user: UserSession,
    auditMeta: { ipAddress: string; userAgent: string }
  ) {
    let txResult;
    try {
      txResult = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM application_versions WHERE id = ${versionId} FOR UPDATE`;
        const version = await tx.application_versions.findUnique({
          where: { id: versionId },
          include: {
            application: {
              include: {
                project: {
                  include: {
                    function: { select: { id: true, name: true } },
                    vp: { select: { id: true, role_id: true, role: { select: { role_code: true } } } },
                    manager: { select: { id: true, role_id: true, role: { select: { role_code: true } } } }
                  }
                }
              }
            },
            documents: true,
            approval_logs: { orderBy: { action_at: 'asc' } }
          }
        });

        assertFound(version, 'VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');

        if (version.status !== VERSION_STATUS.IN_REVIEW) {
          throw AppError.unprocessable(
            'INVALID_VERSION_STATE',
            `Versi '${version.version_number}' saat ini tidak sedang dalam tahap peninjauan.`
          );
        }

        const approvedTiersInCycle = ApprovalHelper.getCurrentCycleApprovedTiers(version.approval_logs);
        const pendingTier = ApprovalHelper.determineNextPendingTier(
          version.application.approval_tier_target,
          approvedTiersInCycle
        );

        if (!pendingTier) {
          throw AppError.badRequest(
            'ALL_TIERS_ALREADY_APPROVED',
            'Seluruh tahapan tier persetujuan pada versi ini telah selesai disetujui.'
          );
        }

        ApprovalHelper.verifyApproverAuthority(user, pendingTier, version.application);

        const integrity = await computeVersionSnapshotIntegrity(tx, versionId);

        // Pre-approval physical & cryptographic integrity check (Tier 1 verifies physical files; later tiers also verify previous snapshot)
        if (input.action === APPROVAL_ACTION.APPROVED) {
          const docVerifications = await this.verifyPhysicalDocuments(version.documents);
          const allFilesIntact = docVerifications.every((d) => d.is_intact);
          const latestApprovedLog =
            pendingTier !== APPROVAL_TIER.PIC
              ? ApprovalHelper.getLatestCurrentCycleApprovedLog(version.approval_logs)
              : null;
          const isSnapshotIntact = latestApprovedLog
            ? this.hashesEqual(latestApprovedLog.content_hash, integrity.contentHash) &&
              this.hashesEqual(latestApprovedLog.signature_hash, integrity.signatureHash)
            : true;

          if (!isSnapshotIntact || !allFilesIntact) {
            throw AppError.unprocessable(
              'TAMPER_DETECTED',
              'Proses persetujuan gagal: terdeteksi ketidaksesuaian sidik jari kriptografi (SHA-256 / HMAC-SHA256) pada snapshot dokumentasi atau berkas fisik dokumen tidak cocok dengan persetujuan sebelumnya.',
              {
                snapshot_match: isSnapshotIntact,
                all_files_intact: allFilesIntact
              }
            );
          }
        }

        const createdLog = await tx.version_approval_logs.create({
          data: {
            application_version_id: versionId,
            tier_level: pendingTier,
            approver_id: user.userId,
            action: input.action,
            approval_code: integrity.approvalCode,
            content_hash: integrity.contentHash,
            signature_hash: integrity.signatureHash,
            ip_address: auditMeta.ipAddress,
            user_agent: auditMeta.userAgent,
            comments: input.comments ?? null
          },
          include: {
            approver: { select: { id: true, name: true, email: true, job_title: true } }
          }
        });

        let newStatus: string = version.status;
        let isActive: boolean = version.is_active;
        let nextPendingTier: ApprovalTier | null = null;

        if (input.action === APPROVAL_ACTION.REJECTED) {
          newStatus = VERSION_STATUS.REJECTED;
          await tx.application_versions.update({
            where: { id: versionId },
            data: { status: VERSION_STATUS.REJECTED }
          });
        } else {
          approvedTiersInCycle.add(pendingTier);
          nextPendingTier = ApprovalHelper.determineNextPendingTier(
            version.application.approval_tier_target,
            approvedTiersInCycle
          );

          if (!nextPendingTier) {
            newStatus = VERSION_STATUS.PUBLISHED;
            isActive = true;

            await tx.application_versions.updateMany({
              where: { application_id: version.application_id, is_active: true },
              data: { is_active: false }
            });

            await tx.application_versions.update({
              where: { id: versionId },
              data: {
                status: VERSION_STATUS.PUBLISHED,
                is_active: true
              }
            });
          }
        }

        return {
          version_id: version.id,
          application_id: version.application_id,
          version_number: version.version_number,
          previous_status: version.status,
          current_status: newStatus,
          is_active: isActive,
          executed_tier: pendingTier,
          approval_tier_target: version.application.approval_tier_target,
          next_pending_tier: nextPendingTier,
          auto_published: newStatus === VERSION_STATUS.PUBLISHED,
          approval_log: {
            id: createdLog.id,
            approval_code: createdLog.approval_code,
            tier_level: createdLog.tier_level,
            action: createdLog.action,
            comments: createdLog.comments,
            content_hash: createdLog.content_hash,
            signature_hash: createdLog.signature_hash,
            approver: createdLog.approver,
            action_at: createdLog.action_at
          }
        };
      }, {
        maxWait: 5000,
        timeout: 15000,
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted
      });
    } catch (err) {
      if (err instanceof AppError && err.errorConstant === 'TAMPER_DETECTED') {
        await NotificationHelper.notifySecurityTamperAlert(versionId, user);
      }
      throw err;
    }

    // Dispatch post-commit review notifications
    if (input.action === APPROVAL_ACTION.REJECTED) {
      await NotificationHelper.notifyVersionRejected(
        versionId,
        txResult.executed_tier,
        input.comments,
        user
      );
    } else if (txResult.auto_published) {
      await NotificationHelper.notifyVersionPublished(
        versionId,
        txResult.executed_tier,
        user
      );
      AiIngestionQueue.enqueueVersion(versionId);
    } else if (txResult.next_pending_tier) {
      await NotificationHelper.notifyNextTierApprovers(
        versionId,
        txResult.executed_tier,
        txResult.next_pending_tier,
        user
      );
    }

    return txResult;
  }

  // Verify cryptographic integrity

  static async verifyVersionIntegrity(
    versionId: string,
    actor?: UserSession,
    options?: { notifyOnTamper?: boolean }
  ) {
    const version = await prisma.application_versions.findFirst({
      where: {
        id: versionId,
        ...(actor ? { application: ResourceScopeHelper.buildApplicationScopeWhere(actor) } : {})
      },
      include: {
        application: { select: { id: true, application_name: true, approval_tier_target: true } },
        documents: true,
        approval_logs: {
          orderBy: { action_at: 'asc' },
          include: {
            approver: { select: { id: true, name: true, email: true, job_title: true } }
          }
        }
      }
    });

    assertFound(version, 'VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');

    const liveIntegrity = await computeVersionSnapshotIntegrity(prisma, versionId);

    const documentVerifications = await this.verifyPhysicalDocuments(version.documents);

    const allFilesIntact = documentVerifications.every((d) => d.is_intact);
    const isEditableState =
      version.status === VERSION_STATUS.DRAFT || version.status === VERSION_STATUS.REJECTED;
    const latestApprovedLog = isEditableState
      ? null
      : ApprovalHelper.getLatestCurrentCycleApprovedLog(version.approval_logs);

    const isSnapshotIntact = latestApprovedLog
      ? this.hashesEqual(latestApprovedLog.content_hash, liveIntegrity.contentHash) &&
        this.hashesEqual(latestApprovedLog.signature_hash, liveIntegrity.signatureHash)
      : true;

    const isVerified = isSnapshotIntact && allFilesIntact;

    // Trigger security alert if tampering is detected
    if (!isVerified && (options?.notifyOnTamper ?? true)) {
      await NotificationHelper.notifySecurityTamperAlert(versionId, actor);
    }

    return {
      version_id: version.id,
      version_number: version.version_number,
      status: version.status,
      is_active: version.is_active,
      application: version.application,
      integrity_status: isVerified ? 'INTEGRITY_VALID' : 'TAMPER_DETECTED',
      is_verified: isVerified,
      cryptographic_check: {
        live_content_hash: liveIntegrity.contentHash,
        live_signature_hash: liveIntegrity.signatureHash,
        recorded_content_hash: latestApprovedLog?.content_hash ?? null,
        recorded_signature_hash: latestApprovedLog?.signature_hash ?? null,
        snapshot_match: isSnapshotIntact,
        latest_approval_code: latestApprovedLog?.approval_code ?? null,
        latest_approved_tier: latestApprovedLog?.tier_level ?? null,
        latest_approved_at: latestApprovedLog?.action_at ?? null
      },
      physical_documents_check: {
        total_documents: documentVerifications.length,
        all_files_intact: allFilesIntact,
        files: documentVerifications
      },
      verified_at: new Date()
    };
  }
}

export default ApprovalService;
