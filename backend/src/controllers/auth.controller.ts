import { Request, Response, NextFunction } from 'express';
import { AuthService } from '@/services/auth.service';
import { loginSchema, changePasswordSchema, updateTourProgressSchema } from '@/validations/auth.validation';
import { ApiResponse } from '@/utils/api-response';
import {
  AUTH_COOKIE_NAME,
  getAuthClearCookieOptions,
  getAuthCookieOptions
} from '@/utils/auth-cookie';
import { PermissionCache } from '@/utils/permission-cache';

export class AuthController {
  static async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validatedInput = loginSchema.parse(req.body);
      const result = await AuthService.login(validatedInput);

      req.user = {
        userId: result.user.id,
        email: result.user.email,
        name: result.user.name,
        roleId: '',
        roleCode: result.user.role,
        functionId: ''
      };

      // Set HttpOnly session cookie
      res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions());

      ApiResponse.success(
        res,
        'Autentikasi berhasil. Sesi cookie telah dibuat.',
        {
          user: result.user,
          permissions: result.permissions
        },
        200
      );
    } catch (err) {
      next(err);
    }
  }

  static async logout(req: Request, res: Response): Promise<void> {
    if (req.user?.userId) {
      PermissionCache.invalidateUserSession(req.user.userId);
    }

    res.clearCookie(AUTH_COOKIE_NAME, getAuthClearCookieOptions());

    ApiResponse.success(res, 'Sesi pengguna berhasil diakhiri.', null, 200);
  }

  static async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const profile = await AuthService.getProfile(userId);

      ApiResponse.success(res, 'Profil sesi pengguna berhasil diambil.', profile, 200);
    } catch (err) {
      next(err);
    }
  }

  static async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const validatedInput = changePasswordSchema.parse(req.body);

      const newToken = await AuthService.changePassword(userId, validatedInput);
      res.cookie(AUTH_COOKIE_NAME, newToken, getAuthCookieOptions());

      ApiResponse.success(res, 'Password berhasil diperbarui.', null, 200);
    } catch (err) {
      next(err);
    }
  }

  static async updateTourProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const validatedInput = updateTourProgressSchema.parse(req.body);
      const completedTours = await AuthService.updateTourProgress(userId, validatedInput);

      ApiResponse.success(
        res,
        validatedInput.action === 'reset'
          ? 'Status panduan berhasil diatur ulang.'
          : 'Status panduan berhasil disimpan.',
        { completed_tours: completedTours },
        200
      );
    } catch (err) {
      next(err);
    }
  }
}

export default AuthController;
