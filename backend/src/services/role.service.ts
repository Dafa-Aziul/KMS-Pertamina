import { prisma } from '@/config/database';
import { PermissionCache } from '@/utils/permission-cache';
import { AppError } from '@/utils/app-error';
import { RbacMapper } from '@/mappers';
import { RbacHelper } from '@/helpers/rbac.helper';
import { SYSTEM_ROLES } from '@/constants/status';
import { PERMISSIONS } from '@/constants/permissions';
import { UserSession } from '@/middlewares/auth.middleware';
import {
  CreateRoleInput,
  UpdateRoleInput,
  UpdateRolePermissionsInput
} from '@/validations/rbac.validation';

const DEPRECATED_APPROVAL_ACTION_CODES: string[] = [
  PERMISSIONS.APPROVAL_ACTION_PIC,
  PERMISSIONS.APPROVAL_ACTION_ASST_MGR,
  PERMISSIONS.APPROVAL_ACTION_MGR,
  PERMISSIONS.APPROVAL_ACTION_VP
];

export class RoleService {
  static async getPermissionsCatalog() {
    const permissions = await prisma.permissions.findMany({
      where: {
        permission_code: { notIn: DEPRECATED_APPROVAL_ACTION_CODES }
      },
      orderBy: [{ module: 'asc' }, { permission_code: 'asc' }]
    });

    const modules = Array.from(new Set(permissions.map((p) => p.module)));
    const grouped = modules.map((mod) => ({
      module: mod,
      permissions: permissions.filter((p) => p.module === mod)
    }));

    return {
      total_permissions: permissions.length,
      grouped_by_module: grouped,
      items: permissions
    };
  }

  static async listRoles() {
    const roles = await prisma.roles.findMany({
      orderBy: [{ is_system: 'desc' }, { created_at: 'asc' }],
      include: {
        role_permissions: { include: { permission: true } },
        _count: { select: { users: true } }
      }
    });

    return roles.map((r) => RbacMapper.toRoleDto(r));
  }

  static async getRoleById(roleId: string) {
    const role = await prisma.roles.findUnique({
      where: { id: roleId },
      include: {
        role_permissions: { include: { permission: true } },
        _count: { select: { users: true } }
      }
    });

    if (!role) {
      throw AppError.notFound('ROLE_NOT_FOUND', 'Peran tidak ditemukan.');
    }

    return RbacMapper.toRoleDto(role);
  }

  static async createRole(input: CreateRoleInput) {
    const created = await prisma.$transaction(async (tx) => {
      const duplicate = await tx.roles.findUnique({
        where: { role_code: input.role_code }
      });

      if (duplicate) {
        throw AppError.conflict('ROLE_CODE_EXISTS', `Kode peran '${input.role_code}' sudah terdaftar.`);
      }

      const newRole = await tx.roles.create({
        data: {
          role_name: input.role_name,
          role_code: input.role_code,
          description: input.description ?? null,
          is_system: false
        }
      });

      const resolvedPermIds = await RbacHelper.resolvePermissionIds(
        tx,
        input.permission_ids,
        input.permission_codes
      );

      if (resolvedPermIds.length > 0) {
        await tx.role_permissions.createMany({
          data: resolvedPermIds.map((permId) => ({
            role_id: newRole.id,
            permission_id: permId
          })),
          skipDuplicates: true
        });
      }

      return await tx.roles.findUnique({
        where: { id: newRole.id },
        include: {
          role_permissions: { include: { permission: true } },
          _count: { select: { users: true } }
        }
      });
    });

    await PermissionCache.refresh();

    return RbacMapper.toRoleDto(created);
  }

  static async updateRole(roleId: string, input: UpdateRoleInput, currentUser?: UserSession) {
    const hasPermissionUpdates =
      input.permission_ids !== undefined || input.permission_codes !== undefined;

    if (hasPermissionUpdates && currentUser) {
      if (
        currentUser.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
        !PermissionCache.hasPermission(currentUser.roleId, PERMISSIONS.ROLE_UPDATE_PERMISSIONS)
      ) {
        throw AppError.forbidden(
          'FORBIDDEN',
          'Anda memerlukan izin ROLE_UPDATE_PERMISSIONS untuk mengubah matriks hak akses peran.'
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.roles.findUnique({ where: { id: roleId } });
      if (!existing) {
        throw AppError.notFound('ROLE_NOT_FOUND', 'Peran tidak ditemukan.');
      }

      if (input.role_name !== undefined || input.description !== undefined) {
        await tx.roles.update({
          where: { id: roleId },
          data: {
            ...(input.role_name !== undefined ? { role_name: input.role_name } : {}),
            ...(input.description !== undefined ? { description: input.description } : {})
          }
        });
      }

      if (hasPermissionUpdates) {
        const resolvedPermIds = await RbacHelper.resolvePermissionIds(
          tx,
          input.permission_ids,
          input.permission_codes
        );

        await tx.role_permissions.deleteMany({
          where: { role_id: roleId }
        });

        if (resolvedPermIds.length > 0) {
          await tx.role_permissions.createMany({
            data: resolvedPermIds.map((permId) => ({
              role_id: roleId,
              permission_id: permId
            })),
            skipDuplicates: true
          });
        }
      }

      return await tx.roles.findUnique({
        where: { id: roleId },
        include: {
          role_permissions: { include: { permission: true } },
          _count: { select: { users: true } }
        }
      });
    });

    if (hasPermissionUpdates) {
      await PermissionCache.refresh();
    }

    return RbacMapper.toRoleDto(updated);
  }

  static async updateRolePermissions(roleId: string, input: UpdateRolePermissionsInput) {
    const updatedRole = await prisma.$transaction(async (tx) => {
      const role = await tx.roles.findUnique({ where: { id: roleId } });
      if (!role) {
        throw AppError.notFound('ROLE_NOT_FOUND', 'Peran tidak ditemukan.');
      }

      const resolvedPermIds = await RbacHelper.resolvePermissionIds(
        tx,
        input.permission_ids,
        input.permission_codes
      );

      await tx.role_permissions.deleteMany({
        where: { role_id: roleId }
      });

      if (resolvedPermIds.length > 0) {
        await tx.role_permissions.createMany({
          data: resolvedPermIds.map((permId) => ({
            role_id: roleId,
            permission_id: permId
          })),
          skipDuplicates: true
        });
      }

      return await tx.roles.findUnique({
        where: { id: roleId },
        include: {
          role_permissions: { include: { permission: true } },
          _count: { select: { users: true } }
        }
      });
    });

    await PermissionCache.refresh();

    return RbacMapper.toRoleDto(updatedRole);
  }

  static async deleteRole(roleId: string) {
    const role = await prisma.roles.findUnique({
      where: { id: roleId },
      include: { _count: { select: { users: true } } }
    });

    if (!role) {
      throw AppError.notFound('ROLE_NOT_FOUND', 'Peran tidak ditemukan.');
    }

    if (role.is_system) {
      throw AppError.badRequest(
        'CANNOT_DELETE_SYSTEM_ROLE',
        `Peran '${role.role_name}' adalah peran inti sistem dan tidak dapat dihapus.`
      );
    }

    if (role._count.users > 0) {
      throw AppError.badRequest(
        'ROLE_IN_USE',
        `Peran '${role.role_name}' tidak dapat dihapus karena masih digunakan oleh ${role._count.users} akun pengguna.`
      );
    }

    await prisma.roles.delete({ where: { id: roleId } });
    await PermissionCache.refresh();

    return null;
  }
}

export default RoleService;
