import crypto from 'crypto';
import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { SseManager } from '@/utils/sse-manager';
import { PermissionCache } from '@/utils/permission-cache';
import { TIER_PERMISSION_MAP } from '@/helpers/approval.helper';
import {
  SYSTEM_ROLES,
  APPROVAL_TIER,
  APPROVAL_ACTION,
  ApprovalTier
} from '@/constants/status';

export const NOTIFICATION_TYPES = {
  APPROVAL_REQUIRED: 'APPROVAL_REQUIRED',
  VERSION_RESUBMITTED: 'VERSION_RESUBMITTED',
  VERSION_APPROVED: 'VERSION_APPROVED',
  VERSION_REJECTED: 'VERSION_REJECTED',
  VERSION_PUBLISHED: 'VERSION_PUBLISHED',
  VERSION_DRAFT_CREATED: 'VERSION_DRAFT_CREATED',
  DOCUMENT_UPLOADED_BY_MEMBER: 'DOCUMENT_UPLOADED_BY_MEMBER',
  PROJECT_ASSIGNED: 'PROJECT_ASSIGNED',
  APPLICATION_ASSIGNED: 'APPLICATION_ASSIGNED',
  RESOURCE_UNASSIGNED: 'RESOURCE_UNASSIGNED',
  APPLICATION_STATUS_CHANGED: 'APPLICATION_STATUS_CHANGED',
  SECURITY_TAMPER_ALERT: 'SECURITY_TAMPER_ALERT'
} as const;

export interface DispatchNotificationInput {
  recipientIds: Array<string | null | undefined>;
  actor?: { userId: string; name: string } | null;
  type: string;
  title: string;
  message: string;
  referenceType?: 'VERSION' | 'APPLICATION' | 'PROJECT';
  referenceId?: string;
  projectId?: string | null;
  applicationId?: string | null;
  versionId?: string | null;
  excludeActor?: boolean;
}

export class NotificationHelper {
  static async dispatch(input: DispatchNotificationInput): Promise<void> {
    try {
      const excludeId = input.excludeActor !== false ? input.actor?.userId : undefined;
      const uniqueRecipients = Array.from(
        new Set(
          input.recipientIds.filter(
            (id): id is string => Boolean(id) && id !== excludeId
          )
        )
      );

      if (uniqueRecipients.length === 0) return;

      const now = new Date();
      const rowsToInsert = uniqueRecipients.map((uid) => ({
        id: crypto.randomUUID(),
        user_id: uid,
        actor_id: input.actor?.userId ?? null,
        type: input.type,
        title: input.title,
        message: input.message,
        reference_type: input.referenceType ?? null,
        reference_id: input.referenceId ?? null,
        project_id: input.projectId ?? null,
        application_id: input.applicationId ?? null,
        version_id: input.versionId ?? null,
        is_read: false,
        created_at: now
      }));

      await prisma.notifications.createMany({
        data: rowsToInsert
      });

      // Push real-time SSE event to connected users
      for (const row of rowsToInsert) {
        SseManager.emitToUser(row.user_id, 'notification', {
          id: row.id,
          user_id: row.user_id,
          type: row.type,
          title: row.title,
          message: row.message,
          reference_type: row.reference_type,
          reference_id: row.reference_id,
          project_id: row.project_id,
          application_id: row.application_id,
          version_id: row.version_id,
          is_read: false,
          read_at: null,
          actor: input.actor
            ? { id: input.actor.userId, name: input.actor.name, job_title: null }
            : null,
          created_at: row.created_at
        });
      }
    } catch (err) {
      // Fail-safe: do not fail main business request if notification dispatch fails
      console.error('[NotificationHelper] Failed to dispatch notifications:', err);
    }
  }

  static async resolveTierApproverUserIds(
    targetTier: ApprovalTier,
    app: {
      pic_id: string | null;
      project: {
        function_id: string;
        team_leader_id: string | null;
        manager_id: string | null;
        vp_id: string | null;
        members: Array<{ user_id: string }>;
      };
    }
  ): Promise<string[]> {
    const requiredPerm = TIER_PERMISSION_MAP[targetTier];

    if (targetTier === APPROVAL_TIER.PIC) {
      return app.pic_id ? [app.pic_id] : [];
    }

    if (targetTier === APPROVAL_TIER.TEAM_LEADER) {
      const candidateIds = new Set<string>();
      if (app.project.team_leader_id) candidateIds.add(app.project.team_leader_id);
      for (const m of app.project.members) candidateIds.add(m.user_id);

      if (candidateIds.size === 0) return [];
      const users = await prisma.users.findMany({
        where: { id: { in: Array.from(candidateIds) }, status: 'ACTIVE' },
        select: { id: true, role_id: true, role: { select: { role_code: true } } }
      });

      return users
        .filter(
          (u) =>
            u. id === app.project.team_leader_id ||
            u.role.role_code === SYSTEM_ROLES.SUPER_ADMIN ||
            PermissionCache.hasPermission(u.role_id, requiredPerm)
        )
        .map((u) => u.id);
    }

    if (targetTier === APPROVAL_TIER.MANAGER) {
      if (app.project.manager_id) {
        return [app.project.manager_id];
      }
      const divManagers = await prisma.users.findMany({
        where: {
          function_id: app.project.function_id,
          status: 'ACTIVE'
        },
        select: { id: true, role_id: true, role: { select: { role_code: true } } }
      });
      return divManagers
        .filter(
          (u) =>
            u.role.role_code === SYSTEM_ROLES.MANAGER ||
            PermissionCache.hasPermission(u.role_id, requiredPerm)
        )
        .map((u) => u.id);
    }

    if (targetTier === APPROVAL_TIER.VP) {
      if (app.project.vp_id) {
        return [app.project.vp_id];
      }
      const vps = await prisma.users.findMany({
        where: {
          status: 'ACTIVE',
          role: { role_code: SYSTEM_ROLES.VP }
        },
        select: { id: true }
      });
      return vps.map((u) => u.id);
    }

    return [];
  }

  static async notifyVersionSubmitted(
    versionId: string,
    actor: UserSession,
    wasRejectedBefore: boolean
  ): Promise<void> {
    try {
      const version = await prisma.application_versions.findUnique({
        where: { id: versionId },
        include: {
          application: {
            include: {
              project: { include: { members: { select: { user_id: true } } } },
              members: { select: { user_id: true } }
            }
          },
          approval_logs: {
            orderBy: { action_at: 'desc' },
            include: { approver: { select: { id: true, name: true } } }
          }
        }
      });

      if (!version) return;

      const appName = version.application.application_name;
      const verNum = version.version_number;
      const projectId = version.application.project_id;
      const appId = version.application_id;

      // Notify immediately if target tier is PIC and version auto-published
      if (version.status === 'PUBLISHED') {
        await this.notifyVersionPublished(versionId, APPROVAL_TIER.PIC, actor);
        return;
      }

      // Resolve next tier approvers (Tier 2: TEAM_LEADER)
      const nextTierApprovers = await this.resolveTierApproverUserIds(
        APPROVAL_TIER.TEAM_LEADER,
        version.application
      );

      if (wasRejectedBefore) {
        const lastRejection = version.approval_logs.find((l) => l.action === APPROVAL_ACTION.REJECTED);
        const rejectorInfo = lastRejection?.approver
          ? ` (sebelumnya ditolak oleh ${lastRejection.approver.name} pada Tier ${lastRejection.tier_level})`
          : '';

        // Notify Tier 2 approvers of resubmission
        await this.dispatch({
          recipientIds: nextTierApprovers,
          actor,
          type: NOTIFICATION_TYPES.VERSION_RESUBMITTED,
          title: `Revisi Selesai & Diajukan Kembali: ${appName} v${verNum}`,
          message: `PIC (${actor.name}) telah menyelesaikan revisi pada Versi ${verNum} aplikasi '${appName}'${rejectorInfo} dan kini menunggu persetujuan Tier TEAM_LEADER Anda.`,
          referenceType: 'VERSION',
          referenceId: version.id,
          projectId,
          applicationId: appId,
          versionId: version.id
        });

        // Notify previous rejector if outside Tier 2
        if (
          lastRejection?.approver_id &&
          !nextTierApprovers.includes(lastRejection.approver_id)
        ) {
          await this.dispatch({
            recipientIds: [lastRejection.approver_id],
            actor,
            type: NOTIFICATION_TYPES.VERSION_RESUBMITTED,
            title: `Tindak Lanjut Revisi Anda: ${appName} v${verNum}`,
            message: `PIC (${actor.name}) telah memperbaiki Versi ${verNum} aplikasi '${appName}' sesuai catatan penolakan Anda dan kini sedang dalam proses peninjauan ulang.`,
            referenceType: 'VERSION',
            referenceId: version.id,
            projectId,
            applicationId: appId,
            versionId: version.id
          });
        }
      } else {
        // Initial review submission
        await this.dispatch({
          recipientIds: nextTierApprovers,
          actor,
          type: NOTIFICATION_TYPES.APPROVAL_REQUIRED,
          title: `Menunggu Persetujuan Tier TEAM_LEADER: ${appName} v${verNum}`,
          message: `PIC (${actor.name}) mengajukan Versi ${verNum} aplikasi '${appName}' ke tahap peninjauan. Silakan periksa dan berikan persetujuan Anda.`,
          referenceType: 'VERSION',
          referenceId: version.id,
          projectId,
          applicationId: appId,
          versionId: version.id
        });
      }
    } catch (err) {
      console.error('[NotificationHelper] notifyVersionSubmitted error:', err);
    }
  }

  static async notifyNextTierApprovers(
    versionId: string,
    executedTier: ApprovalTier,
    nextTier: ApprovalTier,
    actor: UserSession
  ): Promise<void> {
    try {
      const version = await prisma.application_versions.findUnique({
        where: { id: versionId },
        include: {
          application: {
            include: {
              project: { include: { members: { select: { user_id: true } } } }
            }
          }
        }
      });

      if (!version) return;

      const appName = version.application.application_name;
      const verNum = version.version_number;
      const projectId = version.application.project_id;
      const appId = version.application_id;

      const nextApprovers = await this.resolveTierApproverUserIds(nextTier, version.application);

      // Notify next tier approvers
      await this.dispatch({
        recipientIds: nextApprovers,
        actor,
        type: NOTIFICATION_TYPES.APPROVAL_REQUIRED,
        title: `Menunggu Persetujuan Tier ${nextTier}: ${appName} v${verNum}`,
        message: `Versi ${verNum} aplikasi '${appName}' telah disetujui pada Tier ${executedTier} oleh ${actor.name} dan kini menunggu persetujuan Tier ${nextTier} Anda.`,
        referenceType: 'VERSION',
        referenceId: version.id,
        projectId,
        applicationId: appId,
        versionId: version.id
      });

      // Notify PIC & author of tier progression
      await this.dispatch({
        recipientIds: [version.application.pic_id, version.created_by],
        actor,
        type: NOTIFICATION_TYPES.VERSION_APPROVED,
        title: `Lolos Tier ${executedTier}: ${appName} v${verNum}`,
        message: `${actor.name} menyetujui Versi ${verNum} aplikasi '${appName}' pada Tier ${executedTier}. Giliran selanjutnya: Tier ${nextTier}.`,
        referenceType: 'VERSION',
        referenceId: version.id,
        projectId,
        applicationId: appId,
        versionId: version.id
      });
    } catch (err) {
      console.error('[NotificationHelper] notifyNextTierApprovers error:', err);
    }
  }

  static async notifyVersionRejected(
    versionId: string,
    executedTier: ApprovalTier,
    comments: string | null | undefined,
    actor: UserSession
  ): Promise<void> {
    try {
      const version = await prisma.application_versions.findUnique({
        where: { id: versionId },
        include: {
          application: {
            include: {
              members: { select: { user_id: true } }
            }
          },
          approval_logs: {
            orderBy: { action_at: 'asc' }
          }
        }
      });

      if (!version) return;

      const appName = version.application.application_name;
      const verNum = version.version_number;
      const reasonText = comments ? ` Catatan Revisi: "${comments}"` : '';

      // Collect recipients: PIC, author, app members, and prior approvers
      const recipients = new Set<string>();
      if (version.application.pic_id) recipients.add(version.application.pic_id);
      if (version.created_by) recipients.add(version.created_by);
      for (const m of version.application.members) recipients.add(m.user_id);
      for (const log of version.approval_logs) {
        if (log.action === APPROVAL_ACTION.APPROVED) {
          recipients.add(log.approver_id);
        }
      }

      await this.dispatch({
        recipientIds: Array.from(recipients),
        actor,
        type: NOTIFICATION_TYPES.VERSION_REJECTED,
        title: `Versi ${verNum} Ditolak pada Tier ${executedTier}: ${appName}`,
        message: `${actor.name} menolak Versi ${verNum} aplikasi '${appName}' pada Tier ${executedTier}.${reasonText}`,
        referenceType: 'VERSION',
        referenceId: version.id,
        projectId: version.application.project_id,
        applicationId: version.application_id,
        versionId: version.id
      });
    } catch (err) {
      console.error('[NotificationHelper] notifyVersionRejected error:', err);
    }
  }

  static async notifyVersionPublished(
    versionId: string,
    finalTier: ApprovalTier,
    actor: UserSession
  ): Promise<void> {
    try {
      const version = await prisma.application_versions.findUnique({
        where: { id: versionId },
        include: {
          application: {
            include: {
              project: true,
              members: { select: { user_id: true } }
            }
          }
        }
      });

      if (!version) return;

      const appName = version.application.application_name;
      const verNum = version.version_number;

      const recipients = new Set<string>();
      if (version.application.pic_id) recipients.add(version.application.pic_id);
      if (version.created_by) recipients.add(version.created_by);
      if (version.application.project.team_leader_id) recipients.add(version.application.project.team_leader_id);
      if (version.application.project.manager_id) recipients.add(version.application.project.manager_id);
      if (version.application.project.vp_id) recipients.add(version.application.project.vp_id);
      for (const m of version.application.members) recipients.add(m.user_id);

      await this.dispatch({
        recipientIds: Array.from(recipients),
        actor,
        type: NOTIFICATION_TYPES.VERSION_PUBLISHED,
        title: `Resmi Dipublikasikan (PUBLISHED): ${appName} v${verNum}`,
        message: `Versi ${verNum} aplikasi '${appName}' telah menyelesaikan persetujuan final (Tier ${finalTier}) oleh ${actor.name} dan kini resmi aktif (PUBLISHED).`,
        referenceType: 'VERSION',
        referenceId: version.id,
        projectId: version.application.project_id,
        applicationId: version.application_id,
        versionId: version.id
      });
    } catch (err) {
      console.error('[NotificationHelper] notifyVersionPublished error:', err);
    }
  }

  static async notifyResourceAssignment(params: {
    targetUserIds: Array<string | null | undefined>;
    resourceType: 'PROJECT' | 'APPLICATION';
    resourceId: string;
    resourceName: string;
    projectId?: string | null;
    applicationId?: string | null;
    roleContext?: string;
    actor?: UserSession;
  }): Promise<void> {
    const isProject = params.resourceType === 'PROJECT';
    const type = isProject
      ? NOTIFICATION_TYPES.PROJECT_ASSIGNED
      : NOTIFICATION_TYPES.APPLICATION_ASSIGNED;
    const label = isProject ? 'Proyek' : 'Aplikasi';
    const roleInfo = params.roleContext ? ` sebagai ${params.roleContext}` : '';
    const actorInfo = params.actor ? ` oleh ${params.actor.name}` : '';

    await this.dispatch({
      recipientIds: params.targetUserIds,
      actor: params.actor ?? null,
      type,
      title: `Penugasan ${label} Baru: ${params.resourceName}`,
      message: `Anda telah ditugaskan pada ${label.toLowerCase()} '${params.resourceName}'${roleInfo}${actorInfo}.`,
      referenceType: params.resourceType,
      referenceId: params.resourceId,
      projectId: isProject ? params.resourceId : (params.projectId ?? null),
      applicationId: isProject ? null : (params.applicationId ?? params.resourceId),
      versionId: null
    });
  }

  static async notifySecurityTamperAlert(
    versionId: string,
    actor?: UserSession
  ): Promise<void> {
    try {
      const version = await prisma.application_versions.findUnique({
        where: { id: versionId },
        include: {
          application: {
            include: { project: true }
          }
        }
      });

      if (!version) return;

      const superAdmins = await prisma.users.findMany({
        where: {
          status: 'ACTIVE',
          role: { role_code: SYSTEM_ROLES.SUPER_ADMIN }
        },
        select: { id: true }
      });

      const recipients = new Set<string>(superAdmins.map((sa) => sa.id));
      if (version.application.pic_id) recipients.add(version.application.pic_id);
      if (version.application.project.team_leader_id) recipients.add(version.application.project.team_leader_id);
      if (version.application.project.manager_id) recipients.add(version.application.project.manager_id);
      if (version.application.project.vp_id) recipients.add(version.application.project.vp_id);

      const appName = version.application.application_name;
      const verNum = version.version_number;

      await this.dispatch({
        recipientIds: Array.from(recipients),
        actor: actor ?? null,
        excludeActor: false,
        type: NOTIFICATION_TYPES.SECURITY_TAMPER_ALERT,
        title: `PERINGATAN KEAMANAN (TAMPER DETECTED): ${appName} v${verNum}`,
        message: `Terdeteksi ketidaksesuaian sidik jari kriptografi (SHA-256 / HMAC-SHA256) pada snapshot atau berkas fisik Versi ${verNum} aplikasi '${appName}'. Segera lakukan audit keamanan!`,
        referenceType: 'VERSION',
        referenceId: version.id,
        projectId: version.application.project_id,
        applicationId: version.application_id,
        versionId: version.id
      });
    } catch (err) {
      console.error('[NotificationHelper] notifySecurityTamperAlert error:', err);
    }
  }

  static async notifyVersionDraftCreated(
    versionId: string,
    actor: UserSession
  ): Promise<void> {
    try {
      const version = await prisma.application_versions.findUnique({
        where: { id: versionId },
        include: {
          application: {
            include: {
              project: true,
              members: { select: { user_id: true } }
            }
          }
        }
      });

      if (!version) return;

      const recipients = new Set<string>();
      if (version.application.pic_id) recipients.add(version.application.pic_id);
      if (version.application.project.team_leader_id) recipients.add(version.application.project.team_leader_id);
      for (const m of version.application.members) recipients.add(m.user_id);

      const appName = version.application.application_name;
      const verNum = version.version_number;

      await this.dispatch({
        recipientIds: Array.from(recipients),
        actor,
        type: NOTIFICATION_TYPES.VERSION_DRAFT_CREATED,
        title: `Versi Draft Baru Dibuka: ${appName} v${verNum}`,
        message: `${actor.name} telah membuka ruang kerja Versi ${verNum} (DRAFT) untuk aplikasi '${appName}'. Silakan perbarui seksi dokumentasi sesuai catatan perubahan.`,
        referenceType: 'VERSION',
        referenceId: version.id,
        projectId: version.application.project_id,
        applicationId: version.application_id,
        versionId: version.id
      });
    } catch (err) {
      console.error('[NotificationHelper] notifyVersionDraftCreated error:', err);
    }
  }

  static async notifyDocumentUploadedByMember(
    appId: string,
    versionId: string,
    documentName: string,
    category: string,
    actor?: UserSession
  ): Promise<void> {
    try {
      const version = await prisma.application_versions.findUnique({
        where: { id: versionId },
        include: {
          application: { select: { id: true, project_id: true, application_name: true, pic_id: true } }
        }
      });

      if (!version || !version.application.pic_id) return;

      const appName = version.application.application_name;
      const verNum = version.version_number;
      const actorName = actor?.name || 'Anggota Tim';

      await this.dispatch({
        recipientIds: [version.application.pic_id],
        actor: actor ?? null,
        type: NOTIFICATION_TYPES.DOCUMENT_UPLOADED_BY_MEMBER,
        title: `Dokumen Baru Diunggah pada ${appName} v${verNum}`,
        message: `${actorName} telah mengunggah dokumen '${documentName}' (Kategori: ${category}) pada Versi ${verNum} aplikasi '${appName}'. Silakan periksa sebelum diajukan ke tahap review.`,
        referenceType: 'VERSION',
        referenceId: version.id,
        projectId: version.application.project_id,
        applicationId: appId,
        versionId: version.id
      });
    } catch (err) {
      console.error('[NotificationHelper] notifyDocumentUploadedByMember error:', err);
    }
  }

  static async notifyResourceUnassigned(params: {
    targetUserIds: Array<string | null | undefined>;
    resourceType: 'PROJECT' | 'APPLICATION';
    resourceId: string;
    resourceName: string;
    projectId?: string | null;
    applicationId?: string | null;
    roleContext?: string;
    replacedByName?: string;
    actor?: UserSession;
  }): Promise<void> {
    const isProject = params.resourceType === 'PROJECT';
    const label = isProject ? 'Proyek' : 'Aplikasi';
    const roleInfo = params.roleContext ? ` sebagai ${params.roleContext}` : '';
    const handoverInfo = params.replacedByName
      ? ` dan telah dialihkan kepada ${params.replacedByName}`
      : '';
    const actorInfo = params.actor ? ` oleh ${params.actor.name}` : '';

    await this.dispatch({
      recipientIds: params.targetUserIds,
      actor: params.actor ?? null,
      type: NOTIFICATION_TYPES.RESOURCE_UNASSIGNED,
      title: `Perubahan Penugasan ${label}: ${params.resourceName}`,
      message: `Penugasan Anda${roleInfo} pada ${label.toLowerCase()} '${params.resourceName}' telah berakhir${handoverInfo}${actorInfo}.`,
      referenceType: params.resourceType,
      referenceId: params.resourceId,
      projectId: isProject ? params.resourceId : (params.projectId ?? null),
      applicationId: isProject ? null : (params.applicationId ?? params.resourceId),
      versionId: null
    });
  }

  static async notifyApplicationStatusChanged(
    appId: string,
    oldStatus: string,
    newStatus: string,
    actor?: UserSession
  ): Promise<void> {
    try {
      const app = await prisma.applications.findUnique({
        where: { id: appId },
        include: {
          project: true,
          members: { select: { user_id: true } }
        }
      });

      if (!app) return;

      const recipients = new Set<string>();
      if (app.pic_id) recipients.add(app.pic_id);
      if (app.project.team_leader_id) recipients.add(app.project.team_leader_id);
      if (app.project.manager_id) recipients.add(app.project.manager_id);
      if (app.project.vp_id) recipients.add(app.project.vp_id);
      for (const m of app.members) recipients.add(m.user_id);

      const actorInfo = actor ? ` oleh ${actor.name}` : '';

      await this.dispatch({
        recipientIds: Array.from(recipients),
        actor: actor ?? null,
        type: NOTIFICATION_TYPES.APPLICATION_STATUS_CHANGED,
        title: `Perubahan Status Aplikasi (${newStatus}): ${app.application_name}`,
        message: `Status pengembangan aplikasi '${app.application_name}' telah diubah dari '${oldStatus}' menjadi '${newStatus}'${actorInfo}.`,
        referenceType: 'APPLICATION',
        referenceId: app.id,
        projectId: app.project_id,
        applicationId: app.id,
        versionId: null
      });
    } catch (err) {
      console.error('[NotificationHelper] notifyApplicationStatusChanged error:', err);
    }
  }
}

export default NotificationHelper;
