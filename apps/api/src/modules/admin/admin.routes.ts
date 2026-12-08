import {
  Router,
  type IRouter,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { SECURITY_POLICY } from '@caseno/config';
import {
  createPlayerSchema,
  idParamSchema,
  listAdminActivityQuerySchema,
  listAdminPlayersQuerySchema,
  paginationQuerySchema,
  resetPlayerPasswordSchema,
  suspendAccountSchema,
  updateOwnAdminProfileSchema,
  updatePlayerProfileSchema,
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
  getAdminDashboard,
  getAdminProfile,
  listAdminActivity,
  updateOwnAdminProfile,
} from './admin-dashboard.service.js';
import {
  activateAdminPlayer,
  createAdminPlayer,
  getAdminPlayerActivity,
  getAdminPlayerDetail,
  listAdminPlayers,
  resetAdminPlayerPassword,
  revokeAdminPlayerSessions,
  suspendAdminPlayer,
  updateAdminPlayerProfile,
} from './admin-players.service.js';
import { getAdminEffectiveSettings } from './admin-settings.service.js';
import {
  getAdminGameActivity,
  getAdminPlayerGameHistory,
} from './admin-games.service.js';

export const adminRouter: IRouter = Router();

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

async function rateLimitAdminWrites(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const actor = getActor(req);
  await consumeRateLimit({
    key: `admin_write:${actor.userId}`,
    maxAttempts: SECURITY_POLICY.requestLimits.rateLimitMaxRequests,
    windowSeconds: SECURITY_POLICY.requestLimits.rateLimitWindowSeconds,
  });
  next();
}

// Enforce Admin-only RBAC and active/password-changed session checks on all /api/admin/* routes
adminRouter.use(
  requireAuth,
  requireActiveAccount,
  requireRole('ADMIN'),
  requireMfaVerified,
  requirePasswordChanged,
);

// --- Dashboard ---
adminRouter.get('/dashboard', async (req, res) => {
  const data = await getAdminDashboard(getActor(req));
  sendSuccess(req, res, data, 200);
});

// --- Scoped Player Management ---
adminRouter.get(
  '/players',
  validateRequest({ query: listAdminPlayersQuerySchema }),
  async (req, res) => {
    const query = listAdminPlayersQuerySchema.parse(req.query);
    const { items, pagination } = await listAdminPlayers(getActor(req), query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

adminRouter.post(
  '/players',
  rateLimitAdminWrites,
  validateRequest({ body: createPlayerSchema }),
  async (req, res) => {
    const result = await createAdminPlayer(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, result, 201);
  },
);

adminRouter.get(
  '/players/:id',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getAdminPlayerDetail(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

adminRouter.patch(
  '/players/:id/profile',
  rateLimitAdminWrites,
  validateRequest({ params: idParamSchema, body: updatePlayerProfileSchema }),
  async (req, res) => {
    const data = await updateAdminPlayerProfile(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

adminRouter.post(
  '/players/:id/suspend',
  rateLimitAdminWrites,
  validateRequest({ params: idParamSchema, body: suspendAccountSchema }),
  async (req, res) => {
    const data = await suspendAdminPlayer(
      getActor(req),
      String(req.params.id),
      req.body.reason,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

adminRouter.post(
  '/players/:id/activate',
  rateLimitAdminWrites,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await activateAdminPlayer(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

adminRouter.post(
  '/players/:id/reset-password',
  rateLimitAdminWrites,
  validateRequest({ params: idParamSchema, body: resetPlayerPasswordSchema }),
  async (req, res) => {
    const data = await resetAdminPlayerPassword(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

adminRouter.post(
  '/players/:id/revoke-sessions',
  rateLimitAdminWrites,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await revokeAdminPlayerSessions(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

adminRouter.get(
  '/players/:id/activity',
  validateRequest({ params: idParamSchema, query: paginationQuerySchema }),
  async (req, res) => {
    const query = paginationQuerySchema.parse(req.query);
    const { items, pagination } = await getAdminPlayerActivity(
      getActor(req),
      String(req.params.id),
      query,
      getMeta(req),
    );
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

// --- Admin Own Profile ---
adminRouter.get('/profile', async (req, res) => {
  const data = await getAdminProfile(getActor(req));
  sendSuccess(req, res, data, 200);
});

adminRouter.patch(
  '/profile',
  rateLimitAdminWrites,
  validateRequest({ body: updateOwnAdminProfileSchema }),
  async (req, res) => {
    const data = await updateOwnAdminProfile(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, data, 200);
  },
);

// --- Admin-Scoped Activity & Read-Only Settings ---
adminRouter.get(
  '/activity',
  validateRequest({ query: listAdminActivityQuerySchema }),
  async (req, res) => {
    const query = listAdminActivityQuerySchema.parse(req.query);
    const { items, pagination } = await listAdminActivity(getActor(req), query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

adminRouter.get('/settings', async (req, res) => {
  const settings = await getAdminEffectiveSettings();
  sendSuccess(req, res, settings, 200);
});

// --- Admin Read-Only Scoped Game Activity (Phase 8) ---
adminRouter.get('/game-activity', async (req, res) => {
  const data = await getAdminGameActivity(getActor(req));
  sendSuccess(req, res, data, 200);
});

adminRouter.get(
  '/players/:id/game-history',
  validateRequest({ params: idParamSchema, query: paginationQuerySchema }),
  async (req, res) => {
    const query = paginationQuerySchema.parse(req.query);
    const { items, pagination } = await getAdminPlayerGameHistory(
      getActor(req),
      String(req.params.id),
      query,
      getMeta(req),
    );
    sendSuccess(req, res, { items }, 200, pagination);
  },
);
