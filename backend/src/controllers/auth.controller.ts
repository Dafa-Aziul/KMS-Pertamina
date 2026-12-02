import { Request, Response, NextFunction } from 'express';
import { AuthService } from '@/services/auth.service';
import { loginSchema, changePasswordSchema, updateTourProgressSchema } from '@/validations/auth.validation';
import { ApiResponse } from '@/utils/api-response';
import { env } from '@/config/env';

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
      res.cookie('kms_token', result.token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
        maxAge: 24 * 60 * 60 * 1000 // 1 day in milliseconds
      });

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
    res.clearCookie('kms_token', {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax'
    });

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

      await AuthService.changePassword(userId, validatedInput);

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
