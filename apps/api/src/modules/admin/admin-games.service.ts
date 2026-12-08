import type { Prisma } from '@prisma/client';
import type {
  AdminGameActivityOverviewDto,
  AdminPlayerGameHistoryItemDto,
  GameResultValidationStatus,
  GameSessionLifecycleStatus,
  PaginationMeta,
} from '@caseno/shared';
import { normalizeDifficultyLabel } from '@caseno/shared/gaming';
import type { PaginationQuery } from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import type { RequestActorMeta } from '../../utils/account-helpers.js';
import { ForbiddenAppError } from '../../utils/errors.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import { assertOwnedPlayer } from './admin-ownership.service.js';

function mapAdminGameHistoryRow(row: {
  id: string;
  referenceCode: string;
  playerUserId: string;
  gameId: string;
  engineKey: string;
  difficulty: string;
  status: string;
  validatedScore: number | null;
  validationStatus: string;
  durationSeconds: number | null;
  startedAt: Date;
  completedAt: Date | null;
  configVersion: number;
  engineVersion: string;
  playerUser: { username: string; displayName: string };
  game: { name: string; slug: string };
  result: {
    reportedScore: number;
    outcome: string;
    validationNotes: string | null;
    isPersonalBest: boolean;
    movesCount: number | null;
  } | null;
}): AdminPlayerGameHistoryItemDto {
  return {
    sessionId: row.id,
    referenceCode: row.referenceCode,
    playerUserId: row.playerUserId,
    playerUsername: row.playerUser.username,
    playerDisplayName: row.playerUser.displayName,
    gameId: row.gameId,
    gameName: row.game.name,
    gameSlug: row.game.slug,
    engineKey: row.engineKey,
    difficulty: normalizeDifficultyLabel(row.difficulty),
    status: row.status as GameSessionLifecycleStatus,
    score: row.validatedScore,
    reportedScore: row.result?.reportedScore ?? null,
    outcome: (row.result?.outcome as AdminPlayerGameHistoryItemDto['outcome']) ?? null,
    validationStatus: row.validationStatus as GameResultValidationStatus,
    validationNotes: row.result?.validationNotes ?? null,
    isPersonalBest: row.result?.isPersonalBest ?? false,
    durationSeconds: row.durationSeconds,
    movesCount: row.result?.movesCount ?? null,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    configVersion: row.configVersion,
    engineVersion: row.engineVersion,
  };
}

/**
 * Strictly read-only aggregate and recent game activity for an Admin's own
 * Players (verified via `user_hierarchy`).
 */
export async function getAdminGameActivity(
  actor: AuthContext,
): Promise<AdminGameActivityOverviewDto> {
  if (actor.role !== 'ADMIN') {
    throw new ForbiddenAppError('Admin access required.');
  }
  const prisma = requireDatabase();

  const childLinks = await prisma.userHierarchy.findMany({
    where: {
      parentUserId: actor.userId,
      hierarchyDepth: 2,
      childUser: { role: { name: 'PLAYER' } },
    },
    select: { childUserId: true },
  });
  const playerIds = childLinks.map((l) => l.childUserId);

  if (playerIds.length === 0) {
    return {
      counts: {
        totalSessions: 0,
        completedSessions: 0,
        activeOrPausedSessions: 0,
        validationFailures: 0,
      },
      recentlyPlayedGames: [],
      recentSessions: [],
    };
  }

  const baseWhere: Prisma.GameSessionWhereInput = {
    playerUserId: { in: playerIds },
  };

  const [
    totalSessions,
    completedSessions,
    activeOrPausedSessions,
    validationFailures,
    recentRows,
    groupedGames,
  ] = await Promise.all([
    prisma.gameSession.count({ where: baseWhere }),
    prisma.gameSession.count({ where: { ...baseWhere, status: 'COMPLETED' } }),
    prisma.gameSession.count({
      where: { ...baseWhere, status: { in: ['CREATED', 'ACTIVE', 'PAUSED'] } },
    }),
    prisma.gameSession.count({
      where: { ...baseWhere, validationStatus: { in: ['REJECTED', 'FLAGGED'] } },
    }),
    prisma.gameSession.findMany({
      where: baseWhere,
      include: {
        playerUser: { select: { username: true, displayName: true } },
        game: { select: { name: true, slug: true } },
        result: true,
      },
      orderBy: { startedAt: 'desc' },
      take: 25,
    }),
    prisma.gameSession.groupBy({
      by: ['gameId'],
      where: baseWhere,
      _count: { _all: true },
      _max: { startedAt: true },
    }),
  ]);

  const gameMetaRows = groupedGames.length
    ? await prisma.gameCatalogItem.findMany({
        where: { id: { in: groupedGames.map((g) => g.gameId) } },
        select: { id: true, name: true, slug: true },
      })
    : [];
  const gameMetaMap = new Map(gameMetaRows.map((g) => [g.id, g]));

  const recentlyPlayedGames = groupedGames
    .map((grp) => {
      const metaRow = gameMetaMap.get(grp.gameId);
      return {
        gameId: grp.gameId,
        gameName: metaRow?.name ?? 'Unknown Game',
        gameSlug: metaRow?.slug ?? grp.gameId,
        sessionCount: grp._count._all,
        lastPlayedAt: (grp._max.startedAt ?? new Date()).toISOString(),
      };
    })
    .sort((a, b) => b.lastPlayedAt.localeCompare(a.lastPlayedAt));

  return {
    counts: {
      totalSessions,
      completedSessions,
      activeOrPausedSessions,
      validationFailures,
    },
    recentlyPlayedGames,
    recentSessions: recentRows.map(mapAdminGameHistoryRow),
  };
}

/**
 * Strictly scoped Player game history under the calling Admin's hierarchy.
 */
export async function getAdminPlayerGameHistory(
  actor: AuthContext,
  playerId: string,
  query: PaginationQuery,
  meta: RequestActorMeta,
): Promise<{ items: AdminPlayerGameHistoryItemDto[]; pagination: PaginationMeta }> {
  if (actor.role !== 'ADMIN') {
    throw new ForbiddenAppError('Admin access required.');
  }
  const prisma = requireDatabase();
  await assertOwnedPlayer(prisma, actor, playerId, meta);

  const where: Prisma.GameSessionWhereInput = { playerUserId: playerId };
  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.gameSession.count({ where }),
    prisma.gameSession.findMany({
      where,
      include: {
        playerUser: { select: { username: true, displayName: true } },
        game: { select: { name: true, slug: true } },
        result: true,
      },
      orderBy: { startedAt: 'desc' },
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    items: rows.map(mapAdminGameHistoryRow),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / query.pageSize)),
    },
  };
}
