import { Router, type IRouter, type Request } from 'express';
import {
  changePasswordSchema,
  loginSchema,
  mfaEnrollConfirmSchema,
  mfaVerifySchema,
  passwordResetConfirmSchema,
  sessionIdParamSchema,
} from '@caseno/validation';
import {
  getClientIp,
  requireActiveAccount,
  requireAuth,
  requireMfaVerified,
  requirePasswordChanged,
  requireResourceOwnership,
  requireRole,
} from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import { clearSessionCookie, setSessionCookie } from '../../security/cookies.js';
import { sendSuccess } from '../../utils/api-response.js';
import { UnauthorizedAppError } from '../../utils/errors.js';
import {
  buildAuthMeDto,
  changeUserPassword,
  confirmMfaEnrollment,
  confirmPasswordResetToken,
  listUserSessions,
  loginWithPassword,
  logoutSession,
  revokeUserSession,
  startMfaEnrollment,
  verifyMfaChallenge,
} from './auth.service.js';

export const authRouter: IRouter = Router();

function getMeta(req: Request) {
  return {
    requestId: req.requestId ?? 'unknown',
    ipAddress: getClientIp(req),
    userAgent: req.header('user-agent') ?? null,
  };
}

function getRequiredAuth(req: Request) {
  if (!req.auth) {
    throw new UnauthorizedAppError('Authentication is required.');
  }
  return req.auth;
}

authRouter.post(
  '/login',
  validateRequest({ body: loginSchema }),
  async (req, res) => {
    const { result, rawSessionToken } = await loginWithPassword(
      req.body,
      getMeta(req),
    );
    setSessionCookie(res, rawSessionToken);
    sendSuccess(req, res, result, 200);
  },
);

authRouter.post('/logout', requireAuth, async (req, res) => {
  const auth = getRequiredAuth(req);
  await logoutSession(auth, getMeta(req));
  clearSessionCookie(res);
  sendSuccess(req, res, { loggedOut: true }, 200);
});

authRouter.get('/me', requireAuth, (req, res) => {
  const auth = getRequiredAuth(req);
  sendSuccess(req, res, buildAuthMeDto(auth), 200);
});

authRouter.post(
  '/change-password',
  requireAuth,
  requireActiveAccount,
  requireMfaVerified,
  validateRequest({ body: changePasswordSchema }),
  async (req, res) => {
    const auth = getRequiredAuth(req);
    const { rawSessionToken, csrfToken } = await changeUserPassword(
      auth,
      req.body,
      getMeta(req),
    );
    setSessionCookie(res, rawSessionToken);
    sendSuccess(req, res, { passwordChanged: true, csrfToken }, 200);
  },
);

authRouter.get(
  '/sessions',
  requireAuth,
  requireActiveAccount,
  requireMfaVerified,
  requirePasswordChanged,
  async (req, res) => {
    const auth = getRequiredAuth(req);
    const sessions = await listUserSessions(auth);
    sendSuccess(req, res, { sessions }, 200);
  },
);

authRouter.delete(
  '/sessions/:sessionId',
  requireAuth,
  requireActiveAccount,
  requireMfaVerified,
  requirePasswordChanged,
  validateRequest({ params: sessionIdParamSchema }),
  requireResourceOwnership(async (req) => {
    const prisma = requireDatabase();
    const session = await prisma.session.findUnique({
      where: { id: String(req.params.sessionId) },
      select: { userId: true },
    });
    return session?.userId ?? null;
  }),
  async (req, res) => {
    const auth = getRequiredAuth(req);
    const sessionId = String(req.params.sessionId);
    const { revokedCurrentSession } = await revokeUserSession(
      auth,
      sessionId,
      getMeta(req),
    );
    if (revokedCurrentSession) {
      clearSessionCookie(res);
    }
    sendSuccess(req, res, { revoked: true, revokedCurrentSession }, 200);
  },
);

authRouter.post(
  '/mfa/enroll/start',
  requireAuth,
  requireActiveAccount,
  requireRole('SUPER_ADMIN'),
  requirePasswordChanged,
  async (req, res) => {
    const auth = getRequiredAuth(req);
    const setup = await startMfaEnrollment(auth, getMeta(req));
    sendSuccess(req, res, setup, 200);
  },
);

authRouter.post(
  '/mfa/enroll/confirm',
  requireAuth,
  requireActiveAccount,
  requireRole('SUPER_ADMIN'),
  requirePasswordChanged,
  validateRequest({ body: mfaEnrollConfirmSchema }),
  async (req, res) => {
    const auth = getRequiredAuth(req);
    const { result, rawSessionToken, csrfToken } = await confirmMfaEnrollment(
      auth,
      req.body.code,
      getMeta(req),
    );
    setSessionCookie(res, rawSessionToken);
    sendSuccess(req, res, { ...result, csrfToken }, 200);
  },
);

authRouter.post(
  '/mfa/verify',
  requireAuth,
  requireActiveAccount,
  requireRole('SUPER_ADMIN'),
  validateRequest({ body: mfaVerifySchema }),
  async (req, res) => {
    const auth = getRequiredAuth(req);
    const { result, rawSessionToken } = await verifyMfaChallenge(
      auth,
      req.body.code,
      getMeta(req),
    );
    setSessionCookie(res, rawSessionToken);
    sendSuccess(req, res, result, 200);
  },
);

authRouter.post(
  '/password-reset/confirm',
  validateRequest({ body: passwordResetConfirmSchema }),
  async (req, res) => {
    await confirmPasswordResetToken(req.body, getMeta(req));
    sendSuccess(req, res, { passwordReset: true }, 200);
  },
);
