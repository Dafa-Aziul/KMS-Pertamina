import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env';
import { ApiResponse } from '@/utils/api-response';
import { PermissionCache } from '@/utils/permission-cache';
import type { UserApplicationAccessDto } from '@/helpers/rbac.helper';

export interface UserSession {
  userId: string;
  email: string;
  name: string;
  roleId: string;
  roleCode: string;
  functionId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserSession;
      appAccess?: UserApplicationAccessDto;
    }
  }
}

export function authGuard(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.kms_token;

  if (!token) {
    ApiResponse.error(res, 'Autentikasi diperlukan. Silakan login terlebih dahulu.', 'UNAUTHORIZED', 401);
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as UserSession & { iat?: number };

    if (PermissionCache.isUserInactive(decoded.userId)) {
      res.clearCookie('kms_token');
      ApiResponse.error(
        res,
        'Akun pengguna Anda telah dinonaktifkan. Silakan hubungi Administrator.',
        'ACCOUNT_DEACTIVATED',
        403
      );
      return;
    }

    if (PermissionCache.isTokenStale(decoded.userId, decoded.iat)) {
      res.clearCookie('kms_token');
      ApiResponse.error(
        res,
        'Hak akses atau divisi Anda telah diperbarui. Silakan login kembali.',
        'SESSION_INVALIDATED',
        401
      );
      return;
    }

    req.user = decoded;
    next();
  } catch (err) {
    ApiResponse.error(res, 'Sesi login tidak valid atau telah kedaluwarsa. Silakan login kembali.', 'INVALID_TOKEN', 401);
    return;
  }
}

export default authGuard;
