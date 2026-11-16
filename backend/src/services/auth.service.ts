import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '@/config/database';
import { env } from '@/config/env';
import { UserSession } from '@/middlewares/auth.middleware';
import { AppError } from '@/utils/app-error';
import { RbacMapper, AuthResponseDto } from '@/mappers';
import { LoginInput, ChangePasswordInput } from '@/validations/auth.validation';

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

  static async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, password: true, status: true }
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
  }
}

export default AuthService;
