import { Request, Response, NextFunction } from 'express';
import { RoleService } from '@/services/role.service';
import { ApiResponse } from '@/utils/api-response';
import {
  createRoleSchema,
  updateRoleSchema,
  updateRolePermissionsSchema
} from '@/validations/rbac.validation';

export class RoleController {
  static async getPermissionsCatalog(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await RoleService.getPermissionsCatalog();
      return ApiResponse.success(res, 'Katalog master hak akses (permissions) berhasil diambil.', data);
    } catch (error) {
      next(error);
    }
  }

  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await RoleService.listRoles();
      return ApiResponse.success(res, 'Daftar peran (roles) dan hak akses berhasil diambil.', data);
    } catch (error) {
      next(error);
    }
  }

  static async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { roleId } = req.params;
      const data = await RoleService.getRoleById(roleId);
      return ApiResponse.success(res, 'Detail peran (role) berhasil diambil.', data);
    } catch (error) {
      next(error);
    }
  }

  static async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = createRoleSchema.parse(req.body);
      const data = await RoleService.createRole(validated, req.user);
      return ApiResponse.success(
        res,
        'Peran baru berhasil dibuat dan PermissionCache telah diperbarui.',
        data,
        201
      );
    } catch (error) {
      next(error);
    }
  }

  static async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { roleId } = req.params;
      const validated = updateRoleSchema.parse(req.body);
      const data = await RoleService.updateRole(roleId, validated, req.user);
      return ApiResponse.success(res, 'Data peran berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async updatePermissions(req: Request, res: Response, next: NextFunction) {
    try {
      const { roleId } = req.params;
      const validated = updateRolePermissionsSchema.parse(req.body);
      const data = await RoleService.updateRolePermissions(roleId, validated, req.user);
      return ApiResponse.success(
        res,
        'Hak akses peran berhasil diperbarui secara dinamis dan disinkronkan ke memori (PermissionCache).',
        data
      );
    } catch (error) {
      next(error);
    }
  }

  static async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { roleId } = req.params;
      await RoleService.deleteRole(roleId);
      return ApiResponse.success(res, 'Peran berhasil dihapus.', null);
    } catch (error) {
      next(error);
    }
  }
}

export default RoleController;
