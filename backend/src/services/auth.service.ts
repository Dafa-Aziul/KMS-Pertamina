import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '@/config/database';
import { env } from '@/config/env';
import { UserSession } from '@/middlewares/auth.middleware';
import { AppError } from '@/utils/app-error';
import { PermissionCache } from '@/utils/permission-cache';
import { RbacMapper, AuthResponseDto } from '@/mappers';
import { LoginInput, ChangePasswordInput, UpdateTourProgressInput } from '@/validations/auth.validation';

export class AuthService {
  static async login(input: LoginInput): Promise<AuthResponseDto> {
    const user = await prisma.users.findUnique({
      where: { email: input.email },
      include: {
        role: { select: { id: true, role_code: true, role_name: true } },
        function: { select: { id: true, name: true } }
      }
    });

    if (!user) {
      throw AppError.unauthorized('INVALID_CREDENTIALS', 'Alamat email atau kata sandi tidak valid.');
    }

    if (user.status !== 'ACTIVE') {
      throw AppError.forbidden(
        'ACCOUNT_DEACTIVATED',
        'Akun pengguna Anda telah dinonaktifkan. Silakan hubungi Administrator.'
      );
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.password);
    if (!isPasswordValid) {
      throw AppError.unauthorized('INVALID_CREDENTIALS', 'Alamat email atau kata sandi tidak valid.');
    }

    const sessionPayload: UserSession = {
      userId: user.id,
      email: user.email,
      name: user.name,
      roleId: user.role_id,
      roleCode: user.role.role_code,
      functionId: user.function_id
    };

    const token = jwt.sign(sessionPayload, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN as any
    });

    return RbacMapper.toAuthResponseDto(user, token);
  }

  static async getProfile(userId: string): Promise<AuthResponseDto> {
    const user = await prisma.users.findUnique({
      where: { id: userId },
      include: {
        role: { select: { id: true, role_code: true, role_name: true } },
        function: { select: { id: true, name: true } }
      }
    });

    if (!user) {
      throw AppError.notFound('USER_NOT_FOUND', 'Profil pengguna tidak ditemukan.');
    }

    if (user.status !== 'ACTIVE') {
      throw AppError.forbidden('ACCOUNT_DEACTIVATED', 'Akun pengguna berstatus tidak aktif.');
    }

    return RbacMapper.toAuthResponseDto(user);
  }

  static async changePassword(userId: string, input: ChangePasswordInput): Promise<string> {
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role_id: true,
        function_id: true,
        password: true,
        status: true,
        role: { select: { id: true, role_code: true } }
      }
    });

    if (!user) {
      throw AppError.notFound('USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    if (user.status !== 'ACTIVE') {
      throw AppError.forbidden('ACCOUNT_DEACTIVATED', 'Akun pengguna berstatus tidak aktif.');
    }

    const isCurrentPasswordValid = await bcrypt.compare(input.currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      throw AppError.badRequest('INVALID_CURRENT_PASSWORD', 'Password saat ini tidak sesuai.');
    }

    if (input.newPassword === input.currentPassword) {
      throw AppError.badRequest(
        'SAME_PASSWORD',
        'Password baru tidak boleh sama dengan password saat ini.'
      );
    }

    const hashedPassword = await bcrypt.hash(input.newPassword, 10);

    await prisma.users.update({
      where: { id: userId },
      data: { password: hashedPassword }
    });

    PermissionCache.invalidateUserSession(userId);

    const sessionPayload: UserSession = {
      userId: user.id,
      email: user.email,
      name: user.name,
      roleId: user.role_id,
      roleCode: user.role.role_code,
      functionId: user.function_id
    };

    // Issued at >= invalidBeforeSec so the current browser stays signed in while older sessions are revoked.
    return jwt.sign(sessionPayload, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN as any
    });
  }

  static async updateTourProgress(
    userId: string,
    input: UpdateTourProgressInput
  ): Promise<string[]> {
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, status: true, completed_tours: true }
    });

    if (!user) {
      throw AppError.notFound('USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    if (user.status !== 'ACTIVE') {
      throw AppError.forbidden('ACCOUNT_DEACTIVATED', 'Akun pengguna berstatus tidak aktif.');
    }

    const current = Array.isArray(user.completed_tours)
      ? user.completed_tours.filter((v): v is string => typeof v === 'string')
      : [];

    const nextTours =
      input.action === 'reset'
        ? []
        : Array.from(new Set([...current, input.tour_key]));

    await prisma.users.update({
      where: { id: userId },
      data: { completed_tours: nextTours }
    });

    return nextTours;
  }
}

export default AuthService;
