import { Request, Response, NextFunction } from 'express';
import { MindmapService } from '@/services/mindmap.service';
import { ApiResponse } from '@/utils/api-response';

export class MindmapController {
  static async getMindmap(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId, versionId } = req.params;
      const data = await MindmapService.getVirtualMindmap(appId, versionId);

      return ApiResponse.success(
        res,
        'Virtual Mindmap aplikasi berhasil diagregasi.',
        data
      );
    } catch (error) {
      next(error);
    }
  }
}

export default MindmapController;
