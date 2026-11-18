import { Prisma } from '@prisma/client';
import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { SYSTEM_ROLES, VERSION_STATUS, APPROVAL_TIER, APPROVAL_ACTION } from '@/constants/status';
import { AppError } from '@/utils/app-error';
import { PaginationParams, buildPaginationMeta } from '@/utils/pagination';
import { CreateVersionInput } from '@/validations/application.validation';
import { copyVersionFiles, deleteDirectorySafe } from '@/utils/file-hash';
import { computeVersionSnapshotIntegrity } from '@/utils/crypto-integrity';
import { ApplicationMapper } from '@/mappers';
import { VersionHelper } from '@/helpers/version.helper';
import { NotificationHelper } from '@/helpers/notification.helper';

export class VersionService {
  static async listVersions(appId: string, pagination: PaginationParams, statusFilter?: string) {
    const where: any = { application_id: appId };
    if (statusFilter) where.status = statusFilter;

    if (pagination.search) {
      where.OR = [
        { version_number: { contains: pagination.search } },
        { change_note: { contains: pagination.search } }
      ];
    }

    const [rows, total] = await Promise.all([
      prisma.application_versions.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { [pagination.sortBy]: pagination.sortOrder },
        include: {
          author: { select: { id: true, name: true, email: true } }
        }
      }),
      prisma.application_versions.count({ where })
    ]);

    return {
      items: rows.map((row) => ApplicationMapper.toVersionDto(row)),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit)
    };
  }

  static async getVersionById(appId: string, versionId: string) {
    const item = await prisma.application_versions.findFirst({
      where: { id: versionId, application_id: appId },
      include: {
        author: { select: { id: true, name: true, email: true, job_title: true } },
        approval_logs: {
          orderBy: { action_at: 'asc' },
          include: {
            approver: { select: { id: true, name: true, email: true, job_title: true } }
          }
        }
      }
    });

    if (!item) {
      throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');
    }

    return {
      ...ApplicationMapper.toVersionDto(item),
      approval_logs: item.approval_logs.map((log) => ({
        id: log.id,
        approval_code: log.approval_code,
        tier_level: log.tier_level,
        action: log.action,
        comments: log.comments,
        content_hash: log.content_hash,
        signature_hash: log.signature_hash,
        approver: log.approver,
        action_at: log.action_at
      }))
    };
  }

  static async addVersion(appId: string, input: CreateVersionInput, user: UserSession) {
    let sourceVersionIdToCopy: string | null = null;

    const createdVersion = await prisma.$transaction(async (tx) => {
      const app = await tx.applications.findUnique({ where: { id: appId } });
      if (!app) {
        throw AppError.notFound('APPLICATION_NOT_FOUND', 'Aplikasi tidak ditemukan.');
      }

      const activePipeline = await tx.application_versions.findFirst({
        where: {
          application_id: appId,
          status: { in: [VERSION_STATUS.DRAFT, VERSION_STATUS.IN_REVIEW] }
        }
      });

      if (activePipeline) {
        throw AppError.badRequest(
          'ACTIVE_DRAFT_EXISTS',
          `Aplikasi ini masih memiliki versi '${activePipeline.version_number}' yang sedang berjalan. Harap selesaikan versi tersebut terlebih dahulu sebelum membuat versi baru.`
        );
      }

      const duplicate = await tx.application_versions.findUnique({
        where: {
          application_id_version_number: {
            application_id: appId,
            version_number: input.version_number
          }
        }
      });

      if (duplicate) {
        throw AppError.conflict(
          'VERSION_ALREADY_EXISTS',
          `Nomor versi '${input.version_number}' sudah pernah digunakan pada aplikasi ini.`
        );
      }

      const sourceVersion = await tx.application_versions.findFirst({
        where: { application_id: appId, is_active: true },
        include: {
          about: true,
          information: true,
          links: true,
          roles: true,
          role_attachments: true,
          features: {
            include: { flows: true, screens: true, role_accesses: true }
          },
          layers: true,
          tech_stacks: true,
          history: true,
          team: true,
          documents: true
        }
      });

      const newVer = await tx.application_versions.create({
        data: {
          application_id: appId,
          version_number: input.version_number,
          status: VERSION_STATUS.DRAFT,
          is_active: false,
          created_by: user.userId,
          change_note: input.change_note
        }
      });

      if (sourceVersion) {
        sourceVersionIdToCopy = sourceVersion.id;
        await VersionHelper.deepCloneVersionSections(tx, sourceVersion, newVer.id);
      }

      return await tx.application_versions.findUnique({
        where: { id: newVer.id },
        include: {
          author: { select: { id: true, name: true, email: true } }
        }
      });
    }, {
      maxWait: 5000,
      timeout: 15000,
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted
    });

    if (sourceVersionIdToCopy && createdVersion) {
      await copyVersionFiles(appId, sourceVersionIdToCopy, createdVersion.id);
    }

    if (createdVersion) {
      await NotificationHelper.notifyVersionDraftCreated(createdVersion.id, user);
    }

    return ApplicationMapper.toVersionDto(createdVersion);
  }

  static async submitForReview(
    appId: string,
    versionId: string,
    user: UserSession,
    auditMeta?: { ipAddress?: string; userAgent?: string; comments?: string }
  ) {
    const result = await prisma.$transaction(async (tx) => {
      const app = await tx.applications.findUnique({
        where: { id: appId },
        select: {
          id: true,
          application_name: true,
          pic_id: true,
          approval_tier_target: true,
          project: { select: { team_leader_id: true } }
        }
      });

      if (!app) {
        throw AppError.notFound('APPLICATION_NOT_FOUND', 'Aplikasi tidak ditemukan.');
      }

      if (
        user.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
        app.pic_id !== user.userId &&
        app.project.team_leader_id !== user.userId
      ) {
        throw AppError.forbidden(
          'FORBIDDEN',
          'Hanya PIC Utama aplikasi ini atau Team Leader proyek yang berwenang mengajukan versi dokumen ke tahap peninjauan (review).'
        );
      }

      const version = await tx.application_versions.findFirst({
        where: { id: versionId, application_id: appId }
      });

      if (!version) {
        throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');
      }

      if (version.status !== VERSION_STATUS.DRAFT && version.status !== VERSION_STATUS.REJECTED) {
        throw AppError.badRequest(
          'INVALID_VERSION_STATE',
          `Versi '${version.version_number}' tidak dapat diajukan karena sedang dalam peninjauan atau sudah dipublikasikan.`
        );
      }

      await VersionHelper.verifyAllSectionsComplete(versionId, tx);

      const wasRejectedBefore = version.status === VERSION_STATUS.REJECTED;

      const integrity = await computeVersionSnapshotIntegrity(tx, versionId);

      const approvalLog = await tx.version_approval_logs.create({
        data: {
          application_version_id: versionId,
          tier_level: APPROVAL_TIER.PIC,
          approver_id: user.userId,
          action: APPROVAL_ACTION.APPROVED,
          approval_code: integrity.approvalCode,
          content_hash: integrity.contentHash,
          signature_hash: integrity.signatureHash,
          ip_address: auditMeta?.ipAddress || '127.0.0.1',
          user_agent: auditMeta?.userAgent || 'KMS-Internal-Client',
          comments: auditMeta?.comments || 'Diajukan dan disetujui oleh PIC Utama (Tier 1 Submitter).'
        }
      });

      const isFinalTier = app.approval_tier_target === APPROVAL_TIER.PIC;
      if (isFinalTier) {
        await tx.application_versions.updateMany({
          where: { application_id: appId, is_active: true },
          data: { is_active: false }
        });
      }

      const updated = await tx.application_versions.update({
        where: { id: versionId },
        data: {
          status: isFinalTier ? VERSION_STATUS.PUBLISHED : VERSION_STATUS.IN_REVIEW,
          ...(isFinalTier ? { is_active: true } : {})
        },
        include: {
          author: { select: { id: true, name: true, email: true } }
        }
      });

      return { updated, approvalLog, wasRejectedBefore };
    }, {
      maxWait: 5000,
      timeout: 15000,
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted
    });

    // Dispatch post-commit submission notification
    await NotificationHelper.notifyVersionSubmitted(versionId, user, result.wasRejectedBefore);

    return {
      ...ApplicationMapper.toVersionDto(result.updated),
      tier_1_approval: {
        approval_code: result.approvalLog.approval_code,
        tier_level: result.approvalLog.tier_level,
        action: result.approvalLog.action,
        content_hash: result.approvalLog.content_hash,
        signature_hash: result.approvalLog.signature_hash,
        action_at: result.approvalLog.action_at
      }
    };
  }

  static async deleteDraftVersion(appId: string, versionId: string) {
    const version = await prisma.application_versions.findFirst({
      where: { id: versionId, application_id: appId }
    });

    if (!version) {
      throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');
    }

    if (version.status === VERSION_STATUS.PUBLISHED) {
      throw AppError.badRequest(
        'CANNOT_DELETE_PUBLISHED_VERSION',
        'Versi yang telah dipublikasikan dikunci secara permanen dan tidak dapat dihapus.'
      );
    }

    if (version.status === VERSION_STATUS.IN_REVIEW) {
      throw AppError.badRequest(
        'VERSION_IN_REVIEW',
        'Versi yang sedang dalam proses peninjauan tidak dapat dihapus. Harap batalkan atau tolak peninjauan terlebih dahulu.'
      );
    }

    await prisma.application_versions.delete({ where: { id: versionId } });
    deleteDirectorySafe(`storage/public/applications/${appId}/versions/${versionId}`);
    deleteDirectorySafe(`storage/private/applications/${appId}/versions/${versionId}`);

    return null;
  }
}

export default VersionService;
