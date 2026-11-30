import { UserSession } from '@/middlewares/auth.middleware';
import { AppError } from '@/utils/app-error';
import {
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

const TIER_LABELS: Record<ApprovalTier, string> = {
  [APPROVAL_TIER.PIC]: 'PIC Utama',
  [APPROVAL_TIER.TEAM_LEADER]: 'Team Leader',
  [APPROVAL_TIER.MANAGER]: 'Manager',
  [APPROVAL_TIER.VP]: 'Vice President (VP)'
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

export interface ApprovalChainApp {
  pic_id: string | null;
  project: {
    team_leader_id: string | null;
    manager_id: string | null;
    vp_id: string | null;
  };
}

export class ApprovalHelper {
  static getCurrentCycleLogs<T extends { action: string }>(logs: T[]): T[] {
    let lastRejectedIndex = -1;
    for (let i = 0; i < logs.length; i++) {
      if (logs[i].action === APPROVAL_ACTION.REJECTED) {
        lastRejectedIndex = i;
      }
    }

    return lastRejectedIndex >= 0 ? logs.slice(lastRejectedIndex + 1) : logs;
  }

  static getCurrentCycleApprovedTiers(
    logs: Array<{ tier_level: string; action: string; action_at: Date }>
  ): Set<string> {
    const cycleLogs = this.getCurrentCycleLogs(logs);
    const approvedTiers = new Set<string>();
    for (const log of cycleLogs) {
      if (log.action === APPROVAL_ACTION.APPROVED) {
        approvedTiers.add(log.tier_level);
      }
    }
    return approvedTiers;
  }

  static getLatestCurrentCycleApprovedLog<
    T extends { action: string; content_hash: string; signature_hash: string }
  >(logs: T[]): T | null {
    const cycleLogs = this.getCurrentCycleLogs(logs);
    for (let i = cycleLogs.length - 1; i >= 0; i--) {
      if (cycleLogs[i].action === APPROVAL_ACTION.APPROVED) {
        return cycleLogs[i];
      }
    }
    return null;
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

  private static getTierAssigneeId(tier: ApprovalTier, app: ApprovalChainApp): string | null {
    if (tier === APPROVAL_TIER.PIC) return app.pic_id;
    if (tier === APPROVAL_TIER.TEAM_LEADER) return app.project.team_leader_id;
    if (tier === APPROVAL_TIER.MANAGER) return app.project.manager_id;
    if (tier === APPROVAL_TIER.VP) return app.project.vp_id;
    return null;
  }

  static canUserApproveTier(
    user: UserSession,
    pendingTier: ApprovalTier,
    app: ApprovableAppScope
  ): boolean {
    const assigneeId = this.getTierAssigneeId(pendingTier, app);
    return Boolean(assigneeId && assigneeId === user.userId);
  }

  static isUserInApprovalChain(
    user: UserSession,
    targetTier: string,
    app: ApprovalChainApp
  ): boolean {
    const targetIdx = TIER_SEQUENCE.indexOf(targetTier as ApprovalTier);
    const maxIdx = targetIdx >= 0 ? targetIdx : TIER_SEQUENCE.length - 1;

    for (let i = 0; i <= maxIdx; i++) {
      if (this.getTierAssigneeId(TIER_SEQUENCE[i], app) === user.userId) {
        return true;
      }
    }
    return false;
  }

  static validateApprovalChainComplete(targetTier: string, app: ApprovalChainApp): void {
    const targetIdx = TIER_SEQUENCE.indexOf(targetTier as ApprovalTier);
    const maxIdx = targetIdx >= 0 ? targetIdx : TIER_SEQUENCE.length - 1;

    const missing: string[] = [];
    for (let i = 0; i <= maxIdx; i++) {
      const tier = TIER_SEQUENCE[i];
      if (!this.getTierAssigneeId(tier, app)) {
        missing.push(TIER_LABELS[tier]);
      }
    }

    if (missing.length > 0) {
      throw AppError.unprocessable(
        'INCOMPLETE_APPROVAL_CHAIN',
        `Tidak dapat mengajukan review karena pejabat persetujuan berikut belum ditugaskan pada aplikasi/proyek: ${missing.join(', ')}.`
      );
    }
  }

  static verifyApproverAuthority(
    user: UserSession,
    pendingTier: ApprovalTier,
    app: ApprovableAppScope
  ): void {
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
          'Anda tidak terdaftar sebagai Manager pada proyek induk aplikasi ini.'
        );
      }
      if (pendingTier === APPROVAL_TIER.VP) {
        throw AppError.forbidden(
          'FORBIDDEN_RESOURCE',
          'Anda tidak terdaftar sebagai Vice President (VP) pada proyek induk aplikasi ini.'
        );
      }
      throw AppError.forbidden('FORBIDDEN_RESOURCE', 'Akses persetujuan ditolak.');
    }
  }
}

export default ApprovalHelper;
