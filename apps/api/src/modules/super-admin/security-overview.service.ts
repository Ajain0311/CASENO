import { SECURITY_POLICY } from '@caseno/config';
import type { SuperAdminSecurityOverviewDto } from '@caseno/shared';
import type { AuthContext } from '../../types/express.js';
import { buildAuthMeDto, listUserSessions } from '../auth/auth.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import { toAuditLogItemDto } from './super-admin.utils.js';

export async function getSuperAdminSecurityOverview(
  auth: AuthContext,
): Promise<SuperAdminSecurityOverviewDto> {
  const prisma = requireDatabase();

  const [activeSessions, recentLoginsRaw, failedLoginsRaw] = await Promise.all([
    listUserSessions(auth),
    prisma.auditLog.findMany({
      where: {
        actorUserId: auth.userId,
        action: { in: ['AUTH_LOGIN_SUCCESS', 'MFA_VERIFY_SUCCESS', 'MFA_RECOVERY_USED'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { actorUser: { select: { username: true } } },
    }),
    prisma.auditLog.findMany({
      where: {
        action: { in: ['AUTH_LOGIN_FAILED', 'AUTH_ACCOUNT_LOCKED', 'MFA_VERIFY_FAILED'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { actorUser: { select: { username: true } } },
    }),
  ]);

  return {
    account: buildAuthMeDto(auth).user,
    activeSessions,
    recentLogins: recentLoginsRaw.map(toAuditLogItemDto),
    failedLogins: failedLoginsRaw.map(toAuditLogItemDto),
    lockoutPolicy: {
      maxFailedAttempts: SECURITY_POLICY.loginAttempts.maxFailedAttempts,
      lockoutDurationMinutes: SECURITY_POLICY.loginAttempts.lockoutDurationMinutes,
      mfaMaxFailedAttempts: SECURITY_POLICY.mfa.maxFailedAttempts,
      mfaLockoutDurationMinutes: SECURITY_POLICY.mfa.lockoutDurationMinutes,
    },
    securityPolicySummary: {
      passwordMinLength: SECURITY_POLICY.password.minLength,
      sessionExpirationSeconds: SECURITY_POLICY.session.expirationSeconds,
      sessionIdleTimeoutSeconds: SECURITY_POLICY.session.idleTimeoutSeconds,
      mfaMandatoryInProduction: SECURITY_POLICY.mfa.mandatoryForSuperAdminInProduction,
      note: 'Security policy controls are enforced at platform level and cannot be weakened via business settings.',
    },
  };
}
