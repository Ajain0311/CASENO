import { BUSINESS_SETTINGS_DEFINITIONS } from '@caseno/config';
import type { SuperAdminDashboardDto } from '@caseno/shared';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import { toAuditLogItemDto } from './super-admin.utils.js';

const SECURITY_ALERT_ACTIONS = [
  'AUTH_ACCOUNT_LOCKED',
  'AUTHZ_VIOLATION',
  'MFA_VERIFY_FAILED',
];

export async function getSuperAdminDashboard(): Promise<SuperAdminDashboardDto> {
  const prisma = requireDatabase();

  const [
    adminsTotal,
    adminsActive,
    adminsSuspended,
    playersTotal,
    playersActive,
    playersSuspended,
    recentAccountsRaw,
    recentAuditRaw,
    securityAlertsRaw,
    maintenanceSetting,
    configuredSettingsCount,
    gamesCount,
    enabledGamesCount,
  ] = await Promise.all([
    prisma.user.count({ where: { role: { name: 'ADMIN' } } }),
    prisma.user.count({ where: { role: { name: 'ADMIN' }, status: 'ACTIVE' } }),
    prisma.user.count({ where: { role: { name: 'ADMIN' }, status: 'SUSPENDED' } }),
    prisma.user.count({ where: { role: { name: 'PLAYER' } } }),
    prisma.user.count({ where: { role: { name: 'PLAYER' }, status: 'ACTIVE' } }),
    prisma.user.count({ where: { role: { name: 'PLAYER' }, status: 'SUSPENDED' } }),
    prisma.user.findMany({
      where: { role: { name: { in: ['ADMIN', 'PLAYER'] } } },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: {
        id: true,
        username: true,
        displayName: true,
        status: true,
        createdAt: true,
        role: { select: { name: true } },
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        actorUserId: true,
        action: true,
        targetType: true,
        targetId: true,
        requestId: true,
        ipAddress: true,
        createdAt: true,
        actorUser: { select: { username: true } },
      },
    }),
    prisma.auditLog.findMany({
      where: { action: { in: SECURITY_ALERT_ACTIONS } },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        createdAt: true,
      },
    }),
    prisma.systemSetting.findUnique({
      where: { key: 'general.maintenance_mode' },
      select: { value: true },
    }),
    prisma.systemSetting.count(),
    prisma.gameCatalogItem.count(),
    prisma.gameCatalogItem.count({ where: { isEnabled: true } }),
  ]);

  const maintenanceMode =
    typeof maintenanceSetting?.value === 'boolean' ? maintenanceSetting.value : false;

  return {
    counts: {
      adminsTotal,
      adminsActive,
      adminsSuspended,
      playersTotal,
      playersActive,
      playersSuspended,
    },
    recentAccounts: recentAccountsRaw.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      role: u.role.name,
      status: u.status,
      createdAt: u.createdAt.toISOString(),
    })),
    recentActivity: recentAuditRaw.map(toAuditLogItemDto),
    securityAlerts: securityAlertsRaw.map((a) => ({
      id: a.id,
      action: a.action,
      targetType: a.targetType,
      targetId: a.targetId,
      createdAt: a.createdAt.toISOString(),
      summary: `${a.action} on ${a.targetType}${a.targetId ? ` (${a.targetId})` : ''}`,
    })),
    platformStatus: {
      maintenanceMode,
      configuredSettingsCount,
      totalRegisteredSettingsCount: BUSINESS_SETTINGS_DEFINITIONS.length,
      gamesCount,
      enabledGamesCount,
    },
    virtualCoinSummary: {
      integrated: false,
      targetPhase: 5,
      notice:
        'Virtual coin ledger and wallet reconciliation statistics will appear here once Phase 5 is implemented.',
    },
  };
}
