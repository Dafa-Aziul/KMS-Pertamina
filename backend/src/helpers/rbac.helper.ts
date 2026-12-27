import { UserSession } from '@/middlewares/auth.middleware';
import { SYSTEM_ROLES } from '@/constants/status';
import { PERMISSIONS } from '@/constants/permissions';
import { PermissionCache } from '@/utils/permission-cache';

export interface UserApplicationAccessDto {
  is_pic: boolean;
  is_pic_project: boolean;
  is_member: boolean;
  effective_role_in_app: 'SUPER_ADMIN' | 'VP' | 'MANAGER' | 'PIC_PROJECT' | 'PIC' | 'MEMBER' | 'VIEWER';
  can_update_application: boolean;
  can_manage_members: boolean;
  can_create_version: boolean;
  can_delete_version: boolean;
  can_submit_version: boolean;
  can_edit_sections: boolean;
}

export const DOC_EDIT_PERMISSIONS = [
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
  PERMISSIONS.VERSION_DELETE
]);

export const CONTEXTUAL_VIEWER_BLOCKED_PERMISSIONS: Set<string> = new Set([
  ...CONTEXTUAL_PIC_EXCLUSIVE_PERMISSIONS,
  ...DOC_EDIT_PERMISSIONS,
  PERMISSIONS.APPLICATION_DELETE,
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
  ...DOC_EDIT_PERMISSIONS
]);

export class RbacHelper {
  static async resolvePermissions(
    tx: any,
    permissionIds?: string[],
    permissionCodes?: string[]
  ): Promise<Array<{ id: string; permission_code: string }>> {
    const orFilters: any[] = [];
    if (permissionIds && permissionIds.length > 0) {
      orFilters.push({ id: { in: permissionIds } });
    }
    if (permissionCodes && permissionCodes.length > 0) {
      orFilters.push({ permission_code: { in: permissionCodes } });
    }

    if (orFilters.length === 0) return [];

    return tx.permissions.findMany({
      where: { OR: orFilters },
      select: { id: true, permission_code: true }
    });
  }

  static async resolvePermissionIds(
    tx: any,
    permissionIds?: string[],
    permissionCodes?: string[]
  ): Promise<string[]> {
    const matched = await this.resolvePermissions(tx, permissionIds, permissionCodes);
    return matched.map((p) => p.id);
  }

  static hasFullProjectScope(
    project: {
      function_id: string;
      pic_project?: { id: string } | null;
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
    if (project.pic_project?.id === user.userId) {
      return true;
    }
    // Custom Roles (e.g. ROLE_INTERN, Auditor, Viewer, Staff): Division-level project view access
    if (
      user.roleCode !== SYSTEM_ROLES.DEVELOPER &&
      user.roleCode !== SYSTEM_ROLES.PIC_PROJECT &&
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
        pic_project_id?: string | null;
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
        is_pic_project: false,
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
    const picProjectId = app.project?.pic_project_id ?? null;
    const managerId = app.project?.manager_id ?? null;
    const vpId = app.project?.vp_id ?? null;

    const isSuperAdmin = user.roleCode === SYSTEM_ROLES.SUPER_ADMIN;
    const isVp = user.roleCode === SYSTEM_ROLES.VP || vpId === user.userId;
    const isManager =
      (user.roleCode === SYSTEM_ROLES.MANAGER && projectFunctionId === user.functionId) ||
      managerId === user.userId;
    const isPicProject = picProjectId === user.userId;
    const isPic = picId === user.userId;
    const isMember =
      isPic ||
      (Array.isArray(app.members) &&
        app.members.some((m) => (m.user_id ?? m.user?.id) === user.userId));

    const rolePriority: Array<[boolean, UserApplicationAccessDto['effective_role_in_app']]> = [
      [isSuperAdmin, 'SUPER_ADMIN'],
      [isVp, 'VP'],
      [isManager, 'MANAGER'],
      [isPicProject, 'PIC_PROJECT'],
      [isPic, 'PIC'],
      [isMember, 'MEMBER']
    ];
    const effectiveRole = rolePriority.find(([match]) => match)?.[1] ?? 'VIEWER';

    const hasAppLeadership = isSuperAdmin || isManager || isPicProject || isPic;
    const hasAnyDocEditPerm = DOC_EDIT_PERMISSIONS.some((code) =>
      PermissionCache.hasPermission(user.roleId, code)
    );

    return {
      is_pic: isPic,
      is_pic_project: isPicProject,
      is_member: isMember,
      effective_role_in_app: effectiveRole,
      can_update_application: hasAppLeadership,
      can_manage_members: hasAppLeadership,
      can_create_version: hasAppLeadership,
      can_delete_version: hasAppLeadership,
      can_submit_version: isSuperAdmin || isPicProject || isPic || isMember,
      can_edit_sections: hasAppLeadership || (isMember && hasAnyDocEditPerm)
    };
  }
}

export default RbacHelper;
