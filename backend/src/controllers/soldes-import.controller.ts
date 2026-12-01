import { Request, Response, NextFunction } from 'express';
import { SoldesImportService } from '@/services/soldes-import.service';
import { ApiResponse } from '@/utils/api-response';
import { AppError } from '@/utils/app-error';
import { cleanupUploadedFiles } from '@/utils/file-hash';
import { applySoldesImportSchema } from '@/validations/documentation.validation';

export class SoldesImportController {
  static async startSoldesParse(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      if (!req.file) {
        throw AppError.badRequest('FILE_REQUIRED', 'Harap unggah berkas SolDes (.docx atau .pdf).');
      }
      const data = await SoldesImportService.startSoldesParse(appId, versionId, req.file);
      return ApiResponse.success(res, 'Proses ekstraksi dokumen SolDes dimulai.', data, 202);
    } catch (error) {
      cleanupUploadedFiles(req);
      next(error);
    }
  }

  static async getSoldesParseStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId, jobId } = req.params;
      const data = await SoldesImportService.getSoldesParseStatus(appId, versionId, jobId);
      return ApiResponse.success(res, 'Status ekstraksi SolDes berhasil diambil.', data);
    } catch (error) {
      next(error);
    }
  }

  static async applySoldesImport(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const validated = applySoldesImportSchema.parse(req.body);
      const data = await SoldesImportService.applySoldesImport(appId, versionId, validated, req.user);
      return ApiResponse.success(
        res,
        'Hasil ekstraksi SolDes berhasil diterapkan ke seksi dokumentasi KMS.',
        data
      );
    } catch (error) {
      next(error);
    }
  }
}

export default SoldesImportController;
