import { Request, Response, NextFunction } from 'express';
import { DashboardService } from '@/services/dashboard.service';
import { ApiResponse } from '@/utils/api-response';

export class DashboardController {
  static async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const summary = await DashboardService.getExecutiveSummary(req.user!);
      return ApiResponse.success(
        res,
        'Ringkasan eksekutif Dashboard KMS berhasil diambil.',
        summary
      );
    } catch (error) {
      next(error);
    }
  }
}

export default DashboardController;
