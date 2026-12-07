import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import type { ApiErrorDetail } from '@caseno/shared';
import { ValidationAppError } from '../utils/errors.js';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: ApiErrorDetail[] = [];

    if (schemas.params) {
      const parsed = schemas.params.safeParse(req.params);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          details.push({
            field: `params.${issue.path.join('.')}`,
            message: issue.message,
            code: issue.code,
          });
        }
      } else {
        req.params = parsed.data;
      }
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(req.query);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          details.push({
            field: `query.${issue.path.join('.')}`,
            message: issue.message,
            code: issue.code,
          });
        }
      } else {
        Object.assign(req.query, parsed.data);
      }
    }

    if (schemas.body) {
      const parsed = schemas.body.safeParse(req.body);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          details.push({
            field: `body.${issue.path.join('.')}`,
            message: issue.message,
            code: issue.code,
          });
        }
      } else {
        req.body = parsed.data;
      }
    }

    if (details.length > 0) {
      next(new ValidationAppError('Request validation failed.', details));
      return;
    }

    next();
  };
}
