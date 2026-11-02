import { Request, Response, NextFunction } from 'express';
import { UserService } from '@/services/user.service';
import { ApiResponse } from '@/utils/api-response';
import { parsePaginationParams } from '@/utils/pagination';
import {
  createUserSchema,
  updateUserSchema,
  assignUserProjectsSchema,
  assignUserApplicationsSchema
} from '@/validations/rbac.validation';

export class UserController {
  static async listOptions(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = {
        search: (req.query.search || req.query.q) as string | undefined,
        functionId: req.query.function_id as string | undefined,
        roleCode: req.query.role_code as string | undefined
      };

      const data = await UserService.listUserOptions(filters);
      return ApiResponse.success(res, 'Opsi daftar pengguna berhasil diambil.', data);
    } catch (error) {
      next(error);
    }
  }

  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = parsePaginationParams(req.query);
      const filters = {
        roleId: req.query.role_id as string | undefined,
        functionId: req.query.function_id as string | undefined,
        status: (req.query.status ?? req.query.is_active) as string | undefined
      };

      const result = await UserService.listUsers(pagination, filters);

      return ApiResponse.success(
        res,
        'Daftar akun pengguna berhasil diambil.',
        result.items,
        200,
        result.meta
      );
    } catch (error) {
      next(error);
    }
  }

  static async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId } = req.params;
      const data = await UserService.getUserById(userId);
      return ApiResponse.success(res, 'Detail akun pengguna berhasil diambil.', data);
    } catch (error) {
      next(error);
    }
  }

  static async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = createUserSchema.parse(req.body);
      const data = await UserService.createUser(validated);
      return ApiResponse.success(res, 'Akun pengguna baru berhasil dibuat.', data, 201);
    } catch (error) {
      next(error);
    }
  }

  static async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId } = req.params;
      const validated = updateUserSchema.parse(req.body);
      const data = await UserService.updateUser(userId, validated, req.user!.userId);
      return ApiResponse.success(res, 'Data akun pengguna berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async syncProjects(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId } = req.params;
      const validated = assignUserProjectsSchema.parse(req.body);
      const data = await UserService.syncUserProjects(userId, validated);
      return ApiResponse.success(res, 'Penugasan proyek pengguna berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async syncApplications(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId } = req.params;
      const validated = assignUserApplicationsSchema.parse(req.body);
      const data = await UserService.syncUserApplications(userId, validated);
      return ApiResponse.success(res, 'Penugasan aplikasi pengguna berhasil diperbarui.', data);
    } catch (error) {
      next(error);
    }
  }

  static async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId } = req.params;
      const result = await UserService.deleteUser(userId, req.user!.userId);
      return ApiResponse.success(res, 'Operasi penghapusan/penonaktifan akun pengguna berhasil.', result);
    } catch (error) {
      next(error);
    }
  }
}

export default UserController;
