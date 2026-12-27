import { Request, Response, NextFunction } from 'express';
import { FunctionService } from '@/services/function.service';
import { ApiResponse } from '@/utils/api-response';
import { parsePaginationParams } from '@/utils/pagination';
import { createFunctionSchema, updateFunctionSchema } from '@/validations/function.validation';

export class FunctionController {
  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = parsePaginationParams(req.query, 'created_at', [
        'created_at',
        'updated_at',
        'name'
      ]);
      const result = await FunctionService.listFunctions(pagination);

      return ApiResponse.success(
        res,
        'Daftar divisi berhasil diambil.',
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
      const { functionId } = req.params;
      const data = await FunctionService.getFunctionById(functionId, req.user);

      return ApiResponse.success(
        res,
        'Detail divisi berhasil diambil.',
        data
      );
    } catch (error) {
      next(error);
    }
  }

  static async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = createFunctionSchema.parse(req.body);
      const data = await FunctionService.createFunction(validated);

      return ApiResponse.success(
        res,
        'Divisi baru berhasil dibuat.',
        data,
        201
      );
    } catch (error) {
      next(error);
    }
  }

  static async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { functionId } = req.params;
      const validated = updateFunctionSchema.parse(req.body);
      const data = await FunctionService.updateFunction(functionId, validated);

      return ApiResponse.success(
        res,
        'Data divisi berhasil diperbarui.',
        data
      );
    } catch (error) {
      next(error);
    }
  }

  static async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { functionId } = req.params;
      await FunctionService.deleteFunction(functionId);

      return ApiResponse.success(
        res,
        'Divisi berhasil dihapus.',
        null
      );
    } catch (error) {
      next(error);
    }
  }
}

export default FunctionController;
