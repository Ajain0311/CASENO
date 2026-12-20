import express, { type Express } from 'express';
import { getServerEnv } from './config/index.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { requestLoggerMiddleware } from './middleware/request-logger.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { attachmentsRouter } from './modules/attachments/attachments.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import {
  adminCoinReturnsRouter,
  playerCoinReturnsRouter,
  superAdminCoinReturnsRouter,
} from './modules/coin-returns/coin-returns.routes.js';
import {
  adminCoinsRouter,
  playerWalletRouter,
  superAdminCoinsRouter,
} from './modules/coins/coins.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { playerRouter } from './modules/player/player.routes.js';
import { superAdminRouter } from './modules/super-admin/super-admin.routes.js';
import { systemRouter } from './modules/system/system.routes.js';
import { createCorsMiddleware } from './security/cors.js';
import { createSecurityHeadersMiddleware } from './security/headers.js';

export function createApp(): Express {
  const env = getServerEnv();
  const app = express();

  // Disable Express signature header and trust reverse proxy (Vercel)
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Correlation ID & structured logging
  app.use(requestIdMiddleware);
  app.use(requestLoggerMiddleware);

  // Security headers & restricted CORS
  app.use(createSecurityHeadersMiddleware());
  app.use(createCorsMiddleware());

  // Dedicated origin checks and strict JSON schema run before general API parsing.
  app.use('/api/dispdata', async (req, res, next) => {
    try {
      const { handle } = await import('../../../tools/sql-console/integrated.mjs');
      handle(req, res, next);
    } catch {
      res.status(503).json({ error: 'SQL Studio configuration unavailable.' });
    }
  });

  // Strict request body size limits
  app.use(express.json({ limit: env.BODY_LIMIT_BYTES }));
  app.use(express.urlencoded({ extended: false, limit: env.BODY_LIMIT_BYTES }));

  // System, Authentication, Super Admin, Admin, Virtual Coins, Returns, Attachments & Notifications
  app.use('/api', systemRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/super-admin/coins', superAdminCoinsRouter);
  app.use('/api/super-admin/coin-returns', superAdminCoinReturnsRouter);
  app.use('/api/super-admin', superAdminRouter);
  app.use('/api/admin/coins', adminCoinsRouter);
  app.use('/api/admin/coin-returns', adminCoinReturnsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/player/wallet', playerWalletRouter);
  app.use('/api/player/coin-returns', playerCoinReturnsRouter);
  app.use('/api/player', playerRouter);
  app.use('/api/attachments', attachmentsRouter);
  app.use('/api/notifications', notificationsRouter);

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
export default app;
