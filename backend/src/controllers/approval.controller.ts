import { Request, Response, NextFunction } from 'express';
import { ApprovalService } from '@/services/approval.service';
import { ApiResponse } from '@/utils/api-response';
import { parsePaginationParams } from '@/utils/pagination';
import { approvalActionSchema } from '@/validations/approval.validation';

export class ApprovalController {
  static async listPending(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = parsePaginationParams(req.query, 'updated_at');
      const mode = req.query.mode === 'all_in_review' ? 'all_in_review' : 'my_turn';
      const applicationId = req.query.application_id as string | undefined;

      const result = await ApprovalService.listPendingApprovals(req.user!, pagination, {
        mode,
        applicationId
      });

      const message =
        mode === 'my_turn'
          ? 'Daftar antrean versi aplikasi yang menunggu giliran persetujuan Anda berhasil diambil.'
          : 'Daftar seluruh versi aplikasi berstatus IN_REVIEW berhasil diambil.';

      return ApiResponse.success(res, message, result.items, 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  static async listLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = parsePaginationParams(req.query, 'action_at');
      const filters = {
        tierLevel: (req.query.approval_tier || req.query.tier_level) as string | undefined,
        action: req.query.action as string | undefined,
        versionId: req.query.version_id as string | undefined,
        applicationId: req.query.application_id as string | undefined
      };

      const result = await ApprovalService.listApprovalLogs(req.user!, pagination, filters);

      return ApiResponse.success(
        res,
        'Riwayat jejak audit persetujuan berhasil diambil.',
        result.items,
        200,
        result.meta
      );
    } catch (error) {
      next(error);
    }
  }

  static async processAction(req: Request, res: Response, next: NextFunction) {
    try {
      const { versionId } = req.params;
      const validated = approvalActionSchema.parse(req.body);
      const ipAddress = req.ip || req.socket?.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'] || 'Unknown-Client';

      const result = await ApprovalService.processApprovalAction(versionId, validated, req.user!, {
        ipAddress,
        userAgent
      });

      const message =
        validated.action === 'REJECTED'
          ? `Versi '${result.version_number}' ditolak pada tier '${result.executed_tier}'.`
          : result.auto_published
          ? `Versi '${result.version_number}' disetujui pada tier final '${result.executed_tier}' dan otomatis dipublikasikan (PUBLISHED).`
          : `Versi '${result.version_number}' berhasil disetujui pada tier '${result.executed_tier}'. Giliran selanjutnya: '${result.next_pending_tier}'.`;

      return ApiResponse.success(res, message, result);
    } catch (error) {
      next(error);
    }
  }

  static async verifyIntegrity(req: Request, res: Response, next: NextFunction) {
    try {
      const { versionId } = req.params;
      const notifyOnTamper = req.query.notify !== 'false';
      const result = await ApprovalService.verifyVersionIntegrity(versionId, req.user, {
        notifyOnTamper
      });

      const message = result.is_verified
        ? 'Verifikasi kriptografi valid: tidak ditemukan modifikasi ilegal pada snapshot dokumen maupun berkas fisik.'
        : 'PERINGATAN KEAMANAN: Terdeteksi ketidaksesuaian sidik jari kriptografi (TAMPER_DETECTED)!';

      return ApiResponse.success(res, message, result);
    } catch (error) {
      next(error);
    }
  }
}

export default ApprovalController;
