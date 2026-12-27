import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '@/config/database';
import { SYSTEM_ROLES, USER_STATUS, normalizeUserStatus } from '@/constants/status';
import { UserSession } from '@/middlewares/auth.middleware';
import { AppError, assertFound } from '@/utils/app-error';
import { PermissionCache } from '@/utils/permission-cache';
import { PaginationParams, buildPaginationMeta } from '@/utils/pagination';
import { RbacMapper } from '@/mappers';
import { NotificationHelper } from '@/helpers/notification.helper';
import {
  CreateUserInput,
  UpdateUserInput,
  AssignUserApplicationsInput
} from '@/validations/rbac.validation';

export class UserService {
  /**
   * Ensures all target application IDs exist before writing user_applications records.
   */
  private static async validateApplicationIdsExist(
    tx: Prisma.TransactionClient,
    applicationIds: string[]
  ): Promise<void> {
    const uniqueIds = Array.from(new Set(applicationIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    const existingApps = await tx.applications.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true }
    });

    if (existingApps.length !== uniqueIds.length) {
      throw AppError.notFound(
        'APPLICATION_NOT_FOUND',
        'Satu atau lebih aplikasi yang dipilih tidak ditemukan.'
      );
    }
  }

  /**
   * Validates application IDs and PIC invariants, then replaces `user_applications` inside a transaction.
   */
  private static async replaceUserApplicationsInTx(
    tx: Prisma.TransactionClient,
    userId: string,
    applicationIds: string[]
  ): Promise<void> {
    await this.validateApplicationIdsExist(tx, applicationIds);

    const picApps = await tx.applications.findMany({
      where: { pic_id: userId },
      select: { id: true, application_name: true }
    });
    const requestedSet = new Set(applicationIds);
    const missingPicApps = picApps.filter((a) => !requestedSet.has(a.id));
    if (missingPicApps.length > 0) {
      throw AppError.badRequest(
        'CANNOT_REMOVE_PIC',
        `Pengguna masih menjadi PIC Utama pada aplikasi ${missingPicApps.map((a) => a.application_name).join(', ')}. Ubah PIC aplikasi terlebih dahulu sebelum mencabut aksesnya.`
      );
    }

    await tx.user_applications.deleteMany({ where: { user_id: userId } });

    if (applicationIds.length > 0) {
      await tx.user_applications.createMany({
        data: applicationIds.map((appId) => ({ user_id: userId, application_id: appId })),
        skipDuplicates: true
      });
    }
  }

  private static buildUserSearchOr(search?: string): Prisma.usersWhereInput['OR'] {
    return search
      ? [
          { name: { contains: search } },
          { email: { contains: search } },
          { job_title: { contains: search } }
        ]
      : undefined;
  }

  static async listUserOptions(filters?: { search?: string; functionId?: string; roleCode?: string }) {
    const where: Prisma.usersWhereInput = {
      status: 'ACTIVE',
      ...(filters?.functionId && { function_id: filters.functionId }),
      ...(filters?.roleCode && { role: { role_code: filters.roleCode } }),
      ...(filters?.search && { OR: this.buildUserSearchOr(filters.search) })
    };

    const users = await prisma.users.findMany({
      where,
      take: 50,
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        job_title: true,
        function_id: true,
        function: { select: { name: true } },
        role: { select: { id: true, role_code: true, role_name: true } }
      }
    });

    return users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      job_title: u.job_title,
      function_id: u.function_id,
      division: u.function.name,
      role_id: u.role.id,
      role_code: u.role.role_code,
      role_name: u.role.role_name
    }));
  }

  static async listUsers(
    pagination: PaginationParams,
    filters?: { roleId?: string; functionId?: string; status?: string }
  ) {
    const normalizedStatus = normalizeUserStatus(filters?.status);
    const where: Prisma.usersWhereInput = {
      ...(filters?.roleId && { role_id: filters.roleId }),
      ...(filters?.functionId && { function_id: filters.functionId }),
      ...(normalizedStatus && { status: normalizedStatus }),
      ...(pagination.search && { OR: this.buildUserSearchOr(pagination.search) })
    };

    const [rows, total, activeCount, inactiveCount] = await Promise.all([
      prisma.users.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { [pagination.sortBy]: pagination.sortOrder },
        include: {
          role: { select: { id: true, role_code: true, role_name: true } },
          function: { select: { id: true, name: true } },
          _count: { select: { assigned_applications: true } }
        }
      }),
      prisma.users.count({ where }),
      prisma.users.count({ where: { status: USER_STATUS.ACTIVE } }),
      prisma.users.count({ where: { status: USER_STATUS.INACTIVE } })
    ]);

    return {
      items: rows.map((u) => RbacMapper.toUserDto(u)),
      meta: {
        ...buildPaginationMeta(total, pagination.page, pagination.limit),
        summary: {
          total_users: activeCount + inactiveCount,
          active_users: activeCount,
          inactive_users: inactiveCount
        }
      }
    };
  }

  static async getUserById(userId: string) {
    const user = await prisma.users.findUnique({
      where: { id: userId },
      include: {
        role: { select: { id: true, role_code: true, role_name: true } },
        function: { select: { id: true, name: true } },
        _count: { select: { assigned_applications: true } },
        assigned_applications: {
          include: {
            application: {
              select: {
                id: true,
                application_name: true,
                application_type: true,
                development_status: true,
                project: { select: { id: true, project_name: true } }
              }
            }
          }
        }
      }
    });

    assertFound(user, 'USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');

    return {
      ...RbacMapper.toUserDto(user),
      assigned_applications: user.assigned_applications.map((aa) => ({
        application_id: aa.application.id,
        application_name: aa.application.application_name,
        application_type: aa.application.application_type,
        development_status: aa.application.development_status,
        project_id: aa.application.project.id,
        project_name: aa.application.project.project_name,
        assigned_at: aa.assigned_at
      }))
    };
  }

  static async createUser(input: CreateUserInput, caller: UserSession) {
    const hashedPassword = await bcrypt.hash(input.password, 10);

    const created = await prisma.$transaction(async (tx) => {
      const [fnExists, roleExists, emailExists] = await Promise.all([
        tx.functions.findUnique({ where: { id: input.function_id }, select: { id: true } }),
        tx.roles.findUnique({ where: { id: input.role_id }, select: { id: true, role_code: true } }),
        tx.users.findUnique({ where: { email: input.email }, select: { id: true } })
      ]);

      assertFound(fnExists, 'FUNCTION_NOT_FOUND', 'Divisi tidak ditemukan.');
      assertFound(roleExists, 'ROLE_NOT_FOUND', 'Peran tidak ditemukan.');
      if (
        caller.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
        roleExists.role_code === SYSTEM_ROLES.SUPER_ADMIN
      ) {
        throw AppError.forbidden(
          'FORBIDDEN_ROLE_ASSIGNMENT',
          'Hanya Super Admin yang dapat menetapkan peran Super Admin.'
        );
      }
      if (emailExists) throw AppError.conflict('EMAIL_ALREADY_EXISTS', `Email '${input.email}' sudah terdaftar di sistem.`);

      const newUser = await tx.users.create({
        data: {
          function_id: input.function_id,
          role_id: input.role_id,
          name: input.name,
          email: input.email,
          password: hashedPassword,
          job_title: input.job_title ?? null,
          status: USER_STATUS.ACTIVE
        }
      });

      if (input.application_ids && input.application_ids.length > 0) {
        await this.validateApplicationIdsExist(tx, input.application_ids);
        await tx.user_applications.createMany({
          data: input.application_ids.map((appId) => ({
            user_id: newUser.id,
            application_id: appId
          })),
          skipDuplicates: true
        });
      }

      return await tx.users.findUnique({
        where: { id: newUser.id },
        include: {
          role: { select: { id: true, role_code: true, role_name: true } },
          function: { select: { id: true, name: true } },
          assigned_applications: { include: { application: { select: { id: true, project_id: true, application_name: true } } } },
          _count: { select: { assigned_applications: true } }
        }
      });
    });

    if (created) {
      PermissionCache.setUserStatus(created.id, created.status);
      await NotificationHelper.syncPendingApprovalNotifications(created.id);

      for (const aa of created.assigned_applications) {
        await NotificationHelper.notifyResourceAssignment({
          targetUserIds: [created.id],
          resourceType: 'APPLICATION',
          resourceId: aa.application.id,
          resourceName: aa.application.application_name,
          projectId: aa.application.project_id,
          applicationId: aa.application.id,
          roleContext: created.role.role_name
        });
      }
    }

    return RbacMapper.toUserDto(created);
  }

  static async updateUser(userId: string, input: UpdateUserInput, caller: UserSession) {
    const resolvedStatus =
      input.is_active !== undefined
        ? input.is_active
          ? USER_STATUS.ACTIVE
          : USER_STATUS.INACTIVE
        : input.status;

    if (userId === caller.userId && resolvedStatus === USER_STATUS.INACTIVE) {
      throw AppError.badRequest(
        'CANNOT_DEACTIVATE_SELF',
        'Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang aktif digunakan.'
      );
    }

    const hashedPassword = input.password ? await bcrypt.hash(input.password, 10) : undefined;

    let shouldInvalidateSession = false;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.users.findUnique({
        where: { id: userId },
        include: { role: { select: { id: true, role_code: true } } }
      });
      assertFound(existing, 'USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');

      if (
        caller.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
        existing.role.role_code === SYSTEM_ROLES.SUPER_ADMIN
      ) {
        throw AppError.forbidden(
          'FORBIDDEN_SUPER_ADMIN_MUTATION',
          'Hanya Super Admin yang dapat mengubah akun Super Admin.'
        );
      }

      if (
        (input.role_id !== undefined && input.role_id !== existing.role_id) ||
        (input.function_id !== undefined && input.function_id !== existing.function_id) ||
        hashedPassword !== undefined
      ) {
        shouldInvalidateSession = true;
      }

      if (input.function_id) {
        assertFound(
          await tx.functions.findUnique({ where: { id: input.function_id }, select: { id: true } }),
          'FUNCTION_NOT_FOUND',
          'Divisi tidak ditemukan.'
        );
      }

      if (input.role_id) {
        const targetRole = await tx.roles.findUnique({
          where: { id: input.role_id },
          select: { id: true, role_code: true }
        });
        assertFound(targetRole, 'ROLE_NOT_FOUND', 'Peran tidak ditemukan.');
        if (
          caller.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
          targetRole.role_code === SYSTEM_ROLES.SUPER_ADMIN
        ) {
          throw AppError.forbidden(
            'FORBIDDEN_ROLE_ASSIGNMENT',
            'Hanya Super Admin yang dapat menetapkan peran Super Admin.'
          );
        }
      }

      await tx.users.update({
        where: { id: userId },
        data: {
          ...(input.function_id !== undefined ? { function_id: input.function_id } : {}),
          ...(input.role_id !== undefined ? { role_id: input.role_id } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.email !== undefined ? { email: input.email } : {}),
          ...(hashedPassword !== undefined ? { password: hashedPassword } : {}),
          ...(input.job_title !== undefined ? { job_title: input.job_title } : {}),
          ...(resolvedStatus !== undefined ? { status: resolvedStatus } : {})
        }
      });

      if (input.application_ids !== undefined) {
        await this.replaceUserApplicationsInTx(tx, userId, input.application_ids);
      }

      return await tx.users.findUnique({
        where: { id: userId },
        include: {
          role: { select: { id: true, role_code: true, role_name: true } },
          function: { select: { id: true, name: true } },
          _count: { select: { assigned_applications: true } }
        }
      });
    });

    if (updated) {
      PermissionCache.setUserStatus(updated.id, updated.status);
      if (shouldInvalidateSession) {
        PermissionCache.invalidateUserSession(updated.id);
      }
      if (updated.status === 'ACTIVE') {
        await NotificationHelper.syncPendingApprovalNotifications(updated.id);
      }
    }

    return RbacMapper.toUserDto(updated);
  }

  static async syncUserApplications(userId: string, input: AssignUserApplicationsInput) {
    const prevAssigned = await prisma.user_applications.findMany({
      where: { user_id: userId },
      select: { application_id: true }
    });
    const prevIds = new Set(prevAssigned.map((a) => a.application_id));

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.users.findUnique({ where: { id: userId }, select: { id: true, name: true } });
      assertFound(user, 'USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');

      await this.replaceUserApplicationsInTx(tx, userId, input.application_ids);

      const assigned = await tx.user_applications.findMany({
        where: { user_id: userId },
        include: { application: { select: { id: true, project_id: true, application_name: true } } }
      });

      return {
        user_id: userId,
        total_applications: assigned.length,
        applications: assigned.map((a) => ({
          id: a.application.id,
          project_id: a.application.project_id,
          application_name: a.application.application_name,
          assigned_at: a.assigned_at
        }))
      };
    });

    for (const a of result.applications) {
      if (!prevIds.has(a.id)) {
        await NotificationHelper.notifyResourceAssignment({
          targetUserIds: [userId],
          resourceType: 'APPLICATION',
          resourceId: a.id,
          resourceName: a.application_name,
          projectId: a.project_id,
          applicationId: a.id,
          roleContext: 'Anggota Tim Aplikasi'
        });
      }
    }

    return result;
  }

  static async deleteUser(userId: string, caller: UserSession) {
    if (userId === caller.userId) {
      throw AppError.badRequest(
        'CANNOT_DELETE_SELF',
        'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif digunakan.'
      );
    }

    const user = await prisma.users.findUnique({
      where: { id: userId },
      include: {
        role: { select: { role_code: true } },
        _count: { select: { created_versions: true, approval_actions: true } }
      }
    });

    assertFound(user, 'USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');

    if (
      caller.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
      user.role.role_code === SYSTEM_ROLES.SUPER_ADMIN
    ) {
      throw AppError.forbidden(
        'FORBIDDEN_SUPER_ADMIN_MUTATION',
        'Hanya Super Admin yang dapat menghapus akun Super Admin.'
      );
    }

    if (user._count.created_versions > 0 || user._count.approval_actions > 0) {
      const deactivated = await prisma.users.update({
        where: { id: userId },
        data: { status: USER_STATUS.INACTIVE }
      });
      PermissionCache.setUserStatus(deactivated.id, deactivated.status);
      return {
        mode: 'DEACTIVATED',
        user_id: deactivated.id,
        status: deactivated.status,
        is_active: false,
        note: 'Akun memiliki riwayat jejak audit kriptografi sehingga statusnya diubah menjadi INACTIVE.'
      };
    }

    await prisma.users.delete({ where: { id: userId } });
    PermissionCache.setUserStatus(userId, USER_STATUS.INACTIVE);
    PermissionCache.invalidateUserSession(userId);
    return {
      mode: 'DELETED',
      user_id: userId
    };
  }
}

export default UserService;
