import { Router, type IRouter } from 'express';
import type { HealthPayload, ReadinessPayload } from '@caseno/shared';
import { getServerEnv } from '../../config/index.js';
import { checkDatabaseReadiness } from '../../database/prisma.js';
import { sendSuccess } from '../../utils/api-response.js';

export const systemRouter: IRouter = Router();

systemRouter.get('/health', (req, res) => {
  const env = getServerEnv();

  const payload: HealthPayload = {
    status: 'ok',
    service: 'caseno-api',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
  };

  sendSuccess(req, res, payload, 200);
});

systemRouter.get('/ready', async (req, res) => {
  const database = await checkDatabaseReadiness();
  const isReady = database.status === 'healthy';

  const payload: ReadinessPayload = {
    status: isReady ? 'ready' : 'not_ready',
    checks: {
      database,
    },
  };

  sendSuccess(req, res, payload, isReady ? 200 : 503);
});
