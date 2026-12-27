import { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/database';
import { ApiResponse } from '@/utils/api-response';
import { SYSTEM_ROLES } from '@/constants/status';
import { RbacHelper } from '@/helpers/rbac.helper';

export function requireResourceAccess(targetType: 'project' | 'application') {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      ApiResponse.error(res, 'Autentikasi diperlukan sebelum memeriksa otorisasi sumber daya.', 'UNAUTHORIZED', 401);
      return;
    }

    const { userId, roleCode, functionId } = req.user;

    try {
      // Application scope
      if (targetType === 'application') {
        const appId = req.params.appId;
        if (!appId) {
          ApiResponse.error(res, 'ID aplikasi wajib disertakan.', 'BAD_REQUEST', 400);
          return;
        }

        const app = await prisma.applications.findUnique({
          where: { id: appId },
          select: {
            id: true,
            pic_id: true,
            project_id: true,
            project: {
              select: {
                function_id: true,
                pic_project_id: true,
                manager_id: true,
                vp_id: true
              }
            },
            members: {
              where: { user_id: userId },
              select: { user_id: true }
            }
          }
        });

        if (!app) {
          ApiResponse.error(res, 'Aplikasi tidak ditemukan.', 'NOT_FOUND', 404);
          return;
        }

        const appAccess = RbacHelper.buildUserApplicationAccess(app, req.user);
        req.appAccess = appAccess;

        // Super Admin & VP bypass
        if (roleCode === SYSTEM_ROLES.SUPER_ADMIN || roleCode === SYSTEM_ROLES.VP) {
          next();
          return;
        }

        // Manager division access
        if (roleCode === SYSTEM_ROLES.MANAGER) {
          if (app.project.function_id === functionId) {
            next();
            return;
          }
          ApiResponse.error(res, 'Aplikasi ini tidak berada di bawah divisi Anda.', 'FORBIDDEN_RESOURCE', 403);
          return;
        }

        // Project-level PIC Project or Manager/VP assignment access
        if (
          app.project.pic_project_id === userId ||
          app.project.manager_id === userId ||
          app.project.vp_id === userId
        ) {
          next();
          return;
        }

        // Application-level PIC or Member assignment access
        if (appAccess.is_pic || appAccess.is_member) {
          next();
          return;
        }

        // Custom Roles (e.g. ROLE_INTERN, Auditor, Viewer, Staff): Division-level read access
        if (roleCode !== SYSTEM_ROLES.DEVELOPER && roleCode !== SYSTEM_ROLES.PIC_PROJECT) {
          if (req.method === 'GET' && app.project.function_id === functionId) {
            next();
            return;
          }
        }

        ApiResponse.error(res, 'Anda tidak memiliki hak akses ke aplikasi ini.', 'FORBIDDEN_RESOURCE', 403);
        return;
      }

      // Super Admin & VP bypass for project scope
      if (roleCode === SYSTEM_ROLES.SUPER_ADMIN || roleCode === SYSTEM_ROLES.VP) {
        next();
        return;
      }

      // Project scope
      if (targetType === 'project') {
        const projectId = req.params.projectId;
        if (!projectId) {
          ApiResponse.error(res, 'ID proyek wajib disertakan.', 'BAD_REQUEST', 400);
          return;
        }

        const project = await prisma.projects.findUnique({
          where: { id: projectId },
          select: { id: true, function_id: true, pic_project_id: true, manager_id: true, vp_id: true }
        });

        if (!project) {
          ApiResponse.error(res, 'Proyek tidak ditemukan.', 'NOT_FOUND', 404);
          return;
        }

        // Manager division access
        if (roleCode === SYSTEM_ROLES.MANAGER) {
          if (project.function_id === functionId || project.manager_id === userId) {
            next();
            return;
          }
          ApiResponse.error(res, 'Proyek ini tidak berada di bawah divisi Anda.', 'FORBIDDEN_RESOURCE', 403);
          return;
        }

        // Project-level structural leadership access (PIC Project / Manager / VP)
        if (
          project.pic_project_id === userId ||
          project.manager_id === userId ||
          project.vp_id === userId
        ) {
          next();
          return;
        }

        // Custom Roles (e.g. ROLE_INTERN, Auditor, Viewer, Staff): Division-level read access
        if (roleCode !== SYSTEM_ROLES.DEVELOPER && roleCode !== SYSTEM_ROLES.PIC_PROJECT) {
          if (project.function_id === functionId) {
            next();
            return;
          }
        }

        // Allow parent project access if user is assigned to any child application
        const hasAssignedAppInProject = await prisma.applications.findFirst({
          where: {
            project_id: projectId,
            OR: [
              { pic_id: userId },
              { members: { some: { user_id: userId } } }
            ]
          },
          select: { id: true }
        });

        if (hasAssignedAppInProject) {
          next();
          return;
        }

        ApiResponse.error(res, 'Anda tidak memiliki hak akses ke proyek ini.', 'FORBIDDEN_RESOURCE', 403);
        return;
      }

      next();
    } catch (err) {
      console.error('[ResourceGuard] Failed to verify resource access:', err);
      ApiResponse.error(res, 'Gagal memverifikasi otorisasi akses sumber daya.', 'INTERNAL_ERROR', 500);
    }
  };
}

export default requireResourceAccess;
