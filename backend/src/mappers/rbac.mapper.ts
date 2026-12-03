import { SYSTEM_ROLES } from '@/constants/status';
import { PermissionCache } from '@/utils/permission-cache';

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  role: string;
  role_name: string;
  division: string;
  function_id: string;
  job_title: string | null;
  status: string;
  is_active: boolean;
  completed_tours: string[];
}

export interface AuthResponseDto {
  user: AuthUserDto;
  permissions: string[];
  token?: string;
}

export interface UserItemDto {
  id: string;
  name: string;
  email: string;
  job_title: string | null;
  status: string;
  is_active: boolean;
  role_id: string;
  role_code: string;
  role_name: string;
  function_id: string;
  division: string;
  assigned_applications_count: number;
  created_at: Date;
  updated_at: Date;
}

export class RbacMapper {
  static toAuthResponseDto(user: any, token?: string): AuthResponseDto {
    const isSuperAdmin = user.role.role_code === SYSTEM_ROLES.SUPER_ADMIN;
    const permissions = isSuperAdmin
      ? ['*']
      : PermissionCache.getRolePermissions(user.role_id);

    return {
      ...(token ? { token } : {}),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role.role_code,
        role_name: user.role.role_name,
        division: user.function.name,
        function_id: user.function_id,
        job_title: user.job_title ?? null,
        status: user.status,
        is_active: user.status === 'ACTIVE',
        completed_tours: Array.isArray(user.completed_tours)
          ? user.completed_tours.filter((v: unknown): v is string => typeof v === 'string')
          : []
      },
      permissions
    };
  }

  static toUserDto(user: any): UserItemDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      job_title: user.job_title ?? null,
      status: user.status,
      is_active: user.status === 'ACTIVE',
      role_id: user.role_id,
      role_code: user.role?.role_code ?? '',
      role_name: user.role?.role_name ?? '',
      function_id: user.function_id,
      division: user.function?.name ?? '',
      assigned_applications_count: user._count?.assigned_applications ?? 0,
      created_at: user.created_at,
      updated_at: user.updated_at
    };
  }

  static toRoleDto(role: any) {
    const permissions = (role.role_permissions || []).map((rp: any) => ({
      id: rp.permission.id,
      permission_code: rp.permission.permission_code,
      permission_name: rp.permission.permission_name,
      module: rp.permission.module,
      type: rp.permission.type
    }));

    return {
      id: role.id,
      role_name: role.role_name,
      role_code: role.role_code,
      description: role.description ?? null,
      is_system: role.is_system,
      users_count: role._count?.users ?? 0,
      permissions_count: permissions.length,
      permission_codes: permissions.map((p: any) => p.permission_code),
      permissions,
      created_at: role.created_at,
      updated_at: role.updated_at
    };
  }
}

export default RbacMapper;
