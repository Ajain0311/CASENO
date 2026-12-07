import {
  Router,
  type IRouter,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { SECURITY_POLICY } from '@caseno/config';
import {
  allocateCoinsSchema,
  compensatingAdjustmentSchema,
  idParamSchema,
  issueCoinsSchema,
  listCoinReconciliationRunsQuerySchema,
  listCoinTransactionsQuerySchema,
  listCoinWalletsQuerySchema,
  paginationQuerySchema,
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
  allocateFromAdminToPlayer,
  allocateFromTreasuryToAdmin,
  createCompensatingAdjustment,
  issueDemonstrationCoins,
  runWalletBackfill,
} from './coin-operations.service.js';
import {
  getAdminCoinOverview,
  getPlayerWalletOverview,
  getScopedCoinTransactionDetail,
  getSuperAdminCoinOverview,
  listAdminPlayerWallets,
  listCoinIssuances,
  listScopedCoinTransactions,
  listSuperAdminWallets,
} from './coin-query.service.js';
import {
  listCoinReconciliationRuns,
  runCoinReconciliation,
} from './coin-reconciliation.service.js';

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

async function rateLimitCoinWrite(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const actor = getActor(req);
  await consumeRateLimit({
    key: `coin_write:${actor.userId}`,
    maxAttempts: 30,
    windowSeconds: SECURITY_POLICY.requestLimits.rateLimitWindowSeconds,
  });
  next();
}

// =============================================================================
// 1. Super Admin Coin Routes (/api/super-admin/coins/*)
// =============================================================================
export const superAdminCoinsRouter: IRouter = Router();

superAdminCoinsRouter.use(
  requireAuth,
  requireActiveAccount,
  requireRole('SUPER_ADMIN'),
  requireMfaVerified,
  requirePasswordChanged,
);

superAdminCoinsRouter.get('/overview', async (req, res) => {
  const data = await getSuperAdminCoinOverview();
  sendSuccess(req, res, data, 200);
});

superAdminCoinsRouter.get(
  '/wallets',
  validateRequest({ query: listCoinWalletsQuerySchema }),
  async (req, res) => {
    const query = listCoinWalletsQuerySchema.parse(req.query);
    const { items, pagination } = await listSuperAdminWallets(query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

superAdminCoinsRouter.post('/wallets/backfill', rateLimitCoinWrite, async (req, res) => {
  const data = await runWalletBackfill(getActor(req), getMeta(req));
  sendSuccess(req, res, data, 200);
});

superAdminCoinsRouter.get(
  '/issuances',
  validateRequest({ query: paginationQuerySchema }),
  async (req, res) => {
    const query = paginationQuerySchema.parse(req.query);
    const { items, pagination } = await listCoinIssuances(query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

superAdminCoinsRouter.post(
  '/issue',
  rateLimitCoinWrite,
  validateRequest({ body: issueCoinsSchema }),
  async (req, res) => {
    const data = await issueDemonstrationCoins(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, data, 201);
  },
);

superAdminCoinsRouter.post(
  '/allocate',
  rateLimitCoinWrite,
  validateRequest({ body: allocateCoinsSchema }),
  async (req, res) => {
    const data = await allocateFromTreasuryToAdmin(
      getActor(req),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 201);
  },
);

superAdminCoinsRouter.get(
  '/transactions',
  validateRequest({ query: listCoinTransactionsQuerySchema }),
  async (req, res) => {
    const query = listCoinTransactionsQuerySchema.parse(req.query);
    const { items, pagination } = await listScopedCoinTransactions(getActor(req), query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

superAdminCoinsRouter.get(
  '/transactions/:id',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getScopedCoinTransactionDetail(
      getActor(req),
      String(req.params.id),
    );
    sendSuccess(req, res, data, 200);
  },
);

superAdminCoinsRouter.post(
  '/compensating-adjustments',
  rateLimitCoinWrite,
  validateRequest({ body: compensatingAdjustmentSchema }),
  async (req, res) => {
    const data = await createCompensatingAdjustment(
      getActor(req),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 201);
  },
);

superAdminCoinsRouter.get(
  '/reconciliation/runs',
  validateRequest({ query: listCoinReconciliationRunsQuerySchema }),
  async (req, res) => {
    const query = listCoinReconciliationRunsQuerySchema.parse(req.query);
    const { items, pagination } = await listCoinReconciliationRuns(query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

superAdminCoinsRouter.post(
  '/reconciliation/run',
  rateLimitCoinWrite,
  async (req, res) => {
    const data = await runCoinReconciliation(getActor(req), getMeta(req));
    sendSuccess(req, res, data, 201);
  },
);

// =============================================================================
// 2. Admin Coin Routes (/api/admin/coins/*)
// =============================================================================
export const adminCoinsRouter: IRouter = Router();

adminCoinsRouter.use(
  requireAuth,
  requireActiveAccount,
  requireRole('ADMIN'),
  requireMfaVerified,
  requirePasswordChanged,
);

adminCoinsRouter.get('/overview', async (req, res) => {
  const data = await getAdminCoinOverview(getActor(req));
  sendSuccess(req, res, data, 200);
});

adminCoinsRouter.get(
  '/wallets',
  validateRequest({ query: listCoinWalletsQuerySchema }),
  async (req, res) => {
    const query = listCoinWalletsQuerySchema.parse(req.query);
    const { items, pagination } = await listAdminPlayerWallets(getActor(req), query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

adminCoinsRouter.post(
  '/allocate',
  rateLimitCoinWrite,
  validateRequest({ body: allocateCoinsSchema }),
  async (req, res) => {
    const data = await allocateFromAdminToPlayer(
      getActor(req),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 201);
  },
);

adminCoinsRouter.get(
  '/transactions',
  validateRequest({ query: listCoinTransactionsQuerySchema }),
  async (req, res) => {
    const query = listCoinTransactionsQuerySchema.parse(req.query);
    const { items, pagination } = await listScopedCoinTransactions(getActor(req), query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

adminCoinsRouter.get(
  '/transactions/:id',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getScopedCoinTransactionDetail(
      getActor(req),
      String(req.params.id),
    );
    sendSuccess(req, res, data, 200);
  },
);

// =============================================================================
// 3. Player Read-Only Wallet Routes (/api/player/wallet/*)
// =============================================================================
export const playerWalletRouter: IRouter = Router();

playerWalletRouter.use(
  requireAuth,
  requireActiveAccount,
  requireRole('PLAYER'),
  requireMfaVerified,
  requirePasswordChanged,
);

playerWalletRouter.get('/', async (req, res) => {
  const data = await getPlayerWalletOverview(getActor(req));
  sendSuccess(req, res, data, 200);
});

playerWalletRouter.get(
  '/transactions',
  validateRequest({ query: listCoinTransactionsQuerySchema }),
  async (req, res) => {
    const query = listCoinTransactionsQuerySchema.parse(req.query);
    const { items, pagination } = await listScopedCoinTransactions(getActor(req), query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

playerWalletRouter.get(
  '/transactions/:id',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getScopedCoinTransactionDetail(
      getActor(req),
      String(req.params.id),
    );
    sendSuccess(req, res, data, 200);
  },
);
