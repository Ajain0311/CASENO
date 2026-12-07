import type { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger.js';

export function requestLoggerMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const startTime = performance.now();

  res.on('finish', () => {
    const durationMs = Math.round((performance.now() - startTime) * 100) / 100;
    const logPayload = {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
    };

    if (res.statusCode >= 500) {
      logger.error(logPayload, 'HTTP request failed');
    } else if (res.statusCode >= 400) {
      logger.warn(logPayload, 'HTTP request warning');
    } else {
      logger.info(logPayload, 'HTTP request completed');
    }
  });

  next();
}
