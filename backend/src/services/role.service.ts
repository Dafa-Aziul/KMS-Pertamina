import { Prisma } from '@prisma/client';
import { prisma } from '@/config/database';
import { PermissionCache } from '@/utils/permission-cache';
import { AppError, assertFound } from '@/utils/app-error';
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
  'APPROVAL_ACTION_PIC',
  'APPROVAL_ACTION_ASST_MGR',
  'APPROVAL_ACTION_MGR',
  'APPROVAL_ACTION_VP'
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

  private static async syncRolePermissionsInTx(
    tx: Prisma.TransactionClient,
    roleId: string,
    permissionIds?: string[],
    permissionCodes?: string[],
    clearExisting = false,
    caller?: UserSession
  ): Promise<void> {
    const resolvedPerms = await RbacHelper.resolvePermissions(tx, permissionIds, permissionCodes);
    if (caller && caller.roleCode !== SYSTEM_ROLES.SUPER_ADMIN) {
      const hasDisallowedPerm = resolvedPerms.some(
        (p) => !PermissionCache.hasPermission(caller.roleId, p.permission_code)
      );
      if (hasDisallowedPerm) {
        throw AppError.forbidden(
          'FORBIDDEN_PERMISSION_ESCALATION',
          'Anda tidak dapat memberikan izin yang tidak dimiliki oleh peran Anda sendiri.'
        );
      }
    }
    if (clearExisting) {
      await tx.role_permissions.deleteMany({ where: { role_id: roleId } });
    }
    if (resolvedPerms.length > 0) {
      await tx.role_permissions.createMany({
        data: resolvedPerms.map((p) => ({ role_id: roleId, permission_id: p.id })),
        skipDuplicates: true
      });
    }
  }

  static async getRoleById(roleId: string) {
    const role = await prisma.roles.findUnique({
      where: { id: roleId },
      include: {
        role_permissions: { include: { permission: true } },
        _count: { select: { users: true } }
      }
    });

    assertFound(role, 'ROLE_NOT_FOUND', 'Peran tidak ditemukan.');

    return RbacMapper.toRoleDto(role);
  }

  static async createRole(input: CreateRoleInput, caller?: UserSession) {
    const hasInitialPermissions =
      (input.permission_ids && input.permission_ids.length > 0) ||
      (input.permission_codes && input.permission_codes.length > 0);

    if (
      hasInitialPermissions &&
      caller &&
      caller.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
      !PermissionCache.hasPermission(caller.roleId, PERMISSIONS.ROLE_UPDATE_PERMISSIONS)
    ) {
      throw AppError.forbidden(
        'FORBIDDEN',
        'Anda memerlukan izin ROLE_UPDATE_PERMISSIONS untuk menetapkan matriks hak akses peran.'
      );
    }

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

      await this.syncRolePermissionsInTx(
        tx,
        newRole.id,
        input.permission_ids,
        input.permission_codes,
        false,
        caller
      );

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

    if (
      hasPermissionUpdates &&
      currentUser &&
      currentUser.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
      !PermissionCache.hasPermission(currentUser.roleId, PERMISSIONS.ROLE_UPDATE_PERMISSIONS)
    ) {
      throw AppError.forbidden(
        'FORBIDDEN',
        'Anda memerlukan izin ROLE_UPDATE_PERMISSIONS untuk mengubah matriks hak akses peran.'
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.roles.findUnique({ where: { id: roleId } });
      assertFound(existing, 'ROLE_NOT_FOUND', 'Peran tidak ditemukan.');

      if (
        existing.is_system &&
        currentUser &&
        currentUser.roleCode !== SYSTEM_ROLES.SUPER_ADMIN
      ) {
        throw AppError.forbidden(
          'CANNOT_MODIFY_SYSTEM_ROLE',
          'Hanya Super Admin yang dapat mengubah peran inti sistem.'
        );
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
        await this.syncRolePermissionsInTx(
          tx,
          roleId,
          input.permission_ids,
          input.permission_codes,
          true,
          currentUser
        );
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

  static async updateRolePermissions(
    roleId: string,
    input: UpdateRolePermissionsInput,
    caller?: UserSession
  ) {
    const updatedRole = await prisma.$transaction(async (tx) => {
      const role = await tx.roles.findUnique({ where: { id: roleId } });
      assertFound(role, 'ROLE_NOT_FOUND', 'Peran tidak ditemukan.');

      if (role.is_system && caller && caller.roleCode !== SYSTEM_ROLES.SUPER_ADMIN) {
        throw AppError.forbidden(
          'CANNOT_MODIFY_SYSTEM_ROLE',
          'Hanya Super Admin yang dapat mengubah hak akses peran inti sistem.'
        );
      }

      await this.syncRolePermissionsInTx(
        tx,
        roleId,
        input.permission_ids,
        input.permission_codes,
        true,
        caller
      );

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

    assertFound(role, 'ROLE_NOT_FOUND', 'Peran tidak ditemukan.');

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
