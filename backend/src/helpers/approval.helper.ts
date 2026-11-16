import { UserSession } from '@/middlewares/auth.middleware';
import { PermissionCache } from '@/utils/permission-cache';
import { AppError } from '@/utils/app-error';
import { PERMISSIONS } from '@/constants/permissions';
import {
  SYSTEM_ROLES,
  APPROVAL_TIER,
  APPROVAL_ACTION,
  ApprovalTier
} from '@/constants/status';

export const TIER_SEQUENCE: ApprovalTier[] = [
  APPROVAL_TIER.PIC,
  APPROVAL_TIER.TEAM_LEADER,
  APPROVAL_TIER.MANAGER,
  APPROVAL_TIER.VP
];

export const TIER_PERMISSION_MAP: Record<ApprovalTier, string> = {
  [APPROVAL_TIER.PIC]: PERMISSIONS.APPROVAL_ACTION_PIC,
  [APPROVAL_TIER.TEAM_LEADER]: PERMISSIONS.APPROVAL_ACTION_ASST_MGR,
  [APPROVAL_TIER.MANAGER]: PERMISSIONS.APPROVAL_ACTION_MGR,
  [APPROVAL_TIER.VP]: PERMISSIONS.APPROVAL_ACTION_VP
};

export interface ApprovableAppScope {
  id: string;
  pic_id: string | null;
  project_id: string;
  project: {
    function_id: string;
    team_leader_id: string | null;
    manager_id: string | null;
    vp_id: string | null;
    vp?: { id: string; role?: { role_code: string } | null } | null;
    manager?: { id: string; role?: { role_code: string } | null } | null;
  };
}

export class ApprovalHelper {
  static getCurrentCycleApprovedTiers(
    logs: Array<{ tier_level: string; action: string; action_at: Date }>
  ): Set<string> {
    let lastRejectedIndex = -1;
    for (let i = 0; i < logs.length; i++) {
      if (logs[i].action === APPROVAL_ACTION.REJECTED) {
        lastRejectedIndex = i;
      }
    }

    const cycleLogs = lastRejectedIndex >= 0 ? logs.slice(lastRejectedIndex + 1) : logs;
    const approvedTiers = new Set<string>();
    for (const log of cycleLogs) {
      if (log.action === APPROVAL_ACTION.APPROVED) {
        approvedTiers.add(log.tier_level);
      }
    }
    return approvedTiers;
  }

  static determineNextPendingTier(
    targetTier: string,
    approvedTiersInCycle: Set<string>
  ): ApprovalTier | null {
    const targetIdx = TIER_SEQUENCE.indexOf(targetTier as ApprovalTier);
    const maxIdx = targetIdx >= 0 ? targetIdx : TIER_SEQUENCE.length - 1;

    for (let i = 0; i <= maxIdx; i++) {
      const candidate = TIER_SEQUENCE[i];
      if (!approvedTiersInCycle.has(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  static canUserApproveTier(
    user: UserSession,
    pendingTier: ApprovalTier,
    app: ApprovableAppScope
  ): boolean {
    if (user.roleCode === SYSTEM_ROLES.SUPER_ADMIN) {
      return true;
    }

    const requiredPerm = TIER_PERMISSION_MAP[pendingTier];
    if (!PermissionCache.hasPermission(user.roleId, requiredPerm)) {
      return false;
    }

    if (pendingTier === APPROVAL_TIER.PIC) {
      return app.pic_id === user.userId;
    }

    if (pendingTier === APPROVAL_TIER.TEAM_LEADER) {
      return app.project.team_leader_id === user.userId;
    }

    if (pendingTier === APPROVAL_TIER.MANAGER) {
      // 1. Direct assignment match
      if (app.project.manager_id === user.userId) {
        return true;
      }
      // 2. If a specific Manager is assigned and it's another user, respect that assignment
      if (app.project.manager_id && app.project.manager?.role?.role_code === SYSTEM_ROLES.MANAGER) {
        return false;
      }
      // 3. Fallback: Function-level Manager authority
      return (
        (user.roleCode === SYSTEM_ROLES.MANAGER ||
          PermissionCache.hasPermission(user.roleId, PERMISSIONS.APPROVAL_ACTION_MGR)) &&
        app.project.function_id === user.functionId
      );
    }

    if (pendingTier === APPROVAL_TIER.VP) {
      // 1. Direct assignment match
      if (app.project.vp_id === user.userId) {
        return true;
      }
      // 2. If a specific VP is assigned and it's another user, respect that assignment
      if (app.project.vp_id && app.project.vp?.role?.role_code === SYSTEM_ROLES.VP) {
        return false;
      }
      // 3. Fallback: Function-level VP authority
      return (
        (user.roleCode === SYSTEM_ROLES.VP ||
          PermissionCache.hasPermission(user.roleId, PERMISSIONS.APPROVAL_ACTION_VP)) &&
        app.project.function_id === user.functionId
      );
    }

    return false;
  }

  static verifyApproverAuthority(
    user: UserSession,
    pendingTier: ApprovalTier,
    app: ApprovableAppScope
  ): void {
    if (user.roleCode === SYSTEM_ROLES.SUPER_ADMIN) {
      return;
    }

    const requiredPerm = TIER_PERMISSION_MAP[pendingTier];
    const hasPerm = PermissionCache.hasPermission(user.roleId, requiredPerm);
    if (!hasPerm) {
      throw AppError.forbidden(
        'FORBIDDEN_TIER_PERMISSION',
        `Akses ditolak. Anda tidak memiliki izin persetujuan pada tahap '${pendingTier}'.`
      );
    }

    if (!this.canUserApproveTier(user, pendingTier, app)) {
      if (pendingTier === APPROVAL_TIER.PIC) {
        throw AppError.forbidden('FORBIDDEN_RESOURCE', 'Hanya PIC Utama aplikasi yang dapat menyetujui tahap ini.');
      }
      if (pendingTier === APPROVAL_TIER.TEAM_LEADER) {
        throw AppError.forbidden(
          'FORBIDDEN_RESOURCE',
          'Anda tidak terdaftar sebagai Team Leader pada proyek induk aplikasi ini.'
        );
      }
      if (pendingTier === APPROVAL_TIER.MANAGER) {
        throw AppError.forbidden(
          'FORBIDDEN_RESOURCE',
          'Anda tidak terdaftar sebagai Manager yang berwenang untuk proyek atau divisi ini.'
        );
      }
      if (pendingTier === APPROVAL_TIER.VP) {
        throw AppError.forbidden(
          'FORBIDDEN_RESOURCE',
          'Anda tidak terdaftar sebagai Vice President (VP) yang berwenang untuk proyek atau divisi ini.'
        );
      }
      throw AppError.forbidden('FORBIDDEN_RESOURCE', 'Akses persetujuan ditolak.');
    }
  }
}

export default ApprovalHelper;
