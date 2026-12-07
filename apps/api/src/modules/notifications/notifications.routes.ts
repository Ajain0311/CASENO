import { Router, type IRouter, type Request } from 'express';
import { idParamSchema, listNotificationsQuerySchema } from '@caseno/validation';
import {
  requireActiveAccount,
  requireAuth,
  requireMfaVerified,
  requirePasswordChanged,
} from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../utils/api-response.js';
import { UnauthorizedAppError } from '../../utils/errors.js';
import {
  getUnreadNotificationCount,
  listUserNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from './notifications.service.js';

function getActor(req: Request) {
  if (!req.auth) {
    throw new UnauthorizedAppError('Authentication is required.');
  }
  return req.auth;
}

export const notificationsRouter: IRouter = Router();

notificationsRouter.use(
  requireAuth,
  requireActiveAccount,
  requireMfaVerified,
  requirePasswordChanged,
);

notificationsRouter.get(
  '/',
  validateRequest({ query: listNotificationsQuerySchema }),
  async (req, res) => {
    const query = listNotificationsQuerySchema.parse(req.query);
    const { items, pagination, unreadCount } = await listUserNotifications(
      getActor(req),
      query,
    );
    sendSuccess(req, res, { items, unreadCount }, 200, pagination);
  },
);

notificationsRouter.get('/unread-count', async (req, res) => {
  const data = await getUnreadNotificationCount(getActor(req));
  sendSuccess(req, res, data, 200);
});

notificationsRouter.post('/read-all', async (req, res) => {
  const data = await markAllNotificationsAsRead(getActor(req));
  sendSuccess(req, res, data, 200);
});

notificationsRouter.post(
  '/:id/read',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await markNotificationAsRead(getActor(req), String(req.params.id));
    sendSuccess(req, res, data, 200);
  },
);
