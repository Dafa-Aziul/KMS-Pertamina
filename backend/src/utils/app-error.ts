export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errorConstant: string;
  public readonly details?: unknown;

  constructor(statusCode: number, errorConstant: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errorConstant = errorConstant;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static badRequest(errorConstant: string, message: string, details?: unknown): AppError {
    return new AppError(400, errorConstant, message, details);
  }

  static unauthorized(errorConstant: string, message: string): AppError {
    return new AppError(401, errorConstant, message);
  }

  static forbidden(errorConstant: string, message: string): AppError {
    return new AppError(403, errorConstant, message);
  }

  static notFound(errorConstant: string, message: string): AppError {
    return new AppError(404, errorConstant, message);
  }

  static conflict(errorConstant: string, message: string): AppError {
    return new AppError(409, errorConstant, message);
  }

  static unprocessable(errorConstant: string, message: string, details?: unknown): AppError {
    return new AppError(422, errorConstant, message, details);
  }
}

export function assertFound<T>(
  value: T | null | undefined,
  errorConstant: string,
  message: string
): asserts value is T {
  if (value === null || value === undefined) {
    throw AppError.notFound(errorConstant, message);
  }
}

export default AppError;
