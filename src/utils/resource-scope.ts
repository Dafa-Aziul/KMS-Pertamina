import { Prisma } from '@prisma/client';
import { UserSession } from '@/middlewares/auth.middleware';
import { SYSTEM_ROLES } from '@/constants/status';

export class ResourceScopeHelper {
  static buildProjectScopeWhere(user: UserSession): Prisma.projectsWhereInput {
    if (user.roleCode === SYSTEM_ROLES.SUPER_ADMIN || user.roleCode === SYSTEM_ROLES.VP) {
      return {};
    }

    if (user.roleCode === SYSTEM_ROLES.MANAGER) {
      return { function_id: user.functionId };
    }

    return {
      OR: [
        { team_leader_id: user.userId },
        { members: { some: { user_id: user.userId } } },
        {
          applications: {
            some: {
              OR: [
                { pic_id: user.userId },
                { members: { some: { user_id: user.userId } } }
              ]
            }
          }
        }
      ]
    };
  }

  static buildApplicationScopeWhere(user: UserSession): Prisma.applicationsWhereInput {
    if (user.roleCode === SYSTEM_ROLES.SUPER_ADMIN || user.roleCode === SYSTEM_ROLES.VP) {
      return {};
    }

    if (user.roleCode === SYSTEM_ROLES.MANAGER) {
      return {
        project: { function_id: user.functionId }
      };
    }

    return {
      OR: [
        { pic_id: user.userId },
        { members: { some: { user_id: user.userId } } },
        { project: { team_leader_id: user.userId } },
        { project: { members: { some: { user_id: user.userId } } } }
      ]
    };
  }
}

export default ResourceScopeHelper;
