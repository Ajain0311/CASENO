import {
  Router,
  type IRouter,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { SECURITY_POLICY } from '@caseno/config';
import {
  completeUploadSchema,
  idParamSchema,
  uploadIntentSchema,
} from '@caseno/validation';
import {
  getClientIp,
  requireActiveAccount,
  requireAuth,
  requireMfaVerified,
  requirePasswordChanged,
} from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { consumeRateLimit } from '../../security/rate-limit.js';
import { sendSuccess } from '../../utils/api-response.js';
import { UnauthorizedAppError } from '../../utils/errors.js';
import { toAttachmentDto } from '../coin-returns/coin-return-state.js';
import {
  completeAttachmentUpload,
  createAttachmentUploadIntent,
  deleteUnclaimedAttachment,
  getAuthorizedAttachmentAccessUrl,
} from './attachments.service.js';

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

async function rateLimitAttachmentWrite(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const actor = getActor(req);
  await consumeRateLimit({
    key: `attachment_write:${actor.userId}`,
    maxAttempts: SECURITY_POLICY.requestLimits.attachmentUploadRateLimitMaxAttempts,
    windowSeconds: SECURITY_POLICY.requestLimits.attachmentUploadRateLimitWindowSeconds,
  });
  next();
}

export const attachmentsRouter: IRouter = Router();

attachmentsRouter.use(
  requireAuth,
  requireActiveAccount,
  requireMfaVerified,
  requirePasswordChanged,
);

attachmentsRouter.post(
  '/upload-intent',
  rateLimitAttachmentWrite,
  validateRequest({ body: uploadIntentSchema }),
  async (req, res) => {
    const data = await createAttachmentUploadIntent(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, data, 201);
  },
);

attachmentsRouter.post(
  '/complete-upload',
  rateLimitAttachmentWrite,
  validateRequest({ body: completeUploadSchema }),
  async (req, res) => {
    const attachment = await completeAttachmentUpload(getActor(req), req.body, getMeta(req));
    sendSuccess(req, res, toAttachmentDto(attachment), 201);
  },
);

attachmentsRouter.get(
  '/:id/access',
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await getAuthorizedAttachmentAccessUrl(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);

attachmentsRouter.delete(
  '/:id/unclaimed',
  rateLimitAttachmentWrite,
  validateRequest({ params: idParamSchema }),
  async (req, res) => {
    const data = await deleteUnclaimedAttachment(
      getActor(req),
      String(req.params.id),
      getMeta(req),
    );
    sendSuccess(req, res, data, 200);
  },
);
