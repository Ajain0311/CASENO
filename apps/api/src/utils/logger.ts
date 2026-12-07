import pino from 'pino';
import { getServerEnv } from '../config/index.js';

const env = getServerEnv();

export const logger = pino({
  level: env.LOG_LEVEL,
  base: {
    service: 'caseno-api',
    env: env.NODE_ENV,
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.currentPassword',
      '*.newPassword',
      '*.token',
      '*.csrfToken',
      '*.authSecret',
      '*.mfaSecret',
      '*.secretBase32',
      '*.recoveryCodes',
    ],
    censor: '[REDACTED]',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
