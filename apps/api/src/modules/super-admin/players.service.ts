import type { Prisma } from '@prisma/client';
import type {
  GlobalPlayerDetailDto,
  GlobalPlayerSummaryDto,
  PaginationMeta,
} from '@caseno/shared';
import type { ListPlayersQuery } from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import { NotFoundAppError } from '../../utils/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import {
  computeEffectivePlayerStatus,
  toAuditLogItemDto,
  type RequestActorMeta,
} from './super-admin.utils.js';

export async function listGlobalPlayers(
  query: ListPlayersQuery,
): Promise<{ items: GlobalPlayerSummaryDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();

  const where: Prisma.UserWhereInput = {
    role: { name: 'PLAYER' },
  };

  if (query.status) {
    where.status = query.status;
  }

  if (query.parentAdminId) {
    where.parentLink = {
      parentUserId: query.parentAdminId,
    };
  }

  if (query.search) {
    where.OR = [
      { username: { contains: query.search, mode: 'insensitive' } },
      { displayName: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
      { mobileNumber: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const orderBy: Prisma.UserOrderByWithRelationInput = {
    [query.sortBy]: query.sortDir,
  };

  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy,
      skip,
      take: query.pageSize,
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        mobileNumber: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        parentLink: {
          select: {
            parentUser: {
              select: {
                id: true,
                username: true,
                displayName: true,
                status: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));

  return {
    items: rows.map((row) => {
      const parent = row.parentLink?.parentUser ?? null;
      return {
        id: row.id,
        username: row.username,
        displayName: row.displayName,
        email: row.email,
        mobileNumber: row.mobileNumber,
        status: row.status,
        effectiveStatus: computeEffectivePlayerStatus(row.status, parent?.status),
        parentAdmin: parent
          ? {
              id: parent.id,
              username: parent.username,
              displayName: parent.displayName,
              status: parent.status,
            }
          : null,
        lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      };
    }),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function getGlobalPlayerDetail(
  playerId: string,
): Promise<GlobalPlayerDetailDto> {
  const prisma = requireDatabase();
  const now = new Date();

  const player = await prisma.user.findFirst({
    where: { id: playerId, role: { name: 'PLAYER' } },
    select: {
      id: true,
      username: true,
      displayName: true,
      email: true,
      mobileNumber: true,
      adminNotes: true,
      status: true,
      suspendedAt: true,
      suspendedReason: true,
      lastLoginAt: true,
      createdAt: true,
      parentLink: {
        select: {
          parentUser: {
            select: {
              id: true,
              username: true,
              displayName: true,
              status: true,
            },
          },
        },
      },
    },
  });

  if (!player) {
    throw new NotFoundAppError('Player account not found.');
  }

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
        OR: [{ actorUserId: player.id }, { targetId: player.id }],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { actorUser: { select: { username: true } } },
    }),
  ]);

  const parent = player.parentLink?.parentUser ?? null;

  return {
    id: player.id,
    username: player.username,
    displayName: player.displayName,
    email: player.email,
    mobileNumber: player.mobileNumber,
    adminNotes: player.adminNotes,
    status: player.status,
    effectiveStatus: computeEffectivePlayerStatus(player.status, parent?.status),
    suspendedAt: player.suspendedAt ? player.suspendedAt.toISOString() : null,
    suspendedReason: player.suspendedReason,
    parentAdmin: parent
      ? {
          id: parent.id,
          username: parent.username,
          displayName: parent.displayName,
          status: parent.status,
        }
      : null,
    activeSessionsCount,
    lastLoginAt: player.lastLoginAt ? player.lastLoginAt.toISOString() : null,
    createdAt: player.createdAt.toISOString(),
    recentAuditLogs: recentAuditRaw.map(toAuditLogItemDto),
    virtualCoinWallet: {
      integrated: false,
      targetPhase: 5,
      notice: 'Player virtual coin wallet and ledger entries will integrate in Phase 5.',
    },
  };
}

export async function suspendPlayerAccount(
  actor: AuthContext,
  playerId: string,
  reason: string,
  meta: RequestActorMeta,
): Promise<GlobalPlayerDetailDto> {
  const prisma = requireDatabase();
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const player = await tx.user.findFirst({
      where: { id: playerId, role: { name: 'PLAYER' } },
      select: { id: true },
    });
    if (!player) {
      throw new NotFoundAppError('Player account not found.');
    }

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

  return getGlobalPlayerDetail(playerId);
}

export async function activatePlayerAccount(
  actor: AuthContext,
  playerId: string,
  meta: RequestActorMeta,
): Promise<GlobalPlayerDetailDto> {
  const prisma = requireDatabase();

  await prisma.$transaction(async (tx) => {
    const player = await tx.user.findFirst({
      where: { id: playerId, role: { name: 'PLAYER' } },
      select: { id: true },
    });
    if (!player) {
      throw new NotFoundAppError('Player account not found.');
    }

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

  return getGlobalPlayerDetail(playerId);
}

export async function revokeAllPlayerSessions(
  actor: AuthContext,
  playerId: string,
  meta: RequestActorMeta,
): Promise<{ revokedCount: number }> {
  const prisma = requireDatabase();
  const now = new Date();

  const revokedCount = await prisma.$transaction(async (tx) => {
    const player = await tx.user.findFirst({
      where: { id: playerId, role: { name: 'PLAYER' } },
      select: { id: true },
    });
    if (!player) {
      throw new NotFoundAppError('Player account not found.');
    }

    const revoked = await tx.session.updateMany({
      where: { userId: playerId, revokedAt: null },
      data: { revokedAt: now, revokedReason: 'SUPER_ADMIN_REVOKED' },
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
