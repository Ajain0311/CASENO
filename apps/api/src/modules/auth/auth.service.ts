import { randomUUID } from 'node:crypto';
import type { PrismaClient, RoleType } from '@prisma/client';
import { SECURITY_POLICY } from '@caseno/config';
import type {
  AuthMeDto,
  AuthSessionDto,
  AuthSessionStateDto,
  AuthenticatedUserDto,
  LoginResultDto,
  MfaEnrollConfirmDto,
  MfaEnrollSetupDto,
  PermissionKey,
} from '@caseno/shared';
import { getServerEnv } from '../../config/index.js';
import type { AuthContext } from '../../types/express.js';
import {
  hashPassword,
  verifyDummyPassword,
  verifyPassword,
} from '../../security/password.js';
import { consumeRateLimit } from '../../security/rate-limit.js';
import {
  decryptMfaSecret,
  deriveCsrfToken,
  encryptMfaSecret,
  generateOpaqueToken,
  generateRecoveryCodes,
  hashRecoveryCode,
  hashToken,
} from '../../security/tokens.js';
import {
  buildOtpAuthUri,
  generateTotpSecretBase32,
  verifyTotpCode,
} from '../../security/totp.js';
import {
  AppError,
  ConflictAppError,
  ForbiddenAppError,
  NotFoundAppError,
  UnauthorizedAppError,
  ValidationAppError,
} from '../../utils/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';

interface RequestMeta {
  requestId: string;
  ipAddress: string | null;
  userAgent: string | null;
}

function toAuthenticatedUserDto(user: {
  id: string;
  username: string;
  email: string | null;
  displayName: string;
  role: { name: RoleType };
  status: 'ACTIVE' | 'SUSPENDED' | 'DISABLED' | 'PENDING';
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  parentLink?: { parentUserId: string } | null;
  lastLoginAt: Date | null;
  createdAt: Date;
}): AuthenticatedUserDto {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    role: user.role.name,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    mfaEnabled: user.mfaEnabled,
    parentUserId: user.parentLink?.parentUserId ?? null,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

function computeMfaEnrollmentRequired(role: RoleType, mfaEnabled: boolean): boolean {
  const env = getServerEnv();
  return (
    env.NODE_ENV === 'production' &&
    SECURITY_POLICY.mfa.mandatoryForSuperAdminInProduction &&
    role === 'SUPER_ADMIN' &&
    !mfaEnabled
  );
}

function buildSessionStateDto(params: {
  sessionId: string;
  role: RoleType;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  expiresAt: Date;
}): AuthSessionStateDto {
  const mfaEnrollmentRequired = computeMfaEnrollmentRequired(
    params.role,
    params.mfaEnabled,
  );
  const mfaRequired = params.mfaEnabled && !params.mfaVerified;

  return {
    id: params.sessionId,
    mfaVerified: params.mfaVerified,
    mfaRequired,
    mfaEnrollmentRequired,
    expiresAt: params.expiresAt.toISOString(),
  };
}

async function createDatabaseSession(
  db: Pick<PrismaClient, 'session'>,
  params: {
    userId: string;
    mfaVerified: boolean;
    ipAddress: string | null;
    userAgent: string | null;
  },
): Promise<{
  sessionId: string;
  rawSessionToken: string;
  csrfToken: string;
  expiresAt: Date;
}> {
  const sessionId = randomUUID();
  const rawSessionToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawSessionToken);
  const csrfToken = deriveCsrfToken(sessionId);
  const csrfTokenHash = hashToken(csrfToken);
  const expiresAt = new Date(
    Date.now() + SECURITY_POLICY.session.expirationSeconds * 1000,
  );

  await db.session.create({
    data: {
      id: sessionId,
      userId: params.userId,
      tokenHash,
      csrfTokenHash,
      mfaVerified: params.mfaVerified,
      ipAddress: params.ipAddress ? params.ipAddress.slice(0, 64) : null,
      userAgent: params.userAgent ? params.userAgent.slice(0, 512) : null,
      expiresAt,
    },
  });

  return { sessionId, rawSessionToken, csrfToken, expiresAt };
}

export async function loginWithPassword(
  input: { username: string; password: string },
  meta: RequestMeta,
): Promise<{ result: LoginResultDto; rawSessionToken: string }> {
  const prisma = requireDatabase();
  const normalizedUsername = input.username.trim().toLowerCase();

  await consumeRateLimit({
    key: `login:ip:${meta.ipAddress ?? 'unknown'}`,
    maxAttempts: SECURITY_POLICY.requestLimits.loginRateLimitMaxAttempts,
    windowSeconds: SECURITY_POLICY.requestLimits.loginRateLimitWindowSeconds,
  });

  await consumeRateLimit({
    key: `login:user:${normalizedUsername}`,
    maxAttempts: SECURITY_POLICY.requestLimits.loginRateLimitMaxAttempts,
    windowSeconds: SECURITY_POLICY.requestLimits.loginRateLimitWindowSeconds,
  });

  const user = await prisma.user.findFirst({
    where: { username: normalizedUsername },
    include: {
      role: true,
      parentLink: {
        select: {
          parentUserId: true,
          parentUser: {
            select: {
              status: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    await verifyDummyPassword(input.password);
    await recordAuditLog(prisma, {
      actorUserId: null,
      action: 'AUTH_LOGIN_FAILED',
      targetType: 'user',
      targetId: normalizedUsername,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { reason: 'INVALID_CREDENTIALS' },
    });
    throw new UnauthorizedAppError('Invalid username or password.', 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  const now = new Date();

  if (!passwordMatches) {
    const nextFailedAttempts = user.failedLoginAttempts + 1;
    const shouldLock = nextFailedAttempts >= SECURITY_POLICY.loginAttempts.maxFailedAttempts;
    const lockedUntil = shouldLock
      ? new Date(now.getTime() + SECURITY_POLICY.loginAttempts.lockoutDurationMinutes * 60_000)
      : user.lockedUntil;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextFailedAttempts,
          lockedUntil,
        },
      });

      await recordAuditLog(tx, {
        actorUserId: user.id,
        action: shouldLock ? 'AUTH_ACCOUNT_LOCKED' : 'AUTH_LOGIN_FAILED',
        targetType: 'user',
        targetId: user.id,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          reason: shouldLock ? 'MAX_FAILED_ATTEMPTS' : 'INVALID_CREDENTIALS',
          failedAttempts: nextFailedAttempts,
        },
      });
    });

    throw new UnauthorizedAppError('Invalid username or password.', 'INVALID_CREDENTIALS');
  }

  if (user.lockedUntil && user.lockedUntil > now) {
    await recordAuditLog(prisma, {
      actorUserId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      targetType: 'user',
      targetId: user.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { reason: 'ACCOUNT_LOCKED' },
    });
    throw new AppError(
      423,
      'ACCOUNT_LOCKED',
      'Account is temporarily locked due to repeated failed attempts. Try again later.',
    );
  }

  if (user.status !== 'ACTIVE') {
    await recordAuditLog(prisma, {
      actorUserId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      targetType: 'user',
      targetId: user.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { reason: `ACCOUNT_${user.status}` },
    });
    throw new ForbiddenAppError('This account is not active.', 'ACCOUNT_INACTIVE');
  }

  if (
    user.role.name === 'PLAYER' &&
    user.parentLink?.parentUser &&
    user.parentLink.parentUser.status !== 'ACTIVE'
  ) {
    await recordAuditLog(prisma, {
      actorUserId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      targetType: 'user',
      targetId: user.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { reason: 'PARENT_ADMIN_SUSPENDED' },
    });
    throw new ForbiddenAppError(
      'Your assigned administrator account is currently suspended.',
      'PARENT_ADMIN_SUSPENDED',
    );
  }

  if (
    user.mustChangePassword &&
    user.temporaryPasswordExpiresAt &&
    user.temporaryPasswordExpiresAt <= now
  ) {
    await recordAuditLog(prisma, {
      actorUserId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      targetType: 'user',
      targetId: user.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { reason: 'TEMP_PASSWORD_EXPIRED' },
    });
    throw new ForbiddenAppError(
      'Temporary password has expired. Request a new password reset.',
      'TEMP_PASSWORD_EXPIRED',
    );
  }

  const mfaVerifiedInitial = !user.mfaEnabled;

  const sessionOutcome = await prisma.$transaction(async (tx) => {
    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: now,
      },
      include: {
        role: true,
        parentLink: { select: { parentUserId: true } },
      },
    });

    const createdSession = await createDatabaseSession(tx, {
      userId: user.id,
      mfaVerified: mfaVerifiedInitial,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await recordAuditLog(tx, {
      actorUserId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      targetType: 'session',
      targetId: createdSession.sessionId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { mfaPending: user.mfaEnabled },
    });

    return { updatedUser, createdSession };
  });

  const sessionState = buildSessionStateDto({
    sessionId: sessionOutcome.createdSession.sessionId,
    role: sessionOutcome.updatedUser.role.name,
    mfaEnabled: sessionOutcome.updatedUser.mfaEnabled,
    mfaVerified: mfaVerifiedInitial,
    expiresAt: sessionOutcome.createdSession.expiresAt,
  });

  return {
    rawSessionToken: sessionOutcome.createdSession.rawSessionToken,
    result: {
      user: toAuthenticatedUserDto(sessionOutcome.updatedUser),
      session: sessionState,
      csrfToken: sessionOutcome.createdSession.csrfToken,
    },
  };
}

export function buildAuthMeDto(auth: AuthContext): AuthMeDto {
  return {
    user: {
      id: auth.userId,
      username: auth.username,
      email: auth.email,
      displayName: auth.displayName,
      role: auth.role,
      status: auth.status,
      mustChangePassword: auth.mustChangePassword,
      mfaEnabled: auth.mfaEnabled,
      parentUserId: auth.parentUserId,
      lastLoginAt: auth.lastLoginAt ? auth.lastLoginAt.toISOString() : null,
      createdAt: auth.createdAt.toISOString(),
    },
    session: {
      id: auth.sessionId,
      mfaVerified: auth.mfaVerified,
      mfaRequired: auth.mfaEnabled && !auth.mfaVerified,
      mfaEnrollmentRequired: auth.mfaEnrollmentRequired,
      expiresAt: auth.sessionExpiresAt.toISOString(),
    },
    permissions: Array.from(auth.permissions) as PermissionKey[],
    csrfToken: deriveCsrfToken(auth.sessionId),
  };
}

export async function logoutSession(
  auth: AuthContext,
  meta: RequestMeta,
): Promise<void> {
  const prisma = requireDatabase();
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.session.update({
      where: { id: auth.sessionId },
      data: { revokedAt: now, revokedReason: 'LOGOUT' },
    });

    await recordAuditLog(tx, {
      actorUserId: auth.userId,
      action: 'AUTH_LOGOUT',
      targetType: 'session',
      targetId: auth.sessionId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });
}

export async function changeUserPassword(
  auth: AuthContext,
  input: { currentPassword: string; newPassword: string },
  meta: RequestMeta,
): Promise<{ rawSessionToken: string; csrfToken: string }> {
  const prisma = requireDatabase();

  await consumeRateLimit({
    key: `pwd_change:${auth.userId}`,
    maxAttempts: SECURITY_POLICY.requestLimits.passwordChangeRateLimitMaxAttempts,
    windowSeconds: SECURITY_POLICY.requestLimits.passwordChangeRateLimitWindowSeconds,
  });

  const user = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: { id: true, passwordHash: true },
  });

  if (!user) {
    throw new NotFoundAppError('User account not found.');
  }

  const validCurrent = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!validCurrent) {
    throw new UnauthorizedAppError('Current password is incorrect.', 'INVALID_PASSWORD');
  }

  const newHash = await hashPassword(input.newPassword);
  const now = new Date();

  const rotated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: auth.userId },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
        temporaryPasswordExpiresAt: null,
        passwordChangedAt: now,
      },
    });

    // Revoke all existing sessions (including current) and mint a fresh rotated session
    await tx.session.updateMany({
      where: { userId: auth.userId, revokedAt: null },
      data: { revokedAt: now, revokedReason: 'PASSWORD_CHANGED' },
    });

    const newSession = await createDatabaseSession(tx, {
      userId: auth.userId,
      mfaVerified: auth.mfaVerified,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await recordAuditLog(tx, {
      actorUserId: auth.userId,
      action: 'AUTH_PASSWORD_CHANGED',
      targetType: 'user',
      targetId: auth.userId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { rotatedSessionId: newSession.sessionId },
    });

    return newSession;
  });

  return {
    rawSessionToken: rotated.rawSessionToken,
    csrfToken: rotated.csrfToken,
  };
}

export async function listUserSessions(auth: AuthContext): Promise<AuthSessionDto[]> {
  const prisma = requireDatabase();
  const now = new Date();

  const sessions = await prisma.session.findMany({
    where: {
      userId: auth.userId,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { lastActivityAt: 'desc' },
    select: {
      id: true,
      ipAddress: true,
      userAgent: true,
      mfaVerified: true,
      expiresAt: true,
      lastActivityAt: true,
      createdAt: true,
    },
  });

  return sessions.map((s) => ({
    id: s.id,
    ipAddress: s.ipAddress,
    userAgent: s.userAgent,
    mfaVerified: s.mfaVerified,
    expiresAt: s.expiresAt.toISOString(),
    lastActivityAt: s.lastActivityAt.toISOString(),
    createdAt: s.createdAt.toISOString(),
    isCurrent: s.id === auth.sessionId,
  }));
}

export async function revokeUserSession(
  auth: AuthContext,
  targetSessionId: string,
  meta: RequestMeta,
): Promise<{ revokedCurrentSession: boolean }> {
  const prisma = requireDatabase();
  const session = await prisma.session.findUnique({
    where: { id: targetSessionId },
    select: { id: true, userId: true, revokedAt: true },
  });

  if (!session) {
    throw new NotFoundAppError('Session not found.');
  }

  if (session.userId !== auth.userId) {
    throw new ForbiddenAppError('You do not own this session.');
  }

  if (!session.revokedAt) {
    await prisma.$transaction(async (tx) => {
      await tx.session.update({
        where: { id: targetSessionId },
        data: { revokedAt: new Date(), revokedReason: 'USER_REVOKED' },
      });

      await recordAuditLog(tx, {
        actorUserId: auth.userId,
        action: 'AUTH_SESSION_REVOKED',
        targetType: 'session',
        targetId: targetSessionId,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    });
  }

  return { revokedCurrentSession: targetSessionId === auth.sessionId };
}

export async function startMfaEnrollment(
  auth: AuthContext,
  meta: RequestMeta,
): Promise<MfaEnrollSetupDto> {
  const prisma = requireDatabase();

  const user = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: { id: true, username: true, mfaEnabled: true },
  });

  if (!user) {
    throw new NotFoundAppError('User not found.');
  }

  if (user.mfaEnabled) {
    throw new ConflictAppError('MFA is already enabled on this account.', 'MFA_ALREADY_ENABLED');
  }

  const secretBase32 = generateTotpSecretBase32();
  const encryptedPending = encryptMfaSecret(secretBase32);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: auth.userId },
      data: { mfaPendingSecretEncrypted: encryptedPending },
    });

    await recordAuditLog(tx, {
      actorUserId: auth.userId,
      action: 'MFA_ENROLL_STARTED',
      targetType: 'user',
      targetId: auth.userId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });

  return {
    issuer: SECURITY_POLICY.mfa.issuer,
    accountName: user.username,
    secretBase32,
    otpauthUri: buildOtpAuthUri({
      issuer: SECURITY_POLICY.mfa.issuer,
      accountName: user.username,
      secretBase32,
    }),
  };
}

export async function confirmMfaEnrollment(
  auth: AuthContext,
  code: string,
  meta: RequestMeta,
): Promise<{
  result: MfaEnrollConfirmDto;
  rawSessionToken: string;
  csrfToken: string;
}> {
  const prisma = requireDatabase();

  await consumeRateLimit({
    key: `mfa:enroll:${auth.userId}`,
    maxAttempts: SECURITY_POLICY.requestLimits.mfaRateLimitMaxAttempts,
    windowSeconds: SECURITY_POLICY.requestLimits.mfaRateLimitWindowSeconds,
  });

  const user = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: {
      id: true,
      mfaEnabled: true,
      mfaPendingSecretEncrypted: true,
    },
  });

  if (!user) {
    throw new NotFoundAppError('User not found.');
  }

  if (user.mfaEnabled) {
    throw new ConflictAppError('MFA is already enabled on this account.', 'MFA_ALREADY_ENABLED');
  }

  if (!user.mfaPendingSecretEncrypted) {
    throw new ValidationAppError('No pending MFA enrollment found. Start enrollment first.');
  }

  const pendingSecret = decryptMfaSecret(user.mfaPendingSecretEncrypted);
  const check = verifyTotpCode({
    secretBase32: pendingSecret,
    code,
    lastUsedStep: null,
  });

  if (!check.valid) {
    throw new UnauthorizedAppError('Invalid verification code.', 'INVALID_MFA_CODE');
  }

  const { plaintextCodes, hashedCodes } = generateRecoveryCodes(
    SECURITY_POLICY.mfa.recoveryCodeCount,
  );
  const now = new Date();

  const rotated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: auth.userId },
      data: {
        mfaEnabled: true,
        mfaSecretEncrypted: user.mfaPendingSecretEncrypted,
        mfaPendingSecretEncrypted: null,
        mfaLastUsedStep: check.step,
        mfaFailedAttempts: 0,
        mfaLockedUntil: null,
      },
    });

    await tx.mfaRecoveryCode.deleteMany({ where: { userId: auth.userId } });
    await tx.mfaRecoveryCode.createMany({
      data: hashedCodes.map((codeHash) => ({
        userId: auth.userId,
        codeHash,
      })),
    });

    // Rotate session token on MFA enrollment completion
    await tx.session.update({
      where: { id: auth.sessionId },
      data: { revokedAt: now, revokedReason: 'MFA_ENROLLED_ROTATE' },
    });

    const freshSession = await createDatabaseSession(tx, {
      userId: auth.userId,
      mfaVerified: true,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await recordAuditLog(tx, {
      actorUserId: auth.userId,
      action: 'MFA_ENROLL_COMPLETED',
      targetType: 'user',
      targetId: auth.userId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { recoveryCodesIssued: plaintextCodes.length },
    });

    return freshSession;
  });

  return {
    rawSessionToken: rotated.rawSessionToken,
    csrfToken: rotated.csrfToken,
    result: {
      mfaEnabled: true,
      recoveryCodes: plaintextCodes,
    },
  };
}

export async function verifyMfaChallenge(
  auth: AuthContext,
  code: string,
  meta: RequestMeta,
): Promise<{ result: LoginResultDto; rawSessionToken: string }> {
  const prisma = requireDatabase();

  await consumeRateLimit({
    key: `mfa:verify:${auth.userId}`,
    maxAttempts: SECURITY_POLICY.requestLimits.mfaRateLimitMaxAttempts,
    windowSeconds: SECURITY_POLICY.requestLimits.mfaRateLimitWindowSeconds,
  });

  const user = await prisma.user.findUnique({
    where: { id: auth.userId },
    include: {
      role: true,
      parentLink: { select: { parentUserId: true } },
    },
  });

  if (!user || !user.mfaEnabled || !user.mfaSecretEncrypted) {
    throw new ValidationAppError('MFA is not active on this account.');
  }

  const now = new Date();
  if (user.mfaLockedUntil && user.mfaLockedUntil > now) {
    throw new AppError(
      423,
      'MFA_LOCKED',
      'MFA verification is temporarily locked due to repeated failures.',
    );
  }

  const trimmed = code.trim();
  const isSixDigitTotp = /^\d{6}$/.test(trimmed);

  let verified = false;
  let usedRecoveryCodeId: string | null = null;
  let matchedTotpStep: bigint | null = null;

  if (isSixDigitTotp) {
    const secretBase32 = decryptMfaSecret(user.mfaSecretEncrypted);
    const check = verifyTotpCode({
      secretBase32,
      code: trimmed,
      lastUsedStep: user.mfaLastUsedStep,
      nowMs: now.getTime(),
    });
    if (check.valid) {
      verified = true;
      matchedTotpStep = check.step;
    }
  } else {
    const recoveryHash = hashRecoveryCode(trimmed);
    const recoveryRecord = await prisma.mfaRecoveryCode.findFirst({
      where: {
        userId: user.id,
        codeHash: recoveryHash,
        usedAt: null,
      },
      select: { id: true },
    });
    if (recoveryRecord) {
      verified = true;
      usedRecoveryCodeId = recoveryRecord.id;
    }
  }

  if (!verified) {
    const nextAttempts = user.mfaFailedAttempts + 1;
    const shouldLock = nextAttempts >= SECURITY_POLICY.mfa.maxFailedAttempts;
    const lockedUntil = shouldLock
      ? new Date(now.getTime() + SECURITY_POLICY.mfa.lockoutDurationMinutes * 60_000)
      : user.mfaLockedUntil;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          mfaFailedAttempts: nextAttempts,
          mfaLockedUntil: lockedUntil,
        },
      });

      await recordAuditLog(tx, {
        actorUserId: user.id,
        action: 'MFA_VERIFY_FAILED',
        targetType: 'user',
        targetId: user.id,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { failedAttempts: nextAttempts, locked: shouldLock },
      });
    });

    throw new UnauthorizedAppError('Invalid MFA verification code.', 'INVALID_MFA_CODE');
  }

  const outcome = await prisma.$transaction(async (tx) => {
    if (usedRecoveryCodeId) {
      // Atomic single-use check prevents concurrent recovery code replay
      const consumed = await tx.mfaRecoveryCode.updateMany({
        where: { id: usedRecoveryCodeId, usedAt: null },
        data: { usedAt: now },
      });
      if (consumed.count !== 1) {
        throw new UnauthorizedAppError('Recovery code has already been used.', 'INVALID_MFA_CODE');
      }
    }

    await tx.user.update({
      where: { id: user.id },
      data: {
        mfaFailedAttempts: 0,
        mfaLockedUntil: null,
        ...(matchedTotpStep !== null ? { mfaLastUsedStep: matchedTotpStep } : {}),
      },
    });

    // Rotate session token on privilege elevation (session fixation defense)
    await tx.session.update({
      where: { id: auth.sessionId },
      data: { revokedAt: now, revokedReason: 'MFA_VERIFIED_ROTATE' },
    });

    const elevatedSession = await createDatabaseSession(tx, {
      userId: user.id,
      mfaVerified: true,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await recordAuditLog(tx, {
      actorUserId: user.id,
      action: usedRecoveryCodeId ? 'MFA_RECOVERY_USED' : 'MFA_VERIFY_SUCCESS',
      targetType: 'session',
      targetId: elevatedSession.sessionId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return elevatedSession;
  });

  return {
    rawSessionToken: outcome.rawSessionToken,
    result: {
      user: toAuthenticatedUserDto(user),
      session: buildSessionStateDto({
        sessionId: outcome.sessionId,
        role: user.role.name,
        mfaEnabled: user.mfaEnabled,
        mfaVerified: true,
        expiresAt: outcome.expiresAt,
      }),
      csrfToken: outcome.csrfToken,
    },
  };
}

export async function confirmPasswordResetToken(
  input: { token: string; newPassword: string },
  meta: RequestMeta,
): Promise<void> {
  const prisma = requireDatabase();

  await consumeRateLimit({
    key: `pwd_reset:${meta.ipAddress ?? 'unknown'}`,
    maxAttempts: SECURITY_POLICY.requestLimits.passwordChangeRateLimitMaxAttempts,
    windowSeconds: SECURITY_POLICY.requestLimits.passwordChangeRateLimitWindowSeconds,
  });

  const tokenHash = hashToken(`pwd_reset:${input.token}`);
  const now = new Date();

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!record || record.usedAt || record.expiresAt <= now) {
    throw new UnauthorizedAppError('Password reset token is invalid or expired.', 'RESET_TOKEN_INVALID');
  }

  const newHash = await hashPassword(input.newPassword);

  await prisma.$transaction(async (tx) => {
    const consumed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });

    if (consumed.count !== 1) {
      throw new UnauthorizedAppError('Password reset token is invalid or expired.', 'RESET_TOKEN_INVALID');
    }

    await tx.user.update({
      where: { id: record.userId },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
        temporaryPasswordExpiresAt: null,
        passwordChangedAt: now,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    await tx.session.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: now, revokedReason: 'PASSWORD_RESET' },
    });

    await recordAuditLog(tx, {
      actorUserId: record.userId,
      action: 'AUTH_PASSWORD_RESET_COMPLETED',
      targetType: 'user',
      targetId: record.userId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });
}
