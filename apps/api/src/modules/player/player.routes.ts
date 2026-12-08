import {
  Router,
  type IRouter,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { SECURITY_POLICY } from '@caseno/config';
import {
  gameIdOrSlugParamSchema,
  gameIdParamSchema,
  listPlayerActivityQuerySchema,
  listPlayerGamesQuerySchema,
  paginationQuerySchema,
  updateOwnPlayerProfileSchema,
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
  addPlayerFavoriteGame,
  getPlayerGameDetail,
  getPlayerHome,
  getPlayerProfile,
  getPlayerSupport,
  listPlayerActivity,
  listPlayerAnnouncements,
  listPlayerFavoriteGames,
  listPlayerGameCategories,
  listPlayerGames,
  removePlayerFavoriteGame,
  updatePlayerProfile,
} from './player.service.js';
import { playerGamingRouter } from '../gaming/gaming.routes.js';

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

async function rateLimitPlayerWrite(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const actor = getActor(req);
  await consumeRateLimit({
    key: `player_write:${actor.userId}`,
    maxAttempts: 40,
    windowSeconds: SECURITY_POLICY.requestLimits.rateLimitWindowSeconds,
  });
  next();
}

export const playerRouter: IRouter = Router();

playerRouter.use(
  requireAuth,
  requireActiveAccount,
  requireRole('PLAYER'),
  requireMfaVerified,
  requirePasswordChanged,
);

playerRouter.get('/home', async (req, res) => {
  const data = await getPlayerHome(getActor(req));
  sendSuccess(req, res, data, 200);
});

playerRouter.get('/game-categories', async (req, res) => {
  const items = await listPlayerGameCategories();
  sendSuccess(req, res, { items }, 200);
});

playerRouter.get(
  '/games',
  validateRequest({ query: listPlayerGamesQuerySchema }),
  async (req, res) => {
    const query = listPlayerGamesQuerySchema.parse(req.query);
    const { items, pagination } = await listPlayerGames(getActor(req), query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

playerRouter.get(
  '/games/:id',
  validateRequest({ params: gameIdOrSlugParamSchema }),
  async (req, res) => {
    const data = await getPlayerGameDetail(getActor(req), String(req.params.id));
    sendSuccess(req, res, data, 200);
  },
);

playerRouter.get(
  '/favorites',
  validateRequest({ query: paginationQuerySchema }),
  async (req, res) => {
    const query = paginationQuerySchema.parse(req.query);
    const { items, pagination } = await listPlayerFavoriteGames(getActor(req), query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

playerRouter.post(
  '/favorites/:gameId',
  rateLimitPlayerWrite,
  validateRequest({ params: gameIdParamSchema }),
  async (req, res) => {
    const data = await addPlayerFavoriteGame(
      getActor(req),
      String(req.params.gameId),
    );
    sendSuccess(req, res, data, 200);
  },
);

playerRouter.delete(
  '/favorites/:gameId',
  rateLimitPlayerWrite,
  validateRequest({ params: gameIdParamSchema }),
  async (req, res) => {
    const data = await removePlayerFavoriteGame(
      getActor(req),
      String(req.params.gameId),
    );
    sendSuccess(req, res, data, 200);
  },
);

playerRouter.get('/profile', async (req, res) => {
  const data = await getPlayerProfile(getActor(req));
  sendSuccess(req, res, data, 200);
});

playerRouter.patch(
  '/profile',
  rateLimitPlayerWrite,
  validateRequest({ body: updateOwnPlayerProfileSchema }),
  async (req, res) => {
    const data = await updatePlayerProfile(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, data, 200);
  },
);

playerRouter.get(
  '/activity',
  validateRequest({ query: listPlayerActivityQuerySchema }),
  async (req, res) => {
    const query = listPlayerActivityQuerySchema.parse(req.query);
    const { items, pagination } = await listPlayerActivity(getActor(req), query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

playerRouter.get('/announcements', async (req, res) => {
  const data = await listPlayerAnnouncements();
  sendSuccess(req, res, data, 200);
});

playerRouter.get('/support', async (req, res) => {
  const data = await getPlayerSupport();
  sendSuccess(req, res, data, 200);
});

playerRouter.use(playerGamingRouter);
