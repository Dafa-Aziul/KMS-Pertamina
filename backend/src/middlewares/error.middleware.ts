import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { ApiResponse } from '@/utils/api-response';
import { env } from '@/config/env';

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  // Zod validation error (422)
  if (err instanceof ZodError) {
    const formattedErrors = err.errors.map((e) => ({
      field: e.path.length > 0 ? e.path.join('.') : 'input',
      message: e.message
    }));
    const preview = formattedErrors
      .slice(0, 3)
      .map((f) => `${f.field}: ${f.message}`)
      .join('; ');
    const extraCount = formattedErrors.length > 3 ? ` (+${formattedErrors.length - 3} lainnya)` : '';
    const summaryMessage =
      formattedErrors.length > 0
        ? `Validasi gagal — ${preview}${extraCount}`
        : 'Validasi data input gagal.';
    ApiResponse.error(res, summaryMessage, 'VALIDATION_ERROR', 422, formattedErrors);
    return;
  }

  // Multer file upload error (400)
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      ApiResponse.error(res, 'Ukuran berkas melebihi batas maksimal yang diizinkan.', 'FILE_TOO_LARGE', 400);
      return;
    }
    ApiResponse.error(res, `Gagal mengunggah berkas: ${err.message}`, 'UPLOAD_ERROR', 400);
    return;
  }

  // Custom Multer file filter error
  if (err.message && err.message.startsWith('INVALID_')) {
    const cleanMsg = err.message.replace(/^INVALID_[A-Z_]+:\s*/, '');
    ApiResponse.error(res, cleanMsg, 'INVALID_FILE_FORMAT', 400);
    return;
  }

  // Prisma database errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    // Unique constraint violation
    if (err.code === 'P2002') {
      ApiResponse.error(
        res,
        'Data yang dimasukkan sudah terdaftar di sistem.',
        'CONFLICT_DUPLICATE',
        409
      );
      return;
    }

    // Record not found
    if (err.code === 'P2025') {
      ApiResponse.error(res, 'Data yang diminta tidak ditemukan di database.', 'NOT_FOUND', 404);
      return;
    }

    // Foreign key constraint violation
    if (err.code === 'P2003') {
      ApiResponse.error(
        res,
        'Operasi ditolak: data ini masih memiliki relasi aktif dengan entitas lain.',
        'RESTRICTED_RELATION',
        400
      );
      return;
    }
  }

  // Custom application error
  if (err.statusCode && typeof err.statusCode === 'number') {
    ApiResponse.error(
      res,
      err.message || 'Operasi gagal diproses.',
      err.errorConstant || 'APP_ERROR',
      err.statusCode,
      err.details
    );
    return;
  }

  // Unhandled server error (500)
  console.error('[Error] Unhandled exception:', err);
  ApiResponse.error(
    res,
    env.NODE_ENV === 'production' ? 'Terjadi kesalahan internal pada server.' : err.message || 'Kesalahan server tidak diketahui',
    'INTERNAL_SERVER_ERROR',
    500,
    env.NODE_ENV === 'development' ? { stack: err.stack } : undefined
  );
}

export default errorHandler;
