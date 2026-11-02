import { Request, Response, NextFunction } from 'express';
import { ProjectService } from '@/services/project.service';
import { ApiResponse } from '@/utils/api-response';
import { parsePaginationParams } from '@/utils/pagination';
import {
  createProjectSchema,
  updateProjectSchema,
  assignProjectUsersSchema
} from '@/validations/project.validation';

export class ProjectController {
  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = parsePaginationParams(req.query);
      const functionId = req.query.function_id as string | undefined;

      const result = await ProjectService.listProjects(req.user!, pagination, functionId);

      return ApiResponse.success(
        res,
        'Daftar proyek berhasil diambil.',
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
      const { projectId } = req.params;
      const data = await ProjectService.getProjectById(projectId, req.user);

      return ApiResponse.success(
        res,
        'Detail proyek berhasil diambil.',
        data
      );
    } catch (error) {
      next(error);
    }
  }

  static async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = createProjectSchema.parse(req.body);
      const data = await ProjectService.createProject(validated, req.user!);

      return ApiResponse.success(
        res,
        'Proyek baru berhasil dibuat.',
        data,
        201
      );
    } catch (error) {
      next(error);
    }
  }

  static async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;
      const validated = updateProjectSchema.parse(req.body);
      const data = await ProjectService.updateProject(projectId, validated, req.user);

      return ApiResponse.success(
        res,
        'Data proyek berhasil diperbarui.',
        data
      );
    } catch (error) {
      next(error);
    }
  }

  static async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;
      await ProjectService.deleteProject(projectId);

      return ApiResponse.success(
        res,
        'Proyek berhasil dihapus.',
        null
      );
    } catch (error) {
      next(error);
    }
  }

  static async assignUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;
      const validated = assignProjectUsersSchema.parse(req.body);
      const result = await ProjectService.assignUsers(projectId, validated);

      return ApiResponse.success(
        res,
        'Pengguna berhasil ditugaskan ke dalam proyek.',
        result
      );
    } catch (error) {
      next(error);
    }
  }

  static async removeUser(req: Request, res: Response, next: NextFunction) {
    try {
      const { projectId, userId } = req.params;
      await ProjectService.removeUser(projectId, userId, req.user);

      return ApiResponse.success(
        res,
        'Pengguna berhasil dihapus dari proyek.',
        null
      );
    } catch (error) {
      next(error);
    }
  }

  static async uploadBanner(req: Request, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;
      if (!req.file) {
        return ApiResponse.error(
          res,
          'File gambar sampul wajib disertakan.',
          'FILE_REQUIRED',
          400
        );
      }

      const updated = await ProjectService.updateBannerImage(projectId, req.file.filename);

      return ApiResponse.success(
        res,
        'Gambar sampul proyek berhasil diperbarui.',
        updated
      );
    } catch (error) {
      next(error);
    }
  }
}

export default ProjectController;
