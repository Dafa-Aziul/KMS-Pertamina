import { Request, Response, NextFunction } from 'express';
import { PermissionCache } from '@/utils/permission-cache';
import { ApiResponse } from '@/utils/api-response';
import { SYSTEM_ROLES } from '@/constants/status';

export function requirePermission(permissionCode: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      ApiResponse.error(res, 'Autentikasi diperlukan sebelum memeriksa izin akses.', 'UNAUTHORIZED', 401);
      return;
    }

    // Super Admin bypass
    if (req.user.roleCode === SYSTEM_ROLES.SUPER_ADMIN) {
      next();
      return;
    }

    // In-memory permission check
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
