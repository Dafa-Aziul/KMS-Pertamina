import { UserSession } from '@/middlewares/auth.middleware';
import { SYSTEM_ROLES } from '@/constants/status';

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
      members: Array<{ user: { id: string } }>;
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
    return project.members.some((m) => m.user.id === user.userId);
  }
}

export default RbacHelper;
