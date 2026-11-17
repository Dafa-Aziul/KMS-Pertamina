import { UserSession } from '@/middlewares/auth.middleware';
import { SYSTEM_ROLES } from '@/constants/status';
import { PERMISSIONS } from '@/constants/permissions';
import { PermissionCache } from '@/utils/permission-cache';

export interface UserApplicationAccessDto {
  is_pic: boolean;
  is_team_leader: boolean;
  is_member: boolean;
  effective_role_in_app: 'SUPER_ADMIN' | 'VP' | 'MANAGER' | 'TEAM_LEADER' | 'PIC' | 'MEMBER' | 'VIEWER';
  can_update_application: boolean;
  can_manage_members: boolean;
  can_create_version: boolean;
  can_delete_version: boolean;
  can_submit_version: boolean;
  can_edit_sections: boolean;
}

const DOC_EDIT_PERMISSIONS = [
  PERMISSIONS.DOC_SECTION_ABOUT_EDIT,
  PERMISSIONS.DOC_SECTION_INFO_EDIT,
  PERMISSIONS.DOC_SECTION_LINKS_EDIT,
  PERMISSIONS.DOC_SECTION_ROLES_EDIT,
  PERMISSIONS.DOC_SECTION_FEATURES_EDIT,
  PERMISSIONS.DOC_SECTION_ARCH_EDIT,
  PERMISSIONS.DOC_SECTION_TECH_EDIT,
  PERMISSIONS.DOC_SECTION_HISTORY_EDIT,
  PERMISSIONS.DOC_SECTION_TEAM_EDIT,
  PERMISSIONS.DOC_SECTION_FILES_UPLOAD,
  PERMISSIONS.DOC_SECTION_FILES_DELETE
];

export const CONTEXTUAL_PIC_EXCLUSIVE_PERMISSIONS: Set<string> = new Set([
  PERMISSIONS.APPLICATION_UPDATE,
  PERMISSIONS.APPLICATION_ASSIGN_USER,
  PERMISSIONS.VERSION_CREATE,
  PERMISSIONS.VERSION_DELETE,
  PERMISSIONS.VERSION_SUBMIT
]);

export const CONTEXTUAL_PIC_GRANTED_PERMISSIONS: Set<string> = new Set([
  PERMISSIONS.PROJECT_VIEW,
  PERMISSIONS.APPLICATION_VIEW,
  PERMISSIONS.APPLICATION_UPDATE,
  PERMISSIONS.APPLICATION_ASSIGN_USER,
  PERMISSIONS.VERSION_VIEW,
  PERMISSIONS.VERSION_CREATE,
  PERMISSIONS.VERSION_DELETE,
  PERMISSIONS.VERSION_SUBMIT,
  PERMISSIONS.APPROVAL_VIEW_LOGS,
  PERMISSIONS.APPROVAL_ACTION_PIC,
  ...DOC_EDIT_PERMISSIONS
]);

export class RbacHelper {
  static async resolvePermissionIds(
    tx: any,
    permissionIds?: string[],
    permissionCodes?: string[]
  ): Promise<string[]> {
    const orFilters: any[] = [];
    if (permissionIds && permissionIds.length > 0) {
      orFilters.push({ id: { in: permissionIds } });
    }
    if (permissionCodes && permissionCodes.length > 0) {
      orFilters.push({ permission_code: { in: permissionCodes } });
    }

    if (orFilters.length === 0) return [];

    const matched = await tx.permissions.findMany({
      where: { OR: orFilters },
      select: { id: true }
    });

    return matched.map((p: { id: string }) => p.id);
  }

  static hasFullProjectScope(
    project: {
      function_id: string;
      team_leader?: { id: string } | null;
    },
    user?: UserSession
  ): boolean {
    if (!user) return true;
    if (user.roleCode === SYSTEM_ROLES.SUPER_ADMIN || user.roleCode === SYSTEM_ROLES.VP) {
      return true;
    }
    if (user.roleCode === SYSTEM_ROLES.MANAGER && project.function_id === user.functionId) {
      return true;
    }
    if (project.team_leader?.id === user.userId) {
      return true;
    }
    // Custom Roles (e.g. ROLE_INTERN, Auditor, Viewer, Staff): Division-level project view access
    if (
      user.roleCode !== SYSTEM_ROLES.DEVELOPER &&
      user.roleCode !== SYSTEM_ROLES.TEAM_LEADER &&
      project.function_id === user.functionId
    ) {
      return true;
    }
    return false;
  }

  static buildUserApplicationAccess(
    app: {
      pic_id?: string | null;
      pic?: { id: string } | null;
      project?: {
        function_id?: string;
        team_leader_id?: string | null;
        manager_id?: string | null;
        vp_id?: string | null;
        function?: { id: string } | null;
      } | null;
      members?: Array<{ user_id?: string; user?: { id: string } }>;
    },
    user?: UserSession
  ): UserApplicationAccessDto {
    if (!user) {
      return {
        is_pic: false,
        is_team_leader: false,
        is_member: false,
        effective_role_in_app: 'VIEWER',
        can_update_application: false,
        can_manage_members: false,
        can_create_version: false,
        can_delete_version: false,
        can_submit_version: false,
        can_edit_sections: false
      };
    }

    const picId = app.pic_id ?? app.pic?.id ?? null;
    const projectFunctionId = app.project?.function_id ?? app.project?.function?.id ?? null;
    const teamLeaderId = app.project?.team_leader_id ?? null;
    const managerId = app.project?.manager_id ?? null;
    const vpId = app.project?.vp_id ?? null;

    const isSuperAdmin = user.roleCode === SYSTEM_ROLES.SUPER_ADMIN;
    const isVp = user.roleCode === SYSTEM_ROLES.VP || vpId === user.userId;
    const isManager =
      (user.roleCode === SYSTEM_ROLES.MANAGER && projectFunctionId === user.functionId) ||
      managerId === user.userId;
    const isTeamLeader = teamLeaderId === user.userId;
    const isPic = picId === user.userId;
    const isMember =
      isPic ||
      (Array.isArray(app.members) &&
        app.members.some((m) => (m.user_id ?? m.user?.id) === user.userId));

    let effectiveRole: UserApplicationAccessDto['effective_role_in_app'] = 'VIEWER';
    if (isSuperAdmin) effectiveRole = 'SUPER_ADMIN';
    else if (isVp) effectiveRole = 'VP';
    else if (isManager) effectiveRole = 'MANAGER';
    else if (isTeamLeader) effectiveRole = 'TEAM_LEADER';
    else if (isPic) effectiveRole = 'PIC';
    else if (isMember) effectiveRole = 'MEMBER';

    const hasAppLeadership = isSuperAdmin || isManager || isTeamLeader || isPic;
    const hasAnyDocEditPerm = DOC_EDIT_PERMISSIONS.some((code) =>
      PermissionCache.hasPermission(user.roleId, code)
    );

    return {
      is_pic: isPic,
      is_team_leader: isTeamLeader,
      is_member: isMember,
      effective_role_in_app: effectiveRole,
      can_update_application: hasAppLeadership,
      can_manage_members: hasAppLeadership,
      can_create_version: hasAppLeadership,
      can_delete_version: hasAppLeadership,
      can_submit_version: isSuperAdmin || isTeamLeader || isPic,
      can_edit_sections: hasAppLeadership || (isMember && hasAnyDocEditPerm)
    };
  }
}

export default RbacHelper;
