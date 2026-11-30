import { ApprovalTier } from '@/constants/status';

export class ApprovalMapper {
  static toApprovalLogDto(log: any) {
    return {
      id: log.id,
      approval_code: log.approval_code,
      application_version_id: log.application_version_id,
      version_number: log.version?.version_number ?? null,
      application_id: log.version?.application?.id ?? null,
      application_name: log.version?.application?.application_name ?? null,
      project_name: log.version?.application?.project?.project_name ?? null,
      division: log.version?.application?.project?.function?.name ?? null,
      tier_level: log.tier_level,
      action: log.action,
      comments: log.comments ?? null,
      content_hash: log.content_hash,
      signature_hash: log.signature_hash,
      ip_address: log.ip_address,
      user_agent: log.user_agent,
      approver: log.approver
        ? {
            id: log.approver.id,
            name: log.approver.name,
            email: log.approver.email,
            job_title: log.approver.job_title
          }
        : null,
      action_at: log.action_at
    };
  }

  static toPendingInboxItemDto(
    v: any,
    approvedTiersInCycle: Set<string>,
    currentPendingTier: ApprovalTier | null,
    canActNow: boolean,
    currentCycleLogs: any[] = []
  ) {
    return {
      version_id: v.id,
      version_number: v.version_number,
      status: v.status,
      change_note: v.change_note,
      submitted_by: v.author,
      updated_at: v.updated_at,
      application: {
        id: v.application.id,
        application_name: v.application.application_name,
        image_url: v.application.image_url,
        pic_id: v.application.pic_id ?? null,
        pic_name: v.application.pic?.name ?? null,
        project_id: v.application.project_id,
        project_name: v.application.project.project_name,
        division: v.application.project.function?.name ?? null,
        function_id: v.application.project.function_id ?? null,
        team_leader_id: v.application.project.team_leader_id ?? null,
        team_leader_name: v.application.project.team_leader?.name ?? null,
        manager_id: v.application.project.manager_id ?? null,
        manager_name: v.application.project.manager?.name ?? null,
        vp_id: v.application.project.vp_id ?? null,
        vp_name: v.application.project.vp?.name ?? null,
        vp_role_code: v.application.project.vp?.role?.role_code ?? null,
        manager_role_code: v.application.project.manager?.role?.role_code ?? null
      },
      approval_progress: {
        approval_tier_target: v.application.approval_tier_target,
        completed_tiers: Array.from(approvedTiersInCycle),
        current_pending_tier: currentPendingTier,
        can_act_now: canActNow
      },
      recent_logs: currentCycleLogs.map((l: any) => ({
        id: l.id,
        approval_code: l.approval_code,
        tier_level: l.tier_level,
        action: l.action,
        comments: l.comments,
        approver: l.approver,
        action_at: l.action_at
      }))
    };
  }

  static mapGroupByCount<T extends Record<string, any>>(
    rows: T[],
    keyField: keyof T,
    defaultKeys: string[] = []
  ): Record<string, number> {
    const result: Record<string, number> = {};
    for (const k of defaultKeys) {
      result[k] = 0;
    }
    for (const row of rows) {
      const key = String(row[keyField] ?? 'UNSPECIFIED');
      result[key] = row._count?.id ?? 0;
    }
    return result;
  }
}

export default ApprovalMapper;
