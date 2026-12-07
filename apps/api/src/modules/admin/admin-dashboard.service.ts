import type { Prisma } from '@prisma/client';
import type {
  AdminDashboardDto,
  AdminProfileDto,
  AuditLogItemDto,
  PaginationMeta,
} from '@caseno/shared';
import type {
  ListAdminActivityQuery,
  UpdateOwnAdminProfileInput,
} from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import {
  computeEffectivePlayerStatus,
  toAuditLogItemDto,
  type RequestActorMeta,
} from '../../utils/account-helpers.js';
import { ConflictAppError } from '../../utils/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import { getAdminEffectiveSettings } from './admin-settings.service.js';

const SECURITY_ACTIONS = [
  'AUTH_LOGIN_SUCCESS',
  'AUTH_LOGIN_FAILED',
  'AUTH_LOGOUT',
  'AUTH_PASSWORD_CHANGED',
  'AUTH_SESSION_REVOKED',
  'AUTH_ACCOUNT_LOCKED',
];

const PLAYER_LIFECYCLE_ACTIONS = [
  'PLAYER_CREATED',
  'PLAYER_PROFILE_UPDATED',
  'PLAYER_SUSPENDED',
  'PLAYER_ACTIVATED',
  'PLAYER_PASSWORD_RESET',
  'PLAYER_SESSIONS_REVOKED',
];

export async function getAdminDashboard(
  actor: AuthContext,
): Promise<AdminDashboardDto> {
  const prisma = requireDatabase();
  const settings = await getAdminEffectiveSettings();

  const [
    playersTotal,
    playersActive,
    playersSuspended,
    recentLinks,
    parentLink,
    ownedPlayerIdsRaw,
  ] = await Promise.all([
    prisma.userHierarchy.count({
      where: {
        parentUserId: actor.userId,
        hierarchyDepth: 2,
        childUser: { role: { name: 'PLAYER' } },
      },
    }),
    prisma.userHierarchy.count({
      where: {
        parentUserId: actor.userId,
        hierarchyDepth: 2,
        childUser: { role: { name: 'PLAYER' }, status: 'ACTIVE' },
      },
    }),
    prisma.userHierarchy.count({
      where: {
        parentUserId: actor.userId,
        hierarchyDepth: 2,
        childUser: { role: { name: 'PLAYER' }, status: 'SUSPENDED' },
      },
    }),
    prisma.userHierarchy.findMany({
      where: { parentUserId: actor.userId, hierarchyDepth: 2 },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        childUser: {
          select: {
            id: true,
            username: true,
            displayName: true,
            email: true,
            mobileNumber: true,
            status: true,
            mustChangePassword: true,
            lastLoginAt: true,
            createdAt: true,
          },
        },
      },
    }),
    prisma.userHierarchy.findUnique({
      where: { childUserId: actor.userId },
      select: {
        parentUser: {
          select: { username: true, displayName: true },
        },
      },
    }),
    prisma.userHierarchy.findMany({
      where: { parentUserId: actor.userId, hierarchyDepth: 2 },
      select: { childUserId: true },
    }),
  ]);

  const ownedPlayerIds = ownedPlayerIdsRaw.map((r) => r.childUserId);

  const [recentPlayerActivityRaw, recentSecurityActivityRaw] = await Promise.all([
    ownedPlayerIds.length > 0
      ? prisma.auditLog.findMany({
          where: {
            action: { in: PLAYER_LIFECYCLE_ACTIONS },
            actorUserId: actor.userId,
            targetId: { in: ownedPlayerIds },
          },
          orderBy: { createdAt: 'desc' },
          take: 8,
          include: { actorUser: { select: { username: true } } },
        })
      : Promise.resolve([]),
    prisma.auditLog.findMany({
      where: {
        action: { in: SECURITY_ACTIONS },
        OR: [
          { actorUserId: actor.userId },
          ...(ownedPlayerIds.length > 0
            ? [{ actorUserId: { in: ownedPlayerIds } }]
            : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: { actorUser: { select: { username: true } } },
    }),
  ]);

  const remainingCapacity = Math.max(0, settings.maxPlayersPerAdmin - playersTotal);

  return {
    counts: {
      playersTotal,
      playersActive,
      playersSuspended,
      maxPlayersPerAdmin: settings.maxPlayersPerAdmin,
      remainingCapacity,
      creationEnabled: settings.creationEnabled && !settings.maintenanceMode,
      maintenanceMode: settings.maintenanceMode,
    },
    recentPlayers: recentLinks.map(({ childUser }) => ({
      id: childUser.id,
      username: childUser.username,
      displayName: childUser.displayName,
      email: childUser.email,
      mobileNumber: childUser.mobileNumber,
      status: childUser.status,
      effectiveStatus: computeEffectivePlayerStatus(childUser.status, actor.status),
      mustChangePassword: childUser.mustChangePassword,
      lastLoginAt: childUser.lastLoginAt ? childUser.lastLoginAt.toISOString() : null,
      createdAt: childUser.createdAt.toISOString(),
    })),
    recentPlayerActivity: recentPlayerActivityRaw.map(toAuditLogItemDto),
    recentSecurityActivity: recentSecurityActivityRaw.map(toAuditLogItemDto),
    adminAccount: {
      id: actor.userId,
      username: actor.username,
      displayName: actor.displayName,
      status: actor.status,
      lastLoginAt: actor.lastLoginAt ? actor.lastLoginAt.toISOString() : null,
      createdAt: actor.createdAt.toISOString(),
    },
    parentSuperAdmin: parentLink?.parentUser ?? null,
    virtualCoinSummary: {
      integrated: false,
      targetPhase: 5,
      notice:
        'Virtual coin balance, allocations, returns, and return requests will appear once Phases 5–6 are implemented.',
    },
  };
}

export async function getAdminProfile(actor: AuthContext): Promise<AdminProfileDto> {
  const prisma = requireDatabase();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: actor.userId },
    select: {
      id: true,
      username: true,
      displayName: true,
      email: true,
      mobileNumber: true,
      status: true,
      mustChangePassword: true,
      lastLoginAt: true,
      createdAt: true,
      role: { select: { name: true } },
      parentLink: {
        select: {
          parentUser: { select: { username: true, displayName: true } },
        },
      },
    },
  });

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    mobileNumber: user.mobileNumber,
    role: user.role.name,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    parentSuperAdmin: user.parentLink?.parentUser ?? null,
  };
}

export async function updateOwnAdminProfile(
  actor: AuthContext,
  input: UpdateOwnAdminProfileInput,
  meta: RequestActorMeta,
): Promise<AdminProfileDto> {
  const prisma = requireDatabase();
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;

  await prisma.$transaction(async (tx) => {
    if (normalizedEmail && normalizedEmail !== actor.email) {
      const taken = await tx.user.findFirst({
        where: { email: normalizedEmail, id: { not: actor.userId } },
        select: { id: true },
      });
      if (taken) {
        throw new ConflictAppError('Email address is already in use.', 'EMAIL_TAKEN');
      }
    }

    await tx.user.update({
      where: { id: actor.userId },
      data: {
        displayName: input.displayName.trim(),
        email: normalizedEmail,
        mobileNumber: input.mobileNumber ?? null,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ADMIN_OWN_PROFILE_UPDATED',
      targetType: 'user',
      targetId: actor.userId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { updatedFields: ['displayName', 'email', 'mobileNumber'] },
    });
  });

  return getAdminProfile(actor);
}

export async function listAdminActivity(
  actor: AuthContext,
  query: ListAdminActivityQuery,
): Promise<{ items: AuditLogItemDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();

  const ownedPlayerIdsRaw = await prisma.userHierarchy.findMany({
    where: { parentUserId: actor.userId, hierarchyDepth: 2 },
    select: { childUserId: true },
  });
  const ownedPlayerIds = ownedPlayerIdsRaw.map((r) => r.childUserId);

  const scopeFilter: Prisma.AuditLogWhereInput = {
    OR: [
      // Admin's own actions & security events (excluding unrelated Super Admin system mutations)
      {
        actorUserId: actor.userId,
        action: {
          in: [...PLAYER_LIFECYCLE_ACTIONS, ...SECURITY_ACTIONS, 'ADMIN_OWN_PROFILE_UPDATED'],
        },
      },
      ...(ownedPlayerIds.length > 0
        ? [
            {
              actorUserId: { in: ownedPlayerIds },
              action: { in: SECURITY_ACTIONS },
            },
          ]
        : []),
    ],
  };

  const where: Prisma.AuditLogWhereInput = {
    AND: [
      scopeFilter,
      ...(query.action
        ? [{ action: { contains: query.action, mode: 'insensitive' as const } }]
        : []),
      ...(query.dateFrom || query.dateTo
        ? [
            {
              createdAt: {
                ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
                ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
              },
            },
          ]
        : []),
    ],
  };

  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
      include: { actorUser: { select: { username: true } } },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));

  return {
    items: rows.map(toAuditLogItemDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}
