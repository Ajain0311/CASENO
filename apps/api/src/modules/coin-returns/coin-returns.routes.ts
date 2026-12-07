import {
  Router,
  type IRouter,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { SECURITY_POLICY } from '@caseno/config';
import {
  approveCoinReturnSchema,
  cancelCoinReturnSchema,
  createCoinReturnSchema,
  idParamSchema,
  listCoinReturnsQuerySchema,
  rejectCoinReturnSchema,
} from '@caseno/validation';
import {
  getClientIp,
  requireActiveAccount,
  requireAuth,
  requireMfaVerified,
  requirePasswordChanged,
  requireRole,
} from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { consumeRateLimit } from '../../security/rate-limit.js';
import { sendSuccess } from '../../utils/api-response.js';
import { UnauthorizedAppError } from '../../utils/errors.js';
import {
  approveCoinReturnRequest,
  cancelCoinReturnRequest,
  getAdminCoinReturnOverview,
  getPlayerCoinReturnOverview,
  getScopedCoinReturnDetail,
  getSuperAdminCoinReturnOverview,
  listScopedCoinReturns,
  rejectCoinReturnRequest,
  runSuperAdminReturnMaintenanceSweep,
  submitCoinReturnRequest,
} from './coin-returns.service.js';

function getActor(req: Request) {
  if (!req.auth) {
    throw new UnauthorizedAppError('Authentication is required.');
  }
  return req.auth;
}

function getMeta(req: Request) {
  return {
    requestId: req.requestId ?? 'unknown',
    ipAddress: getClientIp(req),
    userAgent: req.header('user-agent') ?? null,
  };
}

async function rateLimitReturnWrite(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const actor = getActor(req);
  await consumeRateLimit({
    key: `coin_return_write:${actor.userId}`,
    maxAttempts: SECURITY_POLICY.requestLimits.returnRequestRateLimitMaxAttempts,
    windowSeconds: SECURITY_POLICY.requestLimits.returnRequestRateLimitWindowSeconds,
  });
  next();
}

// =============================================================================
// 1. Player Coin Return Routes (/api/player/coin-returns/*)
// =============================================================================
export const playerCoinReturnsRouter: IRouter = Router();

playerCoinReturnsRouter.use(
  requireAuth,
  requireActiveAccount,
  requireRole('PLAYER'),
  requireMfaVerified,
  requirePasswordChanged,
);

playerCoinReturnsRouter.get('/overview', async (req, res) => {
  const data = await getPlayerCoinReturnOverview(getActor(req), getMeta(req));
  sendSuccess(req, res, data, 200);
});

playerCoinReturnsRouter.get(
  '/',
  validateRequest({ query: listCoinReturnsQuerySchema }),
  async (req, res) => {
    const query = listCoinReturnsQuerySchema.parse(req.query);
    const { items, pagination } = await listScopedCoinReturns(
      getActor(req),
      query,
      getMeta(req),
    );
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

playerCoinReturnsRouter.post(
  '/',
  rateLimitReturnWrite,
  validateRequest({ body: createCoinReturnSchema }),
  async (req, res) => {
    const data = await submitCoinReturnRequest(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, data, 201);
  },
);

playerCoinReturnsRouter.get(
  '/:id',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getScopedCoinReturnDetail(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

playerCoinReturnsRouter.post(
  '/:id/cancel',
  rateLimitReturnWrite,
  validateRequest({ params: idParamSchema, body: cancelCoinReturnSchema }),
  async (req, res) => {
    const data = await cancelCoinReturnRequest(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

// =============================================================================
// 2. Admin Coin Return Routes (/api/admin/coin-returns/*)
// =============================================================================
export const adminCoinReturnsRouter: IRouter = Router();

adminCoinReturnsRouter.use(
  requireAuth,
  requireActiveAccount,
  requireRole('ADMIN'),
  requireMfaVerified,
  requirePasswordChanged,
);

adminCoinReturnsRouter.get('/overview', async (req, res) => {
  const data = await getAdminCoinReturnOverview(getActor(req), getMeta(req));
  sendSuccess(req, res, data, 200);
});

adminCoinReturnsRouter.get(
  '/',
  validateRequest({ query: listCoinReturnsQuerySchema }),
  async (req, res) => {
    const query = listCoinReturnsQuerySchema.parse(req.query);
    const { items, pagination } = await listScopedCoinReturns(
      getActor(req),
      query,
      getMeta(req),
    );
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

adminCoinReturnsRouter.get(
  '/:id',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getScopedCoinReturnDetail(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

adminCoinReturnsRouter.post(
  '/:id/approve',
  rateLimitReturnWrite,
  validateRequest({ params: idParamSchema, body: approveCoinReturnSchema }),
  async (req, res) => {
    const data = await approveCoinReturnRequest(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

adminCoinReturnsRouter.post(
  '/:id/reject',
  rateLimitReturnWrite,
  validateRequest({ params: idParamSchema, body: rejectCoinReturnSchema }),
  async (req, res) => {
    const data = await rejectCoinReturnRequest(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

// =============================================================================
// 3. Super Admin Coin Return Overview Routes (/api/super-admin/coin-returns/*)
// =============================================================================
export const superAdminCoinReturnsRouter: IRouter = Router();

superAdminCoinReturnsRouter.use(
  requireAuth,
  requireActiveAccount,
  requireRole('SUPER_ADMIN'),
  requireMfaVerified,
  requirePasswordChanged,
);

superAdminCoinReturnsRouter.get('/overview', async (req, res) => {
  const data = await getSuperAdminCoinReturnOverview(getActor(req), getMeta(req));
  sendSuccess(req, res, data, 200);
});

superAdminCoinReturnsRouter.get(
  '/',
  validateRequest({ query: listCoinReturnsQuerySchema }),
  async (req, res) => {
    const query = listCoinReturnsQuerySchema.parse(req.query);
    const { items, pagination } = await listScopedCoinReturns(
      getActor(req),
      query,
      getMeta(req),
    );
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

superAdminCoinReturnsRouter.get(
  '/:id',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getScopedCoinReturnDetail(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

superAdminCoinReturnsRouter.post(
  '/maintenance/cleanup',
  rateLimitReturnWrite,
  async (req, res) => {
    const data = await runSuperAdminReturnMaintenanceSweep(getActor(req), getMeta(req));
    sendSuccess(req, res, data, 200);
  },
);
