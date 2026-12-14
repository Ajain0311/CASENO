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
    roles,
    userGroups,
    recentAccountsRaw,
    recentAuditRaw,
    securityAlertsRaw,
    maintenanceSetting,
    configuredSettingsCount,
    gameGroups,
  ] = await Promise.all([
    prisma.role.findMany({
      where: { name: { in: ['ADMIN', 'PLAYER'] } },
      select: { id: true, name: true },
    }),
    prisma.user.groupBy({
      by: ['roleId', 'status'],
      _count: { _all: true },
    }),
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
    prisma.gameCatalogItem.groupBy({
      by: ['isEnabled'],
      _count: { _all: true },
    }),
  ]);

  const roleIdByName = new Map(roles.map((r) => [r.name, r.id]));
  const adminRoleId = roleIdByName.get('ADMIN');
  const playerRoleId = roleIdByName.get('PLAYER');
  let adminsTotal = 0;
  let adminsActive = 0;
  let adminsSuspended = 0;
  let playersTotal = 0;
  let playersActive = 0;
  let playersSuspended = 0;
  for (const g of userGroups) {
    if (g.roleId === adminRoleId) {
      adminsTotal += g._count._all;
      if (g.status === 'ACTIVE') adminsActive += g._count._all;
      if (g.status === 'SUSPENDED') adminsSuspended += g._count._all;
    } else if (g.roleId === playerRoleId) {
      playersTotal += g._count._all;
      if (g.status === 'ACTIVE') playersActive += g._count._all;
      if (g.status === 'SUSPENDED') playersSuspended += g._count._all;
    }
  }

  let gamesCount = 0;
  let enabledGamesCount = 0;
  for (const g of gameGroups) {
    gamesCount += g._count._all;
    if (g.isEnabled) enabledGamesCount += g._count._all;
  }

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
  };
}
