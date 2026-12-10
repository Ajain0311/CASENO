import {
  Router,
  type IRouter,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { SECURITY_POLICY } from '@caseno/config';
import {
  createAdminSchema,
  createAnnouncementSchema,
  createGameCatalogSchema,
  createGameCategorySchema,
  idParamSchema,
  listAdminsQuerySchema,
  listAuditLogsQuerySchema,
  listPlayersQuerySchema,
  reorderGameCategoriesSchema,
  reorderGamesSchema,
  resetAdminPasswordSchema,
  settingKeyParamSchema,
  suspendAccountSchema,
  updateAdminProfileSchema,
  updateAnnouncementSchema,
  updateBusinessSettingSchema,
  updateGameCatalogSchema,
  updateGameCategorySchema,
  updateGameConfigurationSchema,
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
  activateAdminAccount,
  createAdminAccount,
  getAdminDetail,
  listAdmins,
  resetAdminTemporaryPassword,
  revokeAllAdminSessions,
  suspendAdminAccount,
  updateAdminProfile,
} from './admins.service.js';
import { getAuditLogDetail, listAuditLogs } from './audit-query.service.js';
import { getSuperAdminDashboard } from './dashboard.service.js';
import {
  createGameCatalogEntry,
  createGameCategory,
  createPlatformAnnouncement,
  deletePlatformAnnouncement,
  getSuperAdminGameConfiguration,
  getSuperAdminGameStatistics,
  listGameCatalog,
  listGameCategories,
  listPlatformAnnouncements,
  listSuperAdminFlaggedGameSessions,
  reviewSuperAdminFlaggedGameSession,
  reorderGameCatalog,
  reorderGameCategories,
  setGameCatalogEnabled,
  updateGameCatalogEntry,
  updateGameCategory,
  updatePlatformAnnouncement,
  updateSuperAdminGameConfiguration,
} from './games.service.js';
import { initializeDefaultGamesCatalog } from '../gaming/catalog-seed.service.js';
import {
  activatePlayerAccount,
  getGlobalPlayerDetail,
  listGlobalPlayers,
  revokeAllPlayerSessions,
  suspendPlayerAccount,
} from './players.service.js';
import { getSuperAdminSecurityOverview } from './security-overview.service.js';
import {
  getSettingHistory,
  listBusinessSettings,
  resetBusinessSetting,
  updateBusinessSetting,
} from './settings.service.js';

export const superAdminRouter: IRouter = Router();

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

async function rateLimitSuperAdminWrites(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const actor = getActor(req);
  await consumeRateLimit({
    key: `sa_write:${actor.userId}`,
    maxAttempts: SECURITY_POLICY.requestLimits.rateLimitMaxRequests,
    windowSeconds: SECURITY_POLICY.requestLimits.rateLimitWindowSeconds,
  });
  next();
}

// Enforce full Super Admin security chain on every route in this module
superAdminRouter.use(
  requireAuth,
  requireActiveAccount,
  requireRole('SUPER_ADMIN'),
  requireMfaVerified,
  requirePasswordChanged,
);

// --- Dashboard ---
superAdminRouter.get('/dashboard', async (req, res) => {
  const data = await getSuperAdminDashboard();
  sendSuccess(req, res, data, 200);
});

// --- Admin Account Management ---
superAdminRouter.get(
  '/admins',
  validateRequest({ query: listAdminsQuerySchema }),
  async (req, res) => {
    const query = listAdminsQuerySchema.parse(req.query);
    const { items, pagination } = await listAdmins(query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

superAdminRouter.post(
  '/admins',
  rateLimitSuperAdminWrites,
  validateRequest({ body: createAdminSchema }),
  async (req, res) => {
    const result = await createAdminAccount(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, result, 201);
  },
);

superAdminRouter.get(
  '/admins/:id',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getAdminDetail(String(req.params.id));
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.patch(
  '/admins/:id/profile',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema, body: updateAdminProfileSchema }),
  async (req, res) => {
    const data = await updateAdminProfile(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.post(
  '/admins/:id/suspend',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema, body: suspendAccountSchema }),
  async (req, res) => {
    const data = await suspendAdminAccount(
      getActor(req),
      String(req.params.id),
      req.body.reason,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.post(
  '/admins/:id/activate',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await activateAdminAccount(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.post(
  '/admins/:id/reset-password',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema, body: resetAdminPasswordSchema }),
  async (req, res) => {
    const data = await resetAdminTemporaryPassword(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.post(
  '/admins/:id/revoke-sessions',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await revokeAllAdminSessions(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

// --- Global Player Management ---
superAdminRouter.get(
  '/players',
  validateRequest({ query: listPlayersQuerySchema }),
  async (req, res) => {
    const query = listPlayersQuerySchema.parse(req.query);
    const { items, pagination } = await listGlobalPlayers(query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

superAdminRouter.get(
  '/players/:id',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getGlobalPlayerDetail(String(req.params.id));
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.post(
  '/players/:id/suspend',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema, body: suspendAccountSchema }),
  async (req, res) => {
    const data = await suspendPlayerAccount(
      getActor(req),
      String(req.params.id),
      req.body.reason,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.post(
  '/players/:id/activate',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await activatePlayerAccount(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.post(
  '/players/:id/revoke-sessions',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await revokeAllPlayerSessions(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

// --- Centralized Business Settings ---
superAdminRouter.get('/settings', async (req, res) => {
  const items = await listBusinessSettings();
  sendSuccess(req, res, { items }, 200);
});

superAdminRouter.get(
  '/settings/:key/history',
  validateRequest({ params: settingKeyParamSchema }),
  async (req, res) => {
    const items = await getSettingHistory(String(req.params.key));
    sendSuccess(req, res, { items }, 200);
  },
);

superAdminRouter.patch(
  '/settings/:key',
  rateLimitSuperAdminWrites,
  validateRequest({ params: settingKeyParamSchema, body: updateBusinessSettingSchema }),
  async (req, res) => {
    const item = await updateBusinessSetting(
      getActor(req),
      String(req.params.key),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, item, 200);
  },
);

superAdminRouter.post(
  '/settings/:key/reset',
  rateLimitSuperAdminWrites,
  validateRequest({ params: settingKeyParamSchema }),
  async (req, res) => {
    const item = await resetBusinessSetting(
      getActor(req),
      String(req.params.key),
      getMeta(req),
    );
    sendSuccess(req, res, item, 200);
  },
);

// --- Game Catalog Foundation ---
superAdminRouter.get('/games', async (req, res) => {
  const items = await listGameCatalog();
  sendSuccess(req, res, { items }, 200);
});

superAdminRouter.get('/games/flagged-sessions', async (req, res) => {
  const items = await listSuperAdminFlaggedGameSessions(50);
  sendSuccess(req, res, { items }, 200);
});

superAdminRouter.post(
  '/games/flagged-sessions/:id/review',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const body = req.body as { decision?: string; reason?: string };
    const decision = body?.decision === 'APPROVE' ? 'APPROVE' : 'VOID';
    const reason = typeof body?.reason === 'string' ? body.reason : '';
    const data = await reviewSuperAdminFlaggedGameSession(
      getActor(req),
      String(req.params.id),
      decision,
      reason,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.post(
  '/games',
  rateLimitSuperAdminWrites,
  validateRequest({ body: createGameCatalogSchema }),
  async (req, res) => {
    const item = await createGameCatalogEntry(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, item, 201);
  },
);

superAdminRouter.patch(
  '/games/reorder',
  rateLimitSuperAdminWrites,
  validateRequest({ body: reorderGamesSchema }),
  async (req, res) => {
    const items = await reorderGameCatalog(
      getActor(req),
      req.body.orderedIds,
      getMeta(req),
    );
    sendSuccess(req, res, { items }, 200);
  },
);

superAdminRouter.patch(
  '/games/:id',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema, body: updateGameCatalogSchema }),
  async (req, res) => {
    const item = await updateGameCatalogEntry(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, item, 200);
  },
);

superAdminRouter.post(
  '/games/:id/enable',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const item = await setGameCatalogEnabled(
      getActor(req),
      String(req.params.id),
      true,
      getMeta(req),
    );
    sendSuccess(req, res, item, 200);
  },
);

superAdminRouter.post(
  '/games/:id/disable',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const item = await setGameCatalogEnabled(
      getActor(req),
      String(req.params.id),
      false,
      getMeta(req),
    );
    sendSuccess(req, res, item, 200);
  },
);

superAdminRouter.post(
  '/games/initialize-catalog',
  rateLimitSuperAdminWrites,
  async (req, res) => {
    const data = await initializeDefaultGamesCatalog(getActor(req), getMeta(req));
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.get(
  '/games/:id/statistics',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getSuperAdminGameStatistics(String(req.params.id));
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.get(
  '/games/:id/configuration',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getSuperAdminGameConfiguration(String(req.params.id));
    sendSuccess(req, res, data, 200);
  },
);

superAdminRouter.patch(
  '/games/:id/configuration',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema, body: updateGameConfigurationSchema }),
  async (req, res) => {
    const data = await updateSuperAdminGameConfiguration(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

// --- Game Categories (Phase 7) ---
superAdminRouter.get('/game-categories', async (req, res) => {
  const items = await listGameCategories();
  sendSuccess(req, res, { items }, 200);
});

superAdminRouter.post(
  '/game-categories',
  rateLimitSuperAdminWrites,
  validateRequest({ body: createGameCategorySchema }),
  async (req, res) => {
    const item = await createGameCategory(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, item, 201);
  },
);

superAdminRouter.patch(
  '/game-categories/reorder',
  rateLimitSuperAdminWrites,
  validateRequest({ body: reorderGameCategoriesSchema }),
  async (req, res) => {
    const items = await reorderGameCategories(
      getActor(req),
      req.body.orderedIds,
      getMeta(req),
    );
    sendSuccess(req, res, { items }, 200);
  },
);

superAdminRouter.patch(
  '/game-categories/:id',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema, body: updateGameCategorySchema }),
  async (req, res) => {
    const item = await updateGameCategory(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, item, 200);
  },
);

// --- Platform Announcements (Phase 7) ---
superAdminRouter.get('/announcements', async (req, res) => {
  const items = await listPlatformAnnouncements();
  sendSuccess(req, res, { items }, 200);
});

superAdminRouter.post(
  '/announcements',
  rateLimitSuperAdminWrites,
  validateRequest({ body: createAnnouncementSchema }),
  async (req, res) => {
    const item = await createPlatformAnnouncement(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, item, 201);
  },
);

superAdminRouter.patch(
  '/announcements/:id',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema, body: updateAnnouncementSchema }),
  async (req, res) => {
    const item = await updatePlatformAnnouncement(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, item, 200);
  },
);

superAdminRouter.delete(
  '/announcements/:id',
  rateLimitSuperAdminWrites,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await deletePlatformAnnouncement(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

// --- Audit Logs ---
superAdminRouter.get(
  '/audit-logs',
  validateRequest({ query: listAuditLogsQuerySchema }),
  async (req, res) => {
    const query = listAuditLogsQuerySchema.parse(req.query);
    const { items, pagination } = await listAuditLogs(query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

superAdminRouter.get(
  '/audit-logs/:id',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const item = await getAuditLogDetail(String(req.params.id));
    sendSuccess(req, res, item, 200);
  },
);

// --- Security Overview ---
superAdminRouter.get('/security', async (req, res) => {
  const overview = await getSuperAdminSecurityOverview(getActor(req));
  sendSuccess(req, res, overview, 200);
});
