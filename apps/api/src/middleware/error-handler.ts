import type { NextFunction, Request, Response } from 'express';
import { getServerEnv } from '../config/index.js';
import { sendError } from '../utils/api-response.js';
import { AppError, NotFoundAppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundAppError(`Route ${req.method} ${req.path} not found.`));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const env = getServerEnv();
  const isProd = env.NODE_ENV === 'production';

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ requestId: req.requestId, err }, err.message);
    } else {
      logger.warn({ requestId: req.requestId, code: err.code }, err.message);
    }

    sendError(req, res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  // Handle malformed JSON or oversized body parser errors safely
  if (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.too.large'
  ) {
    sendError(req, res, 413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds the maximum allowed size.');
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    sendError(req, res, 400, 'INVALID_JSON', 'Malformed JSON request payload.');
    return;
  }

  logger.error({ requestId: req.requestId, err }, 'Unhandled server error');

  const safeMessage = isProd
    ? 'An unexpected internal error occurred.'
    : err instanceof Error
      ? err.message
      : 'An unexpected internal error occurred.';

  sendError(req, res, 500, 'INTERNAL_SERVER_ERROR', safeMessage);
}
