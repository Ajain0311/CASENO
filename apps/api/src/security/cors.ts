import cors, { type CorsOptions } from 'cors';
import type { RequestHandler } from 'express';
import { SECURITY_POLICY } from '@caseno/config';
import { getServerEnv } from '../config/index.js';
import { ForbiddenAppError } from '../utils/errors.js';

export function createCorsMiddleware(): RequestHandler {
  const env = getServerEnv();
  const allowedOrigins = new Set(env.ALLOWED_ORIGINS);

  const options: CorsOptions = {
    origin(origin, callback) {
      // Allow same-origin or server-to-server requests that carry no Origin header
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(new ForbiddenAppError('Origin is not permitted by CORS policy.'));
    },
    credentials: SECURITY_POLICY.cors.allowCredentials,
    methods: [...SECURITY_POLICY.cors.allowedMethods],
    allowedHeaders: [...SECURITY_POLICY.cors.allowedHeaders],
    maxAge: SECURITY_POLICY.cors.maxAgeSeconds,
  };

  return cors(options);
}
