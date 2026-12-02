import { Request, Response, NextFunction } from 'express';
import { ApplicationService } from '@/services/application.service';
import { VersionService } from '@/services/version.service';
import { ApiResponse } from '@/utils/api-response';
import { cleanupUploadedFiles } from '@/utils/file-hash';
import { parsePaginationParams } from '@/utils/pagination';
import {
  createApplicationSchema,
  updateApplicationSchema,
  assignApplicationUsersSchema,
  createVersionSchema
} from '@/validations/application.validation';

export class ApplicationController {
  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = parsePaginationParams(req.query, 'created_at', [
        'created_at',
        'updated_at',
        'application_name',
        'application_type',
        'development_status'
      ]);
      const filters = {
        projectId: req.query.project_id as string | undefined,
        applicationType: req.query.application_type as string | undefined,
        developmentStatus: req.query.development_status as string | undefined
      };

      const result = await ApplicationService.listApplications(req.user!, pagination, filters);

      return ApiResponse.success(
        res,
        'Daftar aplikasi berhasil diambil.',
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
      const { appId } = req.params;
      const data = await ApplicationService.getApplicationById(appId, req.user);

      return ApiResponse.success(
        res,
        'Detail aplikasi berhasil diambil.',
        data
      );
    } catch (error) {
      next(error);
    }
  }

  static async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = createApplicationSchema.parse(req.body);
      const preGeneratedAppId = req.params.appId;
      const iconFilename = req.file?.filename;

      const data = await ApplicationService.createApplication(
        validated,
        req.user!,
        preGeneratedAppId,
        iconFilename
      );

      return ApiResponse.success(
        res,
        'Aplikasi baru berhasil dibuat beserta inisialisasi versi 1.0.0 DRAFT.',
        data,
        201
      );
    } catch (error) {
      cleanupUploadedFiles(req);
      next(error);
    }
  }

  static async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId } = req.params;
      const validated = updateApplicationSchema.parse(req.body);
      const iconFilename = req.file?.filename;

      const data = await ApplicationService.updateApplication(
        appId,
        validated,
        req.user,
        iconFilename
      );

      return ApiResponse.success(
        res,
        'Data aplikasi berhasil diperbarui.',
        data
      );
    } catch (error) {
      cleanupUploadedFiles(req);
      next(error);
    }
  }

  static async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId } = req.params;
      await ApplicationService.deleteApplication(appId);

      return ApiResponse.success(
        res,
        'Aplikasi berhasil dihapus.',
        null
      );
    } catch (error) {
      next(error);
    }
  }

  static async assignUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId } = req.params;
      const validated = assignApplicationUsersSchema.parse(req.body);
      const result = await ApplicationService.assignUsers(appId, validated);

      return ApiResponse.success(
        res,
        'Pengguna berhasil ditugaskan ke dalam aplikasi.',
        result
      );
    } catch (error) {
      next(error);
    }
  }

  static async removeUser(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, userId } = req.params;
      await ApplicationService.removeUser(appId, userId, req.user);

      return ApiResponse.success(
        res,
        'Pengguna berhasil dihapus dari daftar anggota aplikasi.',
        null
      );
    } catch (error) {
      next(error);
    }
  }

  // Version lifecycle

  static async listVersions(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId } = req.params;
      const pagination = parsePaginationParams(req.query, 'created_at', [
        'created_at',
        'updated_at',
        'version_number',
        'status',
        'is_active'
      ]);
      const statusFilter = req.query.status as string | undefined;

      const result = await VersionService.listVersions(appId, pagination, statusFilter);

      return ApiResponse.success(
        res,
        'Daftar versi aplikasi berhasil diambil.',
        result.items,
        200,
        result.meta
      );
    } catch (error) {
      next(error);
    }
  }

  static async compareVersions(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId } = req.params;
      const base = String(req.query.base || '').trim();
      const target = String(req.query.target || '').trim();

      const data = await VersionService.compareVersions(appId, base, target);

      return ApiResponse.success(
        res,
        'Perbandingan antar versi berhasil dihitung.',
        data
      );
    } catch (error) {
      next(error);
    }
  }

  static async getVersionById(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const data = await VersionService.getVersionById(appId, versionId);

      return ApiResponse.success(
        res,
        'Detail versi aplikasi berhasil diambil.',
        data
      );
    } catch (error) {
      next(error);
    }
  }

  static async addVersion(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId } = req.params;
      const validated = createVersionSchema.parse(req.body);
      const data = await VersionService.addVersion(appId, validated, req.user!);

      return ApiResponse.success(
        res,
        'Versi baru berhasil dibuat dalam status DRAFT melalui deep-cloning.',
        data,
        201
      );
    } catch (error) {
      next(error);
    }
  }

  static async submitVersion(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const ipAddress = req.ip || req.socket?.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'] || 'Unknown-Client';
      const comments = req.body?.comments as string | undefined;

      const data = await VersionService.submitForReview(appId, versionId, req.user!, {
        ipAddress,
        userAgent,
        comments
      });

      return ApiResponse.success(
        res,
        'Versi dokumen berhasil diajukan untuk peninjauan (IN_REVIEW) dan menunggu persetujuan Tier 1 (PIC).',
        data
      );
    } catch (error) {
      next(error);
    }
  }

  static async deleteVersion(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      await VersionService.deleteDraftVersion(appId, versionId);

      return ApiResponse.success(
        res,
        'Versi draft berhasil dihapus.',
        null
      );
    } catch (error) {
      next(error);
    }
  }
}

export default ApplicationController;
