import { Request, Response, NextFunction } from 'express';
import { KmsDocExportService } from '@/services/kms-doc-export.service';
import { ApiResponse } from '@/utils/api-response';
import { generateFromSectionsSchema } from '@/validations/documentation.validation';

export class KmsDocExportController {
  static async startGenerateFromSections(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = generateFromSectionsSchema.parse(req.body);
      const data = await KmsDocExportService.startGenerateFromSections(
        appId,
        versionId,
        validated,
        req.user,
        req.appAccess
      );
      return ApiResponse.success(
        res,
        'Proses generate dokumen SDD/UAT dari 10 Section KMS dimulai.',
        data,
        202
      );
    } catch (error) {
      next(error);
    }
  }

  static async getGenerateFromSectionsStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, jobId } = req.params;
      const data = await KmsDocExportService.getGenerateFromSectionsStatus(
        appId,
        versionId,
        jobId,
        req.user
      );
      return ApiResponse.success(
        res,
        'Status generate dokumen dari 10 Section berhasil diambil.',
        data
      );
    } catch (error) {
      next(error);
    }
  }

  static async downloadGeneratedExport(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, jobId } = req.params;
      const rawType = String(req.query.doc_type || 'SDD').trim().toUpperCase();
      const docType = rawType === 'UAT' ? 'UAT' : 'SDD';
      const { buffer, filename, mimeType } = await KmsDocExportService.downloadGeneratedExport(
        appId,
        versionId,
        jobId,
        docType
      );
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
}

export default KmsDocExportController;
