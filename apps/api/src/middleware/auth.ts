import type { NextFunction, Request, Response } from 'express';
import { SECURITY_POLICY } from '@caseno/config';
import type { PermissionKey, RoleName } from '@caseno/shared';
import { getServerEnv } from '../config/index.js';
import { recordAuditLogBestEffort } from '../modules/audit/audit.service.js';
import {
  canAccessUserResource,
  requireDatabase,
} from '../modules/hierarchy/hierarchy.service.js';
import { clearSessionCookie, readCookieFromHeader } from '../security/cookies.js';
import { constantTimeEqualHex, hashToken } from '../security/tokens.js';
import {
  ForbiddenAppError,
  UnauthorizedAppError,
} from '../utils/errors.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function getClientIp(req: Request): string | null {
  const forwarded = req.header('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.ip ?? req.socket.remoteAddress ?? null;
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const prisma = requireDatabase();
  const env = getServerEnv();

  const rawSessionToken = readCookieFromHeader(
    req.headers.cookie,
    SECURITY_POLICY.session.cookieName,
  );

  if (!rawSessionToken) {
    throw new UnauthorizedAppError('Authentication is required.', 'UNAUTHENTICATED');
  }

  const tokenHash = hashToken(rawSessionToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      lastActivityAt: true,
      createdAt: true,
      revokedAt: true,
      mfaVerified: true,
      csrfTokenHash: true,
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          email: true,
          status: true,
          mfaEnabled: true,
          mustChangePassword: true,
          lastLoginAt: true,
          createdAt: true,
          role: {
            select: {
              name: true,
              permissions: {
                select: {
                  permission: {
                    select: { key: true },
                  },
                },
              },
            },
          },
          parentLink: {
            select: {
              parentUserId: true,
              parentUser: {
                select: { status: true },
              },
            },
          },
        },
      },
    },
  });

  if (!session || session.revokedAt) {
    clearSessionCookie(res);
    throw new UnauthorizedAppError('Session is invalid or has been revoked.', 'SESSION_INVALID');
  }

  const now = new Date();
  if (session.expiresAt <= now) {
    await prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: now, revokedReason: 'EXPIRED' },
    });
    clearSessionCookie(res);
    throw new UnauthorizedAppError('Session has expired.', 'SESSION_EXPIRED');
  }

  const idleCutoff = new Date(
    session.lastActivityAt.getTime() + SECURITY_POLICY.session.idleTimeoutSeconds * 1000,
  );
  if (idleCutoff <= now) {
    await prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: now, revokedReason: 'IDLE_TIMEOUT' },
    });
    clearSessionCookie(res);
    throw new UnauthorizedAppError('Session timed out due to inactivity.', 'SESSION_EXPIRED');
  }

  // Enforce shorter pending-MFA window when MFA verification is still incomplete
  if (session.user.mfaEnabled && !session.mfaVerified) {
    const mfaCutoff = new Date(
      session.createdAt.getTime() +
        SECURITY_POLICY.session.mfaPendingTimeoutSeconds * 1000,
    );
    if (mfaCutoff <= now) {
      await prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: now, revokedReason: 'MFA_TIMEOUT' },
      });
      clearSessionCookie(res);
      throw new UnauthorizedAppError('MFA verification window expired. Please sign in again.', 'SESSION_EXPIRED');
    }
  }

  // Immediately reject sessions belonging to suspended/disabled/pending accounts
  if (session.user.status !== 'ACTIVE') {
    await prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: now, revokedReason: `ACCOUNT_${session.user.status}` },
    });
    clearSessionCookie(res);
    throw new ForbiddenAppError(
      'This account is not active.',
      'ACCOUNT_INACTIVE',
    );
  }

  // Effective hierarchy restriction: Players under an inactive Admin cannot access protected APIs
  // without mutating their individual account status.
  if (
    session.user.role.name === 'PLAYER' &&
    session.user.parentLink?.parentUser &&
    session.user.parentLink.parentUser.status !== 'ACTIVE'
  ) {
    throw new ForbiddenAppError(
      'Your assigned administrator account is currently suspended.',
      'PARENT_ADMIN_SUSPENDED',
    );
  }

  // Enforce CSRF token for cookie-authenticated state-changing requests
  if (STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    const csrfHeader = req.header('x-csrf-token');
    if (
      !csrfHeader ||
      !constantTimeEqualHex(hashToken(csrfHeader), session.csrfTokenHash)
    ) {
      await recordAuditLogBestEffort(prisma, {
        actorUserId: session.userId,
        action: 'AUTHZ_VIOLATION',
        targetType: 'session',
        targetId: session.id,
        requestId: req.requestId,
        ipAddress: getClientIp(req),
        userAgent: req.header('user-agent') ?? null,
        metadata: { reason: 'CSRF_TOKEN_INVALID', method: req.method, path: req.path },
      });
      throw new ForbiddenAppError('Invalid or missing CSRF token.', 'CSRF_INVALID');
    }
  }

  // Throttle session lastActivityAt writes to reduce DB churn on serverless reads
  if (now.getTime() - session.lastActivityAt.getTime() > 60_000) {
    await prisma.session.update({
      where: { id: session.id },
      data: { lastActivityAt: now },
    });
  }

  const mfaEnrollmentRequired =
    env.NODE_ENV === 'production' &&
    SECURITY_POLICY.mfa.mandatoryForSuperAdminInProduction &&
    session.user.role.name === 'SUPER_ADMIN' &&
    !session.user.mfaEnabled;

  const permissionSet = new Set<PermissionKey>(
    session.user.role.permissions.map((rp) => rp.permission.key as PermissionKey),
  );

  req.auth = {
    userId: session.user.id,
    username: session.user.username,
    displayName: session.user.displayName,
    email: session.user.email,
    role: session.user.role.name,
    status: session.user.status,
    mustChangePassword: session.user.mustChangePassword,
    mfaEnabled: session.user.mfaEnabled,
    mfaEnrollmentRequired,
    mfaVerified: session.mfaVerified,
    parentUserId: session.user.parentLink?.parentUserId ?? null,
    permissions: permissionSet,
    sessionId: session.id,
    sessionExpiresAt: session.expiresAt,
    csrfTokenHash: session.csrfTokenHash,
    lastLoginAt: session.user.lastLoginAt,
    createdAt: session.user.createdAt,
  };

  next();
}

export function requireActiveAccount(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.auth) {
    throw new UnauthorizedAppError('Authentication is required.', 'UNAUTHENTICATED');
  }
  if (req.auth.status !== 'ACTIVE') {
    throw new ForbiddenAppError('Account is not active.', 'ACCOUNT_INACTIVE');
  }
  next();
}

export function requireMfaVerified(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.auth) {
    throw new UnauthorizedAppError('Authentication is required.', 'UNAUTHENTICATED');
  }

  if (req.auth.mfaEnrollmentRequired) {
    throw new ForbiddenAppError(
      'Multi-factor authentication enrollment is required before continuing.',
      'MFA_ENROLLMENT_REQUIRED',
    );
  }

  if (req.auth.mfaEnabled && !req.auth.mfaVerified) {
    throw new ForbiddenAppError(
      'Multi-factor authentication verification is required for this session.',
      'MFA_VERIFICATION_REQUIRED',
    );
  }

  next();
}

export function requirePasswordChanged(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.auth) {
    throw new UnauthorizedAppError('Authentication is required.', 'UNAUTHENTICATED');
  }
  if (req.auth.mustChangePassword) {
    throw new ForbiddenAppError(
      'Password change is required before accessing protected resources.',
      'PASSWORD_CHANGE_REQUIRED',
    );
  }
  next();
}

export function requireRole(...allowedRoles: RoleName[]) {
  const allowedSet = new Set<RoleName>(allowedRoles);

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      throw new UnauthorizedAppError('Authentication is required.', 'UNAUTHENTICATED');
    }

    if (!allowedSet.has(req.auth.role)) {
      const prisma = requireDatabase();
      await recordAuditLogBestEffort(prisma, {
        actorUserId: req.auth.userId,
        action: 'AUTHZ_VIOLATION',
        targetType: 'route',
        targetId: req.path,
        requestId: req.requestId,
        ipAddress: getClientIp(req),
        userAgent: req.header('user-agent') ?? null,
        metadata: {
          reason: 'ROLE_MISMATCH',
          actorRole: req.auth.role,
          allowedRoles,
        },
      });
      throw new ForbiddenAppError('Insufficient role privileges.');
    }

    next();
  };
}

export function requirePermission(...requiredPermissions: PermissionKey[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      throw new UnauthorizedAppError('Authentication is required.', 'UNAUTHENTICATED');
    }

    const missing = requiredPermissions.filter(
      (perm) => !req.auth?.permissions.has(perm),
    );

    if (missing.length > 0) {
      const prisma = requireDatabase();
      await recordAuditLogBestEffort(prisma, {
        actorUserId: req.auth.userId,
        action: 'AUTHZ_VIOLATION',
        targetType: 'route',
        targetId: req.path,
        requestId: req.requestId,
        ipAddress: getClientIp(req),
        userAgent: req.header('user-agent') ?? null,
        metadata: { reason: 'PERMISSION_MISSING', missing },
      });
      throw new ForbiddenAppError('Insufficient permissions.');
    }

    next();
  };
}

export function requireResourceOwnership(
  resolveOwnerUserId: (req: Request) => Promise<string | null> | string | null,
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      throw new UnauthorizedAppError('Authentication is required.', 'UNAUTHENTICATED');
    }

    const ownerUserId = await resolveOwnerUserId(req);
    if (!ownerUserId || ownerUserId !== req.auth.userId) {
      const prisma = requireDatabase();
      await recordAuditLogBestEffort(prisma, {
        actorUserId: req.auth.userId,
        action: 'AUTHZ_VIOLATION',
        targetType: 'resource',
        targetId: ownerUserId ?? req.path,
        requestId: req.requestId,
        ipAddress: getClientIp(req),
        userAgent: req.header('user-agent') ?? null,
        metadata: { reason: 'OWNERSHIP_DENIED', path: req.path },
      });
      throw new ForbiddenAppError('You do not own the requested resource.');
    }

    next();
  };
}

export function requireHierarchyAccess(
  resolveTargetUserId: (req: Request) => Promise<string | null> | string | null,
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      throw new UnauthorizedAppError('Authentication is required.', 'UNAUTHENTICATED');
    }

    const targetUserId = await resolveTargetUserId(req);
    const prisma = requireDatabase();

    const allowed =
      targetUserId !== null &&
      (await canAccessUserResource(
        prisma,
        { userId: req.auth.userId, role: req.auth.role },
        targetUserId,
      ));

    if (!allowed) {
      await recordAuditLogBestEffort(prisma, {
        actorUserId: req.auth.userId,
        action: 'AUTHZ_VIOLATION',
        targetType: 'user_hierarchy',
        targetId: targetUserId ?? req.path,
        requestId: req.requestId,
        ipAddress: getClientIp(req),
        userAgent: req.header('user-agent') ?? null,
        metadata: {
          reason: 'HIERARCHY_ACCESS_DENIED',
          actorRole: req.auth.role,
          path: req.path,
        },
      });
      throw new ForbiddenAppError('Access denied by user hierarchy policy.');
    }

    next();
  };
}
