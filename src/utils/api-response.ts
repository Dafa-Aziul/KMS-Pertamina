import { Response } from 'express';

export class ApiResponse {
  static success<T>(
    res: Response,
    message: string,
    data: T,
    statusCode = 200,
    meta?: Record<string, any>
  ): Response {
    res.locals.apiMessage = message;
    return res.status(statusCode).json({
      success: true,
      message,
      data,
      ...(meta ? { meta } : {})
    });
  }

  static error(
    res: Response,
    message: string,
    errorConstant = 'INTERNAL_ERROR',
    statusCode = 500,
    details?: any
  ): Response {
    res.locals.apiMessage = message;
    res.locals.errorCode = errorConstant;
    return res.status(statusCode).json({
      success: false,
      message,
      error: errorConstant,
      ...(details !== undefined ? { details } : {})
    });
  }
}

export default ApiResponse;
