import bcrypt from 'bcryptjs';
import { prisma } from '@/config/database';
import { USER_STATUS, normalizeUserStatus } from '@/constants/status';
import { AppError } from '@/utils/app-error';
import { PermissionCache } from '@/utils/permission-cache';
import { PaginationParams, buildPaginationMeta } from '@/utils/pagination';
import { RbacMapper } from '@/mappers';
import { NotificationHelper } from '@/helpers/notification.helper';
import {
  CreateUserInput,
  UpdateUserInput,
  AssignUserProjectsInput,
  AssignUserApplicationsInput
} from '@/validations/rbac.validation';

export class UserService {
  static async listUserOptions(filters?: { search?: string; functionId?: string; roleCode?: string }) {
    const where: any = { status: 'ACTIVE' };

    if (filters?.functionId) where.function_id = filters.functionId;
    if (filters?.roleCode) where.role = { role_code: filters.roleCode };
    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search } },
        { email: { contains: filters.search } },
        { job_title: { contains: filters.search } }
      ];
    }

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
    const where: any = {};

    if (filters?.roleId) where.role_id = filters.roleId;
    if (filters?.functionId) where.function_id = filters.functionId;

    const normalizedStatus = normalizeUserStatus(filters?.status);
    if (normalizedStatus) where.status = normalizedStatus;

    if (pagination.search) {
      where.OR = [
        { name: { contains: pagination.search } },
        { email: { contains: pagination.search } },
        { job_title: { contains: pagination.search } }
      ];
    }

    const [rows, total, activeCount, inactiveCount] = await Promise.all([
      prisma.users.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { [pagination.sortBy]: pagination.sortOrder },
        include: {
          role: { select: { id: true, role_code: true, role_name: true } },
          function: { select: { id: true, name: true } },
          _count: { select: { assigned_projects: true, assigned_applications: true } }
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
        _count: { select: { assigned_projects: true, assigned_applications: true } },
        assigned_projects: {
          include: {
            project: {
              select: { id: true, project_name: true, function: { select: { name: true } } }
            }
          }
        },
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

    if (!user) {
      throw AppError.notFound('USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');
    }

    return {
      ...RbacMapper.toUserDto(user),
      assigned_projects: user.assigned_projects.map((ap) => ({
        project_id: ap.project.id,
        project_name: ap.project.project_name,
        division: ap.project.function.name,
        assigned_at: ap.assigned_at
      })),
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

  static async createUser(input: CreateUserInput) {
    const hashedPassword = await bcrypt.hash(input.password, 10);

    const created = await prisma.$transaction(async (tx) => {
      const [fnExists, roleExists, emailExists] = await Promise.all([
        tx.functions.findUnique({ where: { id: input.function_id }, select: { id: true } }),
        tx.roles.findUnique({ where: { id: input.role_id }, select: { id: true } }),
        tx.users.findUnique({ where: { email: input.email }, select: { id: true } })
      ]);

      if (!fnExists) throw AppError.notFound('FUNCTION_NOT_FOUND', 'Divisi tidak ditemukan.');
      if (!roleExists) throw AppError.notFound('ROLE_NOT_FOUND', 'Peran tidak ditemukan.');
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

      if (input.project_ids && input.project_ids.length > 0) {
        await tx.user_projects.createMany({
          data: input.project_ids.map((projectId) => ({
            user_id: newUser.id,
            project_id: projectId
          })),
          skipDuplicates: true
        });
      }

      if (input.application_ids && input.application_ids.length > 0) {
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
          assigned_projects: { include: { project: { select: { id: true, project_name: true } } } },
          assigned_applications: { include: { application: { select: { id: true, project_id: true, application_name: true } } } },
          _count: { select: { assigned_projects: true, assigned_applications: true } }
        }
      });
    });

    if (created) {
      PermissionCache.setUserStatus(created.id, created.status);

      for (const ap of created.assigned_projects) {
        await NotificationHelper.notifyResourceAssignment({
          targetUserIds: [created.id],
          resourceType: 'PROJECT',
          resourceId: ap.project.id,
          resourceName: ap.project.project_name,
          projectId: ap.project.id,
          roleContext: created.role.role_name
        });
      }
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

  static async updateUser(userId: string, input: UpdateUserInput, callerUserId: string) {
    const resolvedStatus =
      input.is_active !== undefined
        ? input.is_active
          ? USER_STATUS.ACTIVE
          : USER_STATUS.INACTIVE
        : input.status;

    if (userId === callerUserId && resolvedStatus === USER_STATUS.INACTIVE) {
      throw AppError.badRequest(
        'CANNOT_DEACTIVATE_SELF',
        'Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang aktif digunakan.'
      );
    }

    const hashedPassword = input.password ? await bcrypt.hash(input.password, 10) : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.users.findUnique({ where: { id: userId } });
      if (!existing) throw AppError.notFound('USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');

      if (input.function_id) {
        const fn = await tx.functions.findUnique({ where: { id: input.function_id }, select: { id: true } });
        if (!fn) throw AppError.notFound('FUNCTION_NOT_FOUND', 'Divisi tidak ditemukan.');
      }

      if (input.role_id) {
        const role = await tx.roles.findUnique({ where: { id: input.role_id }, select: { id: true } });
        if (!role) throw AppError.notFound('ROLE_NOT_FOUND', 'Peran tidak ditemukan.');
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

      if (input.project_ids !== undefined) {
        await tx.user_projects.deleteMany({ where: { user_id: userId } });
        if (input.project_ids.length > 0) {
          await tx.user_projects.createMany({
            data: input.project_ids.map((projectId) => ({ user_id: userId, project_id: projectId })),
            skipDuplicates: true
          });
        }
      }

      if (input.application_ids !== undefined) {
        await tx.user_applications.deleteMany({ where: { user_id: userId } });
        if (input.application_ids.length > 0) {
          await tx.user_applications.createMany({
            data: input.application_ids.map((appId) => ({ user_id: userId, application_id: appId })),
            skipDuplicates: true
          });
        }
      }

      return await tx.users.findUnique({
        where: { id: userId },
        include: {
          role: { select: { id: true, role_code: true, role_name: true } },
          function: { select: { id: true, name: true } },
          _count: { select: { assigned_projects: true, assigned_applications: true } }
        }
      });
    });

    if (updated) {
      PermissionCache.setUserStatus(updated.id, updated.status);
    }

    return RbacMapper.toUserDto(updated);
  }

  static async syncUserProjects(userId: string, input: AssignUserProjectsInput) {
    const prevAssigned = await prisma.user_projects.findMany({
      where: { user_id: userId },
      select: { project_id: true }
    });
    const prevIds = new Set(prevAssigned.map((p) => p.project_id));

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.users.findUnique({ where: { id: userId }, select: { id: true, name: true } });
      if (!user) throw AppError.notFound('USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');

      await tx.user_projects.deleteMany({ where: { user_id: userId } });

      if (input.project_ids.length > 0) {
        await tx.user_projects.createMany({
          data: input.project_ids.map((projectId) => ({ user_id: userId, project_id: projectId })),
          skipDuplicates: true
        });
      }

      const assigned = await tx.user_projects.findMany({
        where: { user_id: userId },
        include: { project: { select: { id: true, project_name: true } } }
      });

      return {
        user_id: userId,
        total_projects: assigned.length,
        projects: assigned.map((a) => ({
          id: a.project.id,
          project_name: a.project.project_name,
          assigned_at: a.assigned_at
        }))
      };
    });

    for (const p of result.projects) {
      if (!prevIds.has(p.id)) {
        await NotificationHelper.notifyResourceAssignment({
          targetUserIds: [userId],
          resourceType: 'PROJECT',
          resourceId: p.id,
          resourceName: p.project_name,
          roleContext: 'Anggota Tim Proyek'
        });
      }
    }

    return result;
  }

  static async syncUserApplications(userId: string, input: AssignUserApplicationsInput) {
    const prevAssigned = await prisma.user_applications.findMany({
      where: { user_id: userId },
      select: { application_id: true }
    });
    const prevIds = new Set(prevAssigned.map((a) => a.application_id));

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.users.findUnique({ where: { id: userId }, select: { id: true, name: true } });
      if (!user) throw AppError.notFound('USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');

      await tx.user_applications.deleteMany({ where: { user_id: userId } });

      if (input.application_ids.length > 0) {
        await tx.user_applications.createMany({
          data: input.application_ids.map((appId) => ({ user_id: userId, application_id: appId })),
          skipDuplicates: true
        });
      }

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

  static async deleteUser(userId: string, callerUserId: string) {
    if (userId === callerUserId) {
      throw AppError.badRequest(
        'CANNOT_DELETE_SELF',
        'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif digunakan.'
      );
    }

    const user = await prisma.users.findUnique({
      where: { id: userId },
      include: {
        _count: { select: { created_versions: true, approval_actions: true } }
      }
    });

    if (!user) {
      throw AppError.notFound('USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');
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
    PermissionCache.setUserStatus(userId, USER_STATUS.ACTIVE);
    return {
      mode: 'DELETED',
      user_id: userId
    };
  }
}

export default UserService;
