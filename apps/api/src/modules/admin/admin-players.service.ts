import type { Prisma } from '@prisma/client';
import { SECURITY_POLICY } from '@caseno/config';
import type {
  AdminPlayerDetailDto,
  AdminPlayerSummaryDto,
  AuditLogItemDto,
  CreatePlayerResultDto,
  PaginationMeta,
  ResetPlayerPasswordResultDto,
} from '@caseno/shared';
import type {
  CreatePlayerInput,
  ListAdminPlayersQuery,
  PaginationQuery,
  ResetPlayerPasswordInput,
  UpdatePlayerProfileInput,
} from '@caseno/validation';
import { hashPassword } from '../../security/password.js';
import type { AuthContext } from '../../types/express.js';
import {
  computeEffectivePlayerStatus,
  generateSecureTemporaryPassword,
  toAuditLogItemDto,
  type RequestActorMeta,
} from '../../utils/account-helpers.js';
import {
  ConflictAppError,
  ForbiddenAppError,
  ServiceUnavailableAppError,
  ValidationAppError,
} from '../../utils/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import {
  requireDatabase,
  validateHierarchyAssignment,
} from '../hierarchy/hierarchy.service.js';
import { assertOwnedPlayer } from './admin-ownership.service.js';
import { getAdminEffectiveSettings } from './admin-settings.service.js';
import { ensureUserWallet } from '../coins/coin-wallet.service.js';

export async function listAdminPlayers(
  actor: AuthContext,
  query: ListAdminPlayersQuery,
): Promise<{ items: AdminPlayerSummaryDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();

  const childFilter: Prisma.UserWhereInput = {
    role: { name: 'PLAYER' },
  };

  if (query.status) {
    childFilter.status = query.status;
  }

  if (query.effectiveStatus) {
    if (query.effectiveStatus === 'SUSPENDED_BY_ADMIN') {
      if (actor.status === 'ACTIVE') {
        return {
          items: [],
          pagination: {
            page: query.page,
            pageSize: query.pageSize,
            totalItems: 0,
            totalPages: 1,
          },
        };
      }
      childFilter.status = 'ACTIVE';
    } else {
      childFilter.status = query.effectiveStatus;
    }
  }

  if (query.dateFrom || query.dateTo) {
    childFilter.createdAt = {
      ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
      ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
    };
  }

  if (query.search) {
    childFilter.OR = [
      { username: { contains: query.search, mode: 'insensitive' } },
      { displayName: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
      { mobileNumber: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const where: Prisma.UserHierarchyWhereInput = {
    parentUserId: actor.userId,
    hierarchyDepth: 2,
    childUser: childFilter,
  };

  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.userHierarchy.count({ where }),
    prisma.userHierarchy.findMany({
      where,
      skip,
      take: query.pageSize,
      orderBy: {
        childUser: {
          [query.sortBy]: query.sortDir,
        },
      },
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
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));

  return {
    items: rows.map(({ childUser }) => ({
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
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function createAdminPlayer(
  actor: AuthContext,
  input: CreatePlayerInput,
  meta: RequestActorMeta,
): Promise<CreatePlayerResultDto> {
  const prisma = requireDatabase();
  const settings = await getAdminEffectiveSettings();

  if (settings.maintenanceMode) {
    throw new ServiceUnavailableAppError(
      'Player creation is unavailable while platform maintenance mode is active.',
      'MAINTENANCE_MODE',
    );
  }

  if (!settings.creationEnabled) {
    throw new ForbiddenAppError(
      'Player creation is currently disabled by platform settings.',
      'PLAYER_CREATION_DISABLED',
    );
  }

  const normalizedUsername = input.username.trim().toLowerCase();
  if (
    normalizedUsername.length < settings.minUsernameLength ||
    normalizedUsername.length > settings.maxUsernameLength
  ) {
    throw new ValidationAppError(
      `Username length must be between ${settings.minUsernameLength} and ${settings.maxUsernameLength} characters.`,
    );
  }

  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;
  const plainTemporaryPassword = input.generateTemporaryPassword
    ? generateSecureTemporaryPassword(16)
    : (input.temporaryPassword ?? '');

  const passwordHash = await hashPassword(plainTemporaryPassword);
  const now = new Date();
  const temporaryPasswordExpiresAt = new Date(
    now.getTime() + SECURITY_POLICY.password.temporaryPasswordExpiryHours * 3600 * 1000,
  );
  const initialStatus = input.status ?? settings.defaultPlayerStatus;

  const created = await prisma.$transaction(async (tx) => {
    // Row-level lock on parent Admin prevents concurrent requests from exceeding max_players_per_admin
    await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${actor.userId}::uuid FOR UPDATE`;

    const currentAdmin = await tx.user.findUniqueOrThrow({
      where: { id: actor.userId },
      select: { status: true },
    });
    if (currentAdmin.status !== 'ACTIVE') {
      throw new ForbiddenAppError('Your administrator account is not active.');
    }

    const assignedCount = await tx.userHierarchy.count({
      where: { parentUserId: actor.userId, hierarchyDepth: 2 },
    });
    if (assignedCount >= settings.maxPlayersPerAdmin) {
      throw new ConflictAppError(
        `Maximum Player capacity (${settings.maxPlayersPerAdmin}) reached for this Admin.`,
        'PLAYER_LIMIT_REACHED',
      );
    }

    const existingUsername = await tx.user.findUnique({
      where: { username: normalizedUsername },
      select: { id: true },
    });
    if (existingUsername) {
      throw new ConflictAppError('Username is already in use.', 'USERNAME_TAKEN');
    }

    if (normalizedEmail) {
      const existingEmail = await tx.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });
      if (existingEmail) {
        throw new ConflictAppError('Email address is already in use.', 'EMAIL_TAKEN');
      }
    }

    const playerRole = await tx.role.findUniqueOrThrow({
      where: { name: 'PLAYER' },
    });

    const hierarchy = await validateHierarchyAssignment(tx, {
      actorRole: actor.role,
      actorUserId: actor.userId,
      targetChildRole: 'PLAYER',
    });

    const player = await tx.user.create({
      data: {
        username: normalizedUsername,
        displayName: input.displayName.trim(),
        email: normalizedEmail,
        mobileNumber: input.mobileNumber ?? null,
        adminNotes: input.adminNotes ?? null,
        passwordHash,
        status: initialStatus,
        roleId: playerRole.id,
        mustChangePassword: true,
        temporaryPasswordExpiresAt,
      },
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
    });

    await tx.userHierarchy.create({
      data: {
        parentUserId: hierarchy.parentUserId,
        childUserId: player.id,
        hierarchyDepth: hierarchy.hierarchyDepth,
      },
    });

    await ensureUserWallet(tx, player.id, 'PLAYER');

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'PLAYER_CREATED',
      targetType: 'user',
      targetId: player.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        username: player.username,
        status: player.status,
        generatedPassword: input.generateTemporaryPassword,
      },
    });

    return player;
  }, { timeout: 15_000 });

  return {
    player: {
      id: created.id,
      username: created.username,
      displayName: created.displayName,
      email: created.email,
      mobileNumber: created.mobileNumber,
      status: created.status,
      effectiveStatus: computeEffectivePlayerStatus(created.status, actor.status),
      mustChangePassword: created.mustChangePassword,
      lastLoginAt: null,
      createdAt: created.createdAt.toISOString(),
    },
    generatedTemporaryPassword: input.generateTemporaryPassword
      ? plainTemporaryPassword
      : null,
  };
}

export async function getAdminPlayerDetail(
  actor: AuthContext,
  playerId: string,
  meta: RequestActorMeta,
): Promise<AdminPlayerDetailDto> {
  const prisma = requireDatabase();
  const { player, parentStatus } = await assertOwnedPlayer(
    prisma,
    actor,
    playerId,
    meta,
  );

  const now = new Date();
  const [activeSessionsCount, recentAuditRaw] = await Promise.all([
    prisma.session.count({
      where: {
        userId: player.id,
        revokedAt: null,
        expiresAt: { gt: now },
      },
    }),
    prisma.auditLog.findMany({
      where: {
        OR: [
          { targetId: player.id, actorUserId: actor.userId },
          { actorUserId: player.id },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { actorUser: { select: { username: true } } },
    }),
  ]);

  return {
    id: player.id,
    username: player.username,
    displayName: player.displayName,
    email: player.email,
    mobileNumber: player.mobileNumber,
    adminNotes: player.adminNotes,
    status: player.status,
    effectiveStatus: computeEffectivePlayerStatus(player.status, parentStatus),
    mustChangePassword: player.mustChangePassword,
    suspendedAt: player.suspendedAt ? player.suspendedAt.toISOString() : null,
    suspendedReason: player.suspendedReason,
    activeSessionsCount,
    lastLoginAt: player.lastLoginAt ? player.lastLoginAt.toISOString() : null,
    createdAt: player.createdAt.toISOString(),
    recentAuditLogs: recentAuditRaw.map(toAuditLogItemDto),
    virtualCoinSummary: {
      integrated: false,
      targetPhase: 5,
      notice:
        'Virtual coin balance, allocation history, and return history will integrate in Phases 5–6.',
    },
    gameHistorySummary: {
      integrated: false,
      targetPhase: 8,
      notice: 'Free-play game session history will integrate in Phase 8.',
    },
  };
}

export async function updateAdminPlayerProfile(
  actor: AuthContext,
  playerId: string,
  input: UpdatePlayerProfileInput,
  meta: RequestActorMeta,
): Promise<AdminPlayerDetailDto> {
  const prisma = requireDatabase();
  const { player } = await assertOwnedPlayer(prisma, actor, playerId, meta);
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;

  await prisma.$transaction(async (tx) => {
    if (normalizedEmail && normalizedEmail !== player.email) {
      const emailTaken = await tx.user.findFirst({
        where: { email: normalizedEmail, id: { not: playerId } },
        select: { id: true },
      });
      if (emailTaken) {
        throw new ConflictAppError('Email address is already in use.', 'EMAIL_TAKEN');
      }
    }

    await tx.user.update({
      where: { id: playerId },
      data: {
        displayName: input.displayName.trim(),
        email: normalizedEmail,
        mobileNumber: input.mobileNumber ?? null,
        adminNotes: input.adminNotes ?? null,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'PLAYER_PROFILE_UPDATED',
      targetType: 'user',
      targetId: playerId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        updatedFields: ['displayName', 'email', 'mobileNumber', 'adminNotes'],
      },
    });
  });

  return getAdminPlayerDetail(actor, playerId, meta);
}

export async function suspendAdminPlayer(
  actor: AuthContext,
  playerId: string,
  reason: string,
  meta: RequestActorMeta,
): Promise<AdminPlayerDetailDto> {
  const prisma = requireDatabase();
  await assertOwnedPlayer(prisma, actor, playerId, meta);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: playerId },
      data: {
        status: 'SUSPENDED',
        suspendedAt: now,
        suspendedReason: reason.trim(),
        suspendedByUserId: actor.userId,
      },
    });

    const revoked = await tx.session.updateMany({
      where: { userId: playerId, revokedAt: null },
      data: { revokedAt: now, revokedReason: 'PLAYER_SUSPENDED' },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'PLAYER_SUSPENDED',
      targetType: 'user',
      targetId: playerId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        reason: reason.trim(),
        revokedSessionsCount: revoked.count,
      },
    });
  });

  return getAdminPlayerDetail(actor, playerId, meta);
}

export async function activateAdminPlayer(
  actor: AuthContext,
  playerId: string,
  meta: RequestActorMeta,
): Promise<AdminPlayerDetailDto> {
  const prisma = requireDatabase();
  await assertOwnedPlayer(prisma, actor, playerId, meta);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: playerId },
      data: {
        status: 'ACTIVE',
        suspendedAt: null,
        suspendedReason: null,
        suspendedByUserId: null,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'PLAYER_ACTIVATED',
      targetType: 'user',
      targetId: playerId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });

  return getAdminPlayerDetail(actor, playerId, meta);
}

export async function resetAdminPlayerPassword(
  actor: AuthContext,
  playerId: string,
  input: ResetPlayerPasswordInput,
  meta: RequestActorMeta,
): Promise<ResetPlayerPasswordResultDto> {
  const prisma = requireDatabase();
  await assertOwnedPlayer(prisma, actor, playerId, meta);

  const plainTemporaryPassword = input.generateTemporaryPassword
    ? generateSecureTemporaryPassword(16)
    : (input.temporaryPassword ?? '');

  const passwordHash = await hashPassword(plainTemporaryPassword);
  const now = new Date();
  const temporaryPasswordExpiresAt = new Date(
    now.getTime() + SECURITY_POLICY.password.temporaryPasswordExpiryHours * 3600 * 1000,
  );

  const revokedSessionsCount = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: playerId },
      data: {
        passwordHash,
        mustChangePassword: true,
        temporaryPasswordExpiresAt,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    const revoked = await tx.session.updateMany({
      where: { userId: playerId, revokedAt: null },
      data: { revokedAt: now, revokedReason: 'PLAYER_PASSWORD_RESET' },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'PLAYER_PASSWORD_RESET',
      targetType: 'user',
      targetId: playerId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        generatedPassword: input.generateTemporaryPassword,
        revokedSessionsCount: revoked.count,
      },
    });

    return revoked.count;
  });

  return {
    playerId,
    generatedTemporaryPassword: input.generateTemporaryPassword
      ? plainTemporaryPassword
      : null,
    revokedSessionsCount,
  };
}

export async function revokeAdminPlayerSessions(
  actor: AuthContext,
  playerId: string,
  meta: RequestActorMeta,
): Promise<{ revokedCount: number }> {
  const prisma = requireDatabase();
  await assertOwnedPlayer(prisma, actor, playerId, meta);
  const now = new Date();

  const revokedCount = await prisma.$transaction(async (tx) => {
    const revoked = await tx.session.updateMany({
      where: { userId: playerId, revokedAt: null },
      data: { revokedAt: now, revokedReason: 'ADMIN_REVOKED' },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'PLAYER_SESSIONS_REVOKED',
      targetType: 'user',
      targetId: playerId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { revokedSessionsCount: revoked.count },
    });

    return revoked.count;
  });

  return { revokedCount };
}

export async function getAdminPlayerActivity(
  actor: AuthContext,
  playerId: string,
  query: PaginationQuery,
  meta: RequestActorMeta,
): Promise<{ items: AuditLogItemDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();
  await assertOwnedPlayer(prisma, actor, playerId, meta);

  const where: Prisma.AuditLogWhereInput = {
    OR: [
      { targetId: playerId, actorUserId: actor.userId },
      { actorUserId: playerId },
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
