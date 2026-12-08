import {
  Router,
  type IRouter,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { SECURITY_POLICY } from '@caseno/config';
import {
  completeGameSessionSchema,
  gameIdOrSlugParamSchema,
  gameSessionIdParamSchema,
  gameSessionStateActionSchema,
  listPlayerGameHistoryQuerySchema,
  startGameSessionSchema,
} from '@caseno/validation';
import { getClientIp } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { consumeRateLimit } from '../../security/rate-limit.js';
import { sendSuccess } from '../../utils/api-response.js';
import { UnauthorizedAppError } from '../../utils/errors.js';
import {
  completePlayerGameSession,
  getPlayerGameSession,
  getPlayerGameStats,
  listPlayerAchievements,
  listPlayerGameHistory,
  startPlayerGameSession,
  transitionPlayerGameSessionStatus,
} from './gaming.service.js';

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

async function rateLimitGamingWrites(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const actor = getActor(req);
  await consumeRateLimit({
    key: `gaming_write:${actor.userId}`,
    maxAttempts: 45,
    windowSeconds: SECURITY_POLICY.requestLimits.rateLimitWindowSeconds,
  });
  next();
}

export const playerGamingRouter: IRouter = Router();

playerGamingRouter.post(
  '/games/:id/sessions',
  rateLimitGamingWrites,
  validateRequest({
    params: gameIdOrSlugParamSchema,
    body: startGameSessionSchema,
  }),
  async (req, res) => {
    const data = await startPlayerGameSession(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 201);
  },
);

playerGamingRouter.get(
  '/game-sessions/:id',
  validateRequest({ params: gameSessionIdParamSchema }),
  async (req, res) => {
    const data = await getPlayerGameSession(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

playerGamingRouter.post(
  '/game-sessions/:id/pause',
  rateLimitGamingWrites,
  validateRequest({
    params: gameSessionIdParamSchema,
    body: gameSessionStateActionSchema,
  }),
  async (req, res) => {
    const data = await transitionPlayerGameSessionStatus(
      getActor(req),
      String(req.params.id),
      'PAUSED',
      req.body.reason,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

playerGamingRouter.post(
  '/game-sessions/:id/resume',
  rateLimitGamingWrites,
  validateRequest({
    params: gameSessionIdParamSchema,
    body: gameSessionStateActionSchema,
  }),
  async (req, res) => {
    const data = await transitionPlayerGameSessionStatus(
      getActor(req),
      String(req.params.id),
      'ACTIVE',
      req.body.reason,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

playerGamingRouter.post(
  '/game-sessions/:id/abandon',
  rateLimitGamingWrites,
  validateRequest({
    params: gameSessionIdParamSchema,
    body: gameSessionStateActionSchema,
  }),
  async (req, res) => {
    const data = await transitionPlayerGameSessionStatus(
      getActor(req),
      String(req.params.id),
      'ABANDONED',
      req.body.reason,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

playerGamingRouter.post(
  '/game-sessions/:id/complete',
  rateLimitGamingWrites,
  validateRequest({
    params: gameSessionIdParamSchema,
    body: completeGameSessionSchema,
  }),
  async (req, res) => {
    const data = await completePlayerGameSession(
      getActor(req),
      String(req.params.id),
      req.body,
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

playerGamingRouter.get(
  '/game-history',
  validateRequest({ query: listPlayerGameHistoryQuerySchema }),
  async (req, res) => {
    const query = listPlayerGameHistoryQuerySchema.parse(req.query);
    const { items, pagination } = await listPlayerGameHistory(getActor(req), query);
    sendSuccess(req, res, { items }, 200, pagination);
  },
);

playerGamingRouter.get('/game-stats', async (req, res) => {
  const items = await getPlayerGameStats(getActor(req));
  sendSuccess(req, res, { items }, 200);
});

playerGamingRouter.get('/achievements', async (req, res) => {
  const data = await listPlayerAchievements(getActor(req));
  sendSuccess(req, res, data, 200);
});
