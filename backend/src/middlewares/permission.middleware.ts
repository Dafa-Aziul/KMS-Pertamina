import { Request, Response, NextFunction } from 'express';
import { PermissionCache } from '@/utils/permission-cache';
import { ApiResponse } from '@/utils/api-response';
import { SYSTEM_ROLES } from '@/constants/status';
import {
  CONTEXTUAL_PIC_EXCLUSIVE_PERMISSIONS,
  CONTEXTUAL_PIC_GRANTED_PERMISSIONS,
  CONTEXTUAL_VIEWER_BLOCKED_PERMISSIONS
} from '@/helpers/rbac.helper';

export function requirePermission(permissionCode: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      ApiResponse.error(res, 'Autentikasi diperlukan sebelum memeriksa izin akses.', 'UNAUTHORIZED', 401);
      return;
    }

    // 1. Super Admin bypass
    if (req.user.roleCode === SYSTEM_ROLES.SUPER_ADMIN) {
      next();
      return;
    }

    // 2. Contextual Application Scope Check (when operating on a specific application)
    if (req.appAccess) {
      if (
        req.appAccess.effective_role_in_app === 'VIEWER' &&
        CONTEXTUAL_VIEWER_BLOCKED_PERMISSIONS.has(permissionCode)
      ) {
        res.locals.logDetail = permissionCode;
        ApiResponse.error(
          res,
          'Akses ditolak. Anda hanya memiliki akses baca pada aplikasi ini.',
          'FORBIDDEN',
          403
        );
        return;
      }

      // If user is ONLY an ordinary member on THIS application (not its PIC, PIC Project, or Manager),
      // block PIC/Leadership-exclusive actions on this application.
      if (
        CONTEXTUAL_PIC_EXCLUSIVE_PERMISSIONS.has(permissionCode) &&
        (req.appAccess.effective_role_in_app === 'MEMBER' || req.appAccess.effective_role_in_app === 'VIEWER')
      ) {
        res.locals.logDetail = permissionCode;
        ApiResponse.error(
          res,
          'Akses ditolak. Hanya PIC Utama pada aplikasi ini atau pimpinan proyek yang berwenang melakukan aksi tersebut.',
          'FORBIDDEN',
          403
        );
        return;
      }

      // Conversely, if user IS appointed as PIC (or PIC Project) on THIS application,
      // automatically grant PIC-level capabilities on this application regardless of base role.
      if (
        (req.appAccess.is_pic || req.appAccess.is_pic_project) &&
        CONTEXTUAL_PIC_GRANTED_PERMISSIONS.has(permissionCode)
      ) {
        next();
        return;
      }
    }

    // 3. Standard In-Memory PBAC Check
    const hasPermission = PermissionCache.hasPermission(req.user.roleId, permissionCode);

    if (!hasPermission) {
      res.locals.logDetail = permissionCode;
      ApiResponse.error(
        res,
        'Akses ditolak. Anda tidak memiliki izin untuk melakukan aksi ini.',
        'FORBIDDEN',
        403
      );
      return;
    }

    next();
  };
}

export default requirePermission;
