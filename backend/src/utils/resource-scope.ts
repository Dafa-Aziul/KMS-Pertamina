import { Prisma } from '@prisma/client';
import { UserSession } from '@/middlewares/auth.middleware';
import { SYSTEM_ROLES } from '@/constants/status';

export class ResourceScopeHelper {
  static buildProjectScopeWhere(user: UserSession): Prisma.projectsWhereInput {
    // 1. Super Admin & VP: Global cross-function access
    if (user.roleCode === SYSTEM_ROLES.SUPER_ADMIN || user.roleCode === SYSTEM_ROLES.VP) {
      return {};
    }

    // 2. Manager: All projects inside their assigned division
    if (user.roleCode === SYSTEM_ROLES.MANAGER) {
      return { function_id: user.functionId };
    }

    // 3. Team Leader: Assigned projects + any projects containing assigned applications
    if (user.roleCode === SYSTEM_ROLES.TEAM_LEADER) {
      return {
        OR: [
          { team_leader_id: user.userId },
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

    // 4. Developer: Strictly application-isolated to their assigned applications
    if (user.roleCode === SYSTEM_ROLES.DEVELOPER) {
      return {
        applications: {
          some: {
            OR: [
              { pic_id: user.userId },
              { members: { some: { user_id: user.userId } } }
            ]
          }
        }
      };
    }

    // 5. Custom Roles (e.g. ROLE_INTERN, Auditor, Viewer, Staff):
    // Division-level access to all projects in their function, plus any projects containing explicitly assigned applications
    return {
      OR: [
        { function_id: user.functionId },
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
    // 1. Super Admin & VP: Global cross-function access
    if (user.roleCode === SYSTEM_ROLES.SUPER_ADMIN || user.roleCode === SYSTEM_ROLES.VP) {
      return {};
    }

    // 2. Manager: All applications under their division
    if (user.roleCode === SYSTEM_ROLES.MANAGER) {
      return {
        project: { function_id: user.functionId }
      };
    }

    // 3. Team Leader: Applications under led projects + individually assigned applications
    if (user.roleCode === SYSTEM_ROLES.TEAM_LEADER) {
      return {
        OR: [
          { project: { team_leader_id: user.userId } },
          { pic_id: user.userId },
          { members: { some: { user_id: user.userId } } }
        ]
      };
    }

    // 4. Developer: Strictly isolated to assigned applications
    if (user.roleCode === SYSTEM_ROLES.DEVELOPER) {
      return {
        OR: [
          { pic_id: user.userId },
          { members: { some: { user_id: user.userId } } }
        ]
      };
    }

    // 5. Custom Roles (e.g. ROLE_INTERN, Auditor, Viewer, Staff):
    // Division-level access to all applications in their function, plus any explicitly assigned applications
    return {
      OR: [
        { project: { function_id: user.functionId } },
        { pic_id: user.userId },
        { members: { some: { user_id: user.userId } } }
      ]
    };
  }
}

export default ResourceScopeHelper;
