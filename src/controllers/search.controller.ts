import { Request, Response, NextFunction } from 'express';
import { SearchService } from '@/services/search.service';
import { ApiResponse } from '@/utils/api-response';

export class SearchController {
  static async search(req: Request, res: Response, next: NextFunction) {
    try {
      const q = (req.query.q || req.query.search) as string | undefined;
      const limit = req.query.limit as string | undefined;

      const data = await SearchService.globalSearch(req.user!, q, limit);

      return ApiResponse.success(
        res,
        'Pencarian global berhasil dieksekusi.',
        data
      );
    } catch (error) {
      next(error);
    }
  }
}

export default SearchController;
