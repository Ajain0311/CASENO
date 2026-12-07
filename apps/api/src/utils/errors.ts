import type { ApiErrorDetail } from '@caseno/shared';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];
  public readonly isOperational: boolean;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ApiErrorDetail[],
    isOperational = true,
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
  }
}

export class ValidationAppError extends AppError {
  constructor(message = 'Request validation failed.', details?: ApiErrorDetail[]) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class NotFoundAppError extends AppError {
  constructor(message = 'The requested resource was not found.') {
    super(404, 'NOT_FOUND', message);
  }
}

export class UnauthorizedAppError extends AppError {
  constructor(
    message = 'Authentication is required.',
    code = 'UNAUTHORIZED',
  ) {
    super(401, code, message);
  }
}

export class ForbiddenAppError extends AppError {
  constructor(
    message = 'You are not authorized to perform this action.',
    code = 'FORBIDDEN',
  ) {
    super(403, code, message);
  }
}

export class ConflictAppError extends AppError {
  constructor(message = 'Resource conflict.', code = 'CONFLICT') {
    super(409, code, message);
  }
}

export class ServiceUnavailableAppError extends AppError {
  constructor(
    message = 'Required backend service is unavailable.',
    code = 'SERVICE_UNAVAILABLE',
  ) {
    super(503, code, message);
  }
}
