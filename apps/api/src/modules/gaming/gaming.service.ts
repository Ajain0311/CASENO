import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { getSettingDefinition } from '@caseno/config';
import type {
  GameResultDto,
  GameResultValidationStatus,
  GameSessionCompletionResponseDto,
  GameSessionDto,
  GameSessionLifecycleStatus,
  PaginationMeta,
  PlayerAchievementItemDto,
  PlayerAchievementsOverviewDto,
  PlayerAchievementUnlockSummaryDto,
  PlayerGameHistoryItemDto,
  PlayerGameStatsDto,
} from '@caseno/shared';
import {
  ALLOWED_GAME_SESSION_TRANSITIONS,
  buildEngineInitPayload,
  getRegisteredGameEngine,
  isRegisteredGameEngine,
  normalizeDifficultyLabel,
  resolveEffectiveEngineConfig,
  validateAndScoreSession,
  type CanonicalDifficulty,
  type GameEngineId,
  type GameSessionStatus,
  type OceanHunterConfig,
} from '@caseno/shared/gaming';
import {
  type CompleteGameSessionInput,
  type ListPlayerGameHistoryQuery,
  type StartGameSessionInput,
} from '@caseno/validation';
import { resolveCompletionSchema } from './engine-schemas.js';
import type { AuthContext } from '../../types/express.js';
import type { RequestActorMeta } from '../../utils/account-helpers.js';
import {
  AppError,
  ConflictAppError,
  ForbiddenAppError,
  NotFoundAppError,
  ValidationAppError,
} from '../../utils/errors.js';
import { recordAuditLog, recordAuditLogBestEffort } from '../audit/audit.service.js';
import {
  executeDoubleEntryMovementInTx,
  releaseWalletReservationInTx,
  reserveWalletBalanceInTx,
} from '../coins/coin-ledger.engine.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function makeSessionReferenceCode(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rnd = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `GS-${stamp}-${rnd}`;
}

async function readGamingPolicySettings(prisma: ReturnType<typeof requireDatabase>) {
  const keys = [
    'general.maintenance_mode',
    'game.lobby_enabled',
    'game.engine_enabled',
    'game.default_difficulty',
    'game.max_session_duration_minutes',
    'game.max_active_sessions_per_player',
    'game.history_enabled',
    'game.achievements_enabled',
  ];
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: keys } },
    select: { key: true, value: true },
  });
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const readBool = (key: string, fallback: boolean): boolean => {
    const val = map.get(key);
    if (typeof val === 'boolean') return val;
    const def = getSettingDefinition(key)?.defaultValue;
    return typeof def === 'boolean' ? def : fallback;
  };
  const readInt = (key: string, fallback: number): number => {
    const val = map.get(key);
    if (typeof val === 'number' && Number.isInteger(val)) return val;
    const def = getSettingDefinition(key)?.defaultValue;
    return typeof def === 'number' ? Math.trunc(def) : fallback;
  };
  const readString = (key: string, fallback: string): string => {
    const val = map.get(key);
    if (typeof val === 'string') return val;
    const def = getSettingDefinition(key)?.defaultValue;
    return typeof def === 'string' ? def : fallback;
  };

  return {
    maintenanceMode: readBool('general.maintenance_mode', false),
    lobbyEnabled: readBool('game.lobby_enabled', true),
    engineEnabled: readBool('game.engine_enabled', true),
    defaultDifficulty: normalizeDifficultyLabel(readString('game.default_difficulty', 'medium')),
    maxDurationMinutes: readInt('game.max_session_duration_minutes', 60),
    maxActiveSessions: readInt('game.max_active_sessions_per_player', 2),
    historyEnabled: readBool('game.history_enabled', true),
    achievementsEnabled: readBool('game.achievements_enabled', true),
  };
}

function toGameSessionDto(row: {
  id: string;
  referenceCode: string;
  playerUserId: string;
  gameId: string;
  configVersion: number;
  engineKey: string;
  engineVersion: string;
  difficulty: string;
  gameMode?: string;
  entryFee?: bigint;
  targetScore?: number;
  payoutAmount?: bigint;
  settlementStatus?: string;
  status: string;
  configSnapshot: Prisma.JsonValue;
  initSeed: string;
  initPayload: Prisma.JsonValue;
  maxDurationMinutes: number;
  startedAt: Date;
  pausedAt: Date | null;
  expiresAt: Date;
  completedAt: Date | null;
  completionReason: string | null;
  durationSeconds: number | null;
  validatedScore: number | null;
  validationStatus: string;
  createdAt: Date;
  game: { name: string; slug: string };
}): GameSessionDto {
  return {
    id: row.id,
    referenceCode: row.referenceCode,
    playerUserId: row.playerUserId,
    gameId: row.gameId,
    gameName: row.game.name,
    gameSlug: row.game.slug,
    engineKey: row.engineKey,
    engineVersion: row.engineVersion,
    configVersion: row.configVersion,
    difficulty: normalizeDifficultyLabel(row.difficulty),
    gameMode: row.gameMode === 'COMPETITIVE' ? 'COMPETITIVE' : 'FREE_PRACTICE',
    entryFee: Number(row.entryFee ?? 0n),
    targetScore: row.targetScore ?? 1000,
    payoutAmount: Number(row.payoutAmount ?? 0n),
    settlementStatus: row.settlementStatus ?? 'NONE',
    status: row.status as GameSessionLifecycleStatus,
    configSnapshot:
      row.configSnapshot && typeof row.configSnapshot === 'object' && !Array.isArray(row.configSnapshot)
        ? (row.configSnapshot as Record<string, unknown>)
        : {},
    initSeed: row.initSeed,
    initPayload:
      row.initPayload && typeof row.initPayload === 'object' && !Array.isArray(row.initPayload)
        ? (row.initPayload as Record<string, unknown>)
        : {},
    maxDurationMinutes: row.maxDurationMinutes,
    startedAt: row.startedAt.toISOString(),
    pausedAt: row.pausedAt ? row.pausedAt.toISOString() : null,
    expiresAt: row.expiresAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    completionReason: row.completionReason,
    durationSeconds: row.durationSeconds,
    validatedScore: row.validatedScore,
    validationStatus: row.validationStatus as GameResultValidationStatus,
    createdAt: row.createdAt.toISOString(),
  };
}

export function readCompetitiveSettings(
  configObj: Record<string, unknown>,
  entryFeeOptionIndex?: number,
) {
  const gameMode: 'FREE_PRACTICE' | 'COMPETITIVE' =
    configObj.gameMode === 'COMPETITIVE' ? 'COMPETITIVE' : 'FREE_PRACTICE';

  const rawOptions = Array.isArray(configObj.entryFeeOptions)
    ? configObj.entryFeeOptions.filter((v): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0)
    : [];
  const entryFeeOptions = rawOptions.length === 4 ? rawOptions : [10, 20, 50, 100];
  const defaultEntryFee =
    typeof configObj.defaultEntryFee === 'number' && entryFeeOptions.includes(configObj.defaultEntryFee)
      ? configObj.defaultEntryFee
      : typeof configObj.entryFee === 'number' && entryFeeOptions.includes(configObj.entryFee)
        ? configObj.entryFee
        : entryFeeOptions[2]!;

  let entryFee = defaultEntryFee;
  if (entryFeeOptionIndex !== undefined) {
    if (!Number.isInteger(entryFeeOptionIndex) || entryFeeOptionIndex < 0 || entryFeeOptionIndex >= entryFeeOptions.length) {
      throw new ValidationAppError('Invalid entryFeeOptionIndex for this game configuration.');
    }
    entryFee = entryFeeOptions[entryFeeOptionIndex]!;
  }

  const rawTargets = Array.isArray(configObj.targetScoreByFee)
    ? configObj.targetScoreByFee.filter((v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 100)
    : [];
  const legacySingleTarget =
    typeof configObj.targetScore === 'number' && Number.isFinite(configObj.targetScore)
      ? Math.max(100, Math.round(configObj.targetScore))
      : null;
  const targetScoreByFee =
    rawTargets.length === 4
      ? rawTargets
      : legacySingleTarget !== null
        ? [legacySingleTarget, legacySingleTarget, legacySingleTarget, legacySingleTarget]
        : [2500, 5000, 7500, 12000];
  const resolvedIdx = entryFeeOptions.indexOf(entryFee);
  const targetScore = targetScoreByFee[resolvedIdx >= 0 ? resolvedIdx : 2] ?? 7500;
  const winPayoutMultiplier = 2;
  const maxPayoutPerSession =
    typeof configObj.maxPayoutPerSession === 'number' && Number.isFinite(configObj.maxPayoutPerSession)
      ? Math.max(0, Math.round(configObj.maxPayoutPerSession))
      : 500;
  const dailyNetWinCap =
    typeof configObj.dailyNetWinCap === 'number' && Number.isFinite(configObj.dailyNetWinCap)
      ? Math.max(100, Math.round(configObj.dailyNetWinCap))
      : 2000;
  const dailyEntryLimit =
    typeof configObj.dailyEntryLimit === 'number' && Number.isFinite(configObj.dailyEntryLimit)
      ? Math.max(1, Math.round(configObj.dailyEntryLimit))
      : 20;
  const sessionCooldown =
    typeof configObj.sessionCooldown === 'number' && Number.isFinite(configObj.sessionCooldown)
      ? Math.max(0, Math.round(configObj.sessionCooldown))
      : 5;
  const walletSettlementEnabled = configObj.walletSettlementEnabled === true;

  return {
    gameMode,
    entryFeeOptions,
    defaultEntryFee,
    entryFee,
    targetScore,
    winPayoutMultiplier,
    maxPayoutPerSession,
    dailyNetWinCap,
    dailyEntryLimit,
    sessionCooldown,
    walletSettlementEnabled,
  };
}

export async function ensureGamePoolWalletInTx(tx: Prisma.TransactionClient) {
  const existing = await tx.coinWallet.findFirst({
    where: { accountType: 'GAME_POOL' },
    select: { id: true, balance: true },
  });
  if (existing) return existing;
  return tx.coinWallet.create({
    data: {
      accountType: 'GAME_POOL',
      ownerUserId: null,
      balance: 0n,
      reservedBalance: 0n,
      version: 1,
    },
    select: { id: true, balance: true },
  });
}

function isTransientTxConflict(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const rec = err as { code?: unknown; cause?: unknown; message?: unknown };
  const code = typeof rec.code === 'string' ? rec.code : '';
  if (code === 'P2034' || code === '40001' || code === '40P01') return true;
  if (rec.cause && isTransientTxConflict(rec.cause)) return true;
  const msg = typeof rec.message === 'string' ? rec.message : '';
  return msg.includes('40001') || msg.includes('40P01') || msg.includes('could not serialize access');
}

async function runSerializableWithRetry<T>(
  prisma: ReturnType<typeof requireDatabase>,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await prisma.$transaction(fn, {
        isolationLevel: 'Serializable',
        maxWait: 10_000,
        timeout: 20_000,
      });
    } catch (err) {
      lastErr = err;
      if (!isTransientTxConflict(err) || attempt >= maxAttempts) {
        throw err;
      }
      const baseMs = 40 * Math.pow(2, attempt - 1);
      const jitterMs = Math.floor(Math.random() * 35);
      await new Promise((resolve) => setTimeout(resolve, baseMs + jitterMs));
    }
  }
  throw lastErr;
}

async function finalizeExpiredOrAbandonedSessionInTx(
  tx: Prisma.TransactionClient,
  sessionId: string,
  targetStatus: 'EXPIRED' | 'ABANDONED',
  reason: string,
  now: Date,
): Promise<void> {
  const [locked] = await tx.$queryRaw<
    Array<{
      id: string;
      player_user_id: string;
      config_version: number;
      status: string;
      settlement_status: string | null;
      completed_at: Date | null;
      completion_reason: string | null;
    }>
  >`SELECT id, player_user_id, config_version, status::text, settlement_status::text, completed_at, completion_reason FROM game_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;

  if (!locked) return;

  let nextSettlement: 'REFUNDED' | 'SETTLED_LOSS' | undefined;
  if (locked.settlement_status === 'RESERVED') {
    const isBeforeStartOrPlatformFailure =
      locked.status === 'CREATED' || /PLATFORM_FAILURE|INIT_FAILED/i.test(reason);
    if (isBeforeStartOrPlatformFailure) {
      await releaseWalletReservationInTx(tx, {
        gameSessionId: sessionId,
        releaseReason: reason,
      });
      nextSettlement = 'REFUNDED';
    } else {
      const reservation = await tx.coinReservation.findUnique({
        where: { gameSessionId: sessionId },
        select: { id: true, walletId: true, amount: true, status: true },
      });
      if (!reservation || reservation.status !== 'ACTIVE') {
        throw new ConflictAppError('Active entry reservation missing.', 'RESERVATION_MISSING');
      }
      const gamePool = await ensureGamePoolWalletInTx(tx);
      await executeDoubleEntryMovementInTx(tx, {
        actorUserId: locked.player_user_id ?? 'system-expiry',
        transactionType: 'GAME_ENTRY',
        idempotencyScope: 'GAME_ENTRY',
        idempotencyKey: sessionId,
        requestFingerprint: `game-entry:${sessionId}`,
        configVersion: locked.config_version ?? 1,
        remarks: `Competitive entry consumed on ${targetStatus.toLowerCase()} (${reason})`,
        meta: { ipAddress: null, userAgent: null, requestId: 'internal-expiry' },
        consumeReservation: {
          reservationId: reservation.id,
          walletId: reservation.walletId,
          amount: reservation.amount,
        },
        prepareWalletsAndValidate: async () => ({
          sourceWalletId: reservation.walletId,
          destinationWalletId: gamePool.id,
          amount: reservation.amount,
          auditAction: 'GAME_ENTRY_SETTLED',
        }),
      });
      nextSettlement = 'SETTLED_LOSS';
    }
  }
  const needsStatusUpdate =
    locked.status !== targetStatus &&
    ['CREATED', 'ACTIVE', 'PAUSED'].includes(locked.status);

  if (needsStatusUpdate || nextSettlement) {
    await tx.gameSession.update({
      where: { id: sessionId },
      data: {
        ...(needsStatusUpdate
          ? {
              status: targetStatus,
              completedAt: locked.completed_at ?? now,
              completionReason: locked.completion_reason ?? reason,
            }
          : {}),
        ...(nextSettlement ? { settlementStatus: nextSettlement } : {}),
      },
    });
  }
}

async function expireStalePlayerSessions(
  tx: Prisma.TransactionClient,
  playerUserId: string,
  now: Date,
): Promise<void> {
  const stale = await tx.gameSession.findMany({
    where: {
      playerUserId,
      OR: [
        {
          status: { in: ['CREATED', 'ACTIVE', 'PAUSED'] },
          expiresAt: { lte: now },
        },
        {
          status: 'EXPIRED',
          settlementStatus: 'RESERVED',
        },
      ],
    },
    select: { id: true },
    take: 50,
  });

  for (const s of stale) {
    await finalizeExpiredOrAbandonedSessionInTx(
      tx,
      s.id,
      'EXPIRED',
      'SESSION_EXPIRED',
      now,
    );
  }
}

// =============================================================================
// 1. Game Session Initialization
// =============================================================================

export async function startPlayerGameSession(
  actor: AuthContext,
  idOrSlug: string,
  input: StartGameSessionInput,
  meta: RequestActorMeta,
): Promise<GameSessionDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();
  const policy = await readGamingPolicySettings(prisma);

  if (policy.maintenanceMode) {
    throw new ForbiddenAppError(
      'Platform is currently in scheduled maintenance mode. New game sessions are paused.',
      'PLATFORM_MAINTENANCE',
    );
  }
  if (!policy.lobbyEnabled || !policy.engineEnabled) {
    throw new ForbiddenAppError(
      'Free-play gaming sessions are currently disabled by platform administrators.',
      'GAMING_DISABLED',
    );
  }

  const normalizedKey = idOrSlug.trim().toLowerCase();
  const where: Prisma.GameCatalogItemWhereInput = UUID_REGEX.test(idOrSlug.trim())
    ? { id: idOrSlug.trim() }
    : { slug: normalizedKey };

  const game = await prisma.gameCatalogItem.findFirst({ where });
  if (!game || !game.isEnabled) {
    throw new NotFoundAppError('Game not found or currently disabled.');
  }
  if (game.maintenanceMode) {
    throw new ForbiddenAppError(
      'This game is currently undergoing maintenance.',
      'GAME_MAINTENANCE',
    );
  }

  // Enforce enabled category if category record exists
  const categoryRow = await prisma.gameCategory.findUnique({
    where: { slug: game.category.toLowerCase() },
    select: { isEnabled: true },
  });
  if (categoryRow && !categoryRow.isEnabled) {
    throw new NotFoundAppError('Game category is currently unavailable.');
  }

  const resolvedEngineKey = game.engineKey ?? game.slug;
  if (!game.isPlayable || !isRegisteredGameEngine(resolvedEngineKey)) {
    throw new ForbiddenAppError(
      'This title is not registered as a playable Phase 8 game engine.',
      'GAME_NOT_PLAYABLE',
    );
  }
  const engineSpec = getRegisteredGameEngine(resolvedEngineKey)!;

  // Validate requested difficulty against supported difficulties for this game
  const rawSupported = Array.isArray(game.supportedDifficulties)
    ? (game.supportedDifficulties as string[])
    : ['medium'];
  const normalizedSupported = new Set<CanonicalDifficulty>(
    rawSupported.map((d) => normalizeDifficultyLabel(d)),
  );
  const chosenDifficulty = normalizeDifficultyLabel(
    input.difficulty ?? (rawSupported[0] ?? policy.defaultDifficulty),
  );
  if (!normalizedSupported.has(chosenDifficulty)) {
    throw new ValidationAppError('Selected difficulty is not enabled for this game.', [
      { field: 'difficulty', message: `Unsupported difficulty '${chosenDifficulty}'.` },
    ]);
  }

  const rawGameConfig =
    game.gameConfig && typeof game.gameConfig === 'object' && !Array.isArray(game.gameConfig)
      ? (game.gameConfig as Record<string, unknown>)
      : {};
  const configSnapshot = resolveEffectiveEngineConfig(
    resolvedEngineKey,
    rawGameConfig,
    chosenDifficulty,
  );

  const now = new Date();
  const expiresAt = new Date(now.getTime() + policy.maxDurationMinutes * 60_000);

  const session = await runSerializableWithRetry(
    prisma,
    async (tx) => {
      // Idempotency replay check per player + idempotencyKey
      const existingIdempotent = await tx.gameSession.findUnique({
        where: {
          playerUserId_idempotencyKey: {
            playerUserId: actor.userId,
            idempotencyKey: input.idempotencyKey,
          },
        },
        include: { game: { select: { name: true, slug: true } } },
      });

      if (existingIdempotent) {
        const feeOpts = Array.isArray(configSnapshot.entryFeeOptions)
          ? (configSnapshot.entryFeeOptions as unknown[])
          : [];
        const requestedFee =
          input.entryFeeOptionIndex !== undefined
            ? feeOpts[input.entryFeeOptionIndex]
            : undefined;
        const feeMismatch =
          typeof requestedFee === 'number' &&
          existingIdempotent.entryFee !== null &&
          Number(existingIdempotent.entryFee) !== requestedFee;
        if (
          existingIdempotent.gameId !== game.id ||
          existingIdempotent.difficulty !== chosenDifficulty ||
          feeMismatch
        ) {
          throw new ConflictAppError(
            'Idempotency key already used with different session parameters.',
            'IDEMPOTENCY_CONFLICT',
          );
        }
        return existingIdempotent;
      }

      await expireStalePlayerSessions(tx, actor.userId, now);

      const activeCount = await tx.gameSession.count({
        where: {
          playerUserId: actor.userId,
          status: { in: ['CREATED', 'ACTIVE', 'PAUSED'] },
        },
      });
      if (activeCount >= policy.maxActiveSessions) {
        throw new ConflictAppError(
          `Maximum concurrent active game sessions (${policy.maxActiveSessions}) reached. Please complete or exit an active session first.`,
          'MAX_ACTIVE_SESSIONS_REACHED',
        );
      }

      // Ensure immutable configuration version snapshot exists for (gameId, configVersion)
      let configVersionRow = await tx.gameConfigurationVersion.findUnique({
        where: {
          gameId_version: {
            gameId: game.id,
            version: game.configVersion,
          },
        },
      });
      if (!configVersionRow) {
        configVersionRow = await tx.gameConfigurationVersion.create({
          data: {
            gameId: game.id,
            version: game.configVersion,
            engineKey: resolvedEngineKey,
            engineVersion: engineSpec.engineVersion,
            supportedDifficulties: game.supportedDifficulties as Prisma.InputJsonValue,
            gameConfig: rawGameConfig as Prisma.InputJsonValue,
            maxSessionDurationMinutes: policy.maxDurationMinutes,
            achievementsEnabled: game.achievementsEnabled,
          },
        });
      }

      const initSeed = crypto.randomBytes(16).toString('hex');
      const competitive = readCompetitiveSettings(configSnapshot, input.entryFeeOptionIndex);
      const shouldReserveEntry =
        competitive.gameMode === 'COMPETITIVE' &&
        competitive.walletSettlementEnabled &&
        competitive.entryFee > 0;

      // Competitive rules and difficulty must be identical for every player (AGENTS.md §1).
      // Never mutate difficultySpeedMultiplier per player across sessions.
      const effectiveConfigSnapshot: Record<string, unknown> = { ...configSnapshot };

      const initPayload = buildEngineInitPayload(resolvedEngineKey, effectiveConfigSnapshot);

      // Server-side sessionCooldown and dailyEntryLimit apply ONLY to competitive sessions (never practice)
      let playerWalletId: string | null = null;
      if (shouldReserveEntry) {
        if (competitive.sessionCooldown > 0) {
          const latest = await tx.gameSession.findFirst({
            where: {
              playerUserId: actor.userId,
              gameId: game.id,
              gameMode: 'COMPETITIVE',
            },
            orderBy: { createdAt: 'desc' },
            select: { createdAt: true },
          });
          if (latest && (now.getTime() - latest.createdAt.getTime()) / 1000 < competitive.sessionCooldown) {
            throw new AppError(
              429,
              'SESSION_COOLDOWN_ACTIVE',
              `Please wait ${competitive.sessionCooldown}s between competitive sessions.`,
            );
          }
        }

        const startOfDay = new Date(now);
        startOfDay.setUTCHours(0, 0, 0, 0);
        const todayCount = await tx.gameSession.count({
          where: {
            playerUserId: actor.userId,
            gameId: game.id,
            gameMode: 'COMPETITIVE',
            createdAt: { gte: startOfDay },
          },
        });
        if (todayCount >= competitive.dailyEntryLimit) {
          throw new AppError(
            429,
            'DAILY_ENTRY_LIMIT_REACHED',
            `Daily competitive entry limit (${competitive.dailyEntryLimit}) reached for this game.`,
          );
        }

        if (input.entryFeeOptionIndex === undefined) {
          throw new ConflictAppError('Confirm the current entry fee before starting.', 'ENTRY_SELECTION_REQUIRED');
        }
        // With 2x gross payouts, each active round can draw at most one fee from the pool.
        // Serializable predicate reads prevent concurrent starts from overcommitting it.
        const pool = await tx.coinWallet.findFirst({
          where: { accountType: 'GAME_POOL' },
          select: { balance: true, reservedBalance: true },
        });
        const exposure = await tx.gameSession.aggregate({
          where: {
            settlementStatus: 'RESERVED', gameMode: 'COMPETITIVE',
            status: { in: ['CREATED', 'ACTIVE', 'PAUSED'] },
            expiresAt: { gte: new Date(now.getTime() - 15_000) },
          },
          _sum: { entryFee: true },
        });
        if (!pool || pool.balance - pool.reservedBalance < (exposure._sum.entryFee ?? 0n) + BigInt(competitive.entryFee)) {
          throw new ConflictAppError('Insufficient game pool for this round.', 'GAME_POOL_UNAVAILABLE');
        }

        const playerWallet = await tx.coinWallet.findFirst({
          where: { ownerUserId: actor.userId, accountType: 'PLAYER' },
          select: { id: true },
        });
        if (!playerWallet) {
          throw new ValidationAppError('Player virtual coin wallet was not found.');
        }
        playerWalletId = playerWallet.id;
      }

      const created = await tx.gameSession.create({
        data: {
          referenceCode: makeSessionReferenceCode(),
          playerUserId: actor.userId,
          gameId: game.id,
          configurationVersionId: configVersionRow.id,
          configVersion: game.configVersion,
          engineKey: resolvedEngineKey,
          engineVersion: engineSpec.engineVersion,
          difficulty: chosenDifficulty,
          gameMode: shouldReserveEntry ? 'COMPETITIVE' : 'FREE_PRACTICE',
          entryFee: shouldReserveEntry ? BigInt(competitive.entryFee) : 0n,
          targetScore: competitive.targetScore,
          payoutAmount: 0n,
          settlementStatus: shouldReserveEntry ? 'RESERVED' : 'NONE',
          status: 'ACTIVE',
          configSnapshot: effectiveConfigSnapshot as Prisma.InputJsonValue,
          initSeed,
          initPayload: initPayload as Prisma.InputJsonValue,
          maxDurationMinutes: policy.maxDurationMinutes,
          idempotencyKey: input.idempotencyKey,
          requestId: meta.requestId,
          startedAt: now,
          lastActivityAt: now,
          expiresAt,
        },
        include: { game: { select: { name: true, slug: true } } },
      });

      if (shouldReserveEntry && playerWalletId) {
        await reserveWalletBalanceInTx(tx, {
          walletId: playerWalletId,
          gameSessionId: created.id,
          amount: BigInt(competitive.entryFee),
        });
      }

      await tx.playerGameStats.upsert({
        where: {
          playerUserId_gameId: {
            playerUserId: actor.userId,
            gameId: game.id,
          },
        },
        update: {
          sessionsStarted: { increment: 1 },
          lastPlayedAt: now,
        },
        create: {
          playerUserId: actor.userId,
          gameId: game.id,
          sessionsStarted: 1,
          lastPlayedAt: now,
        },
      });

      await recordAuditLog(tx, {
        actorUserId: actor.userId,
        action: 'GAME_SESSION_CREATED',
        targetType: 'game_session',
        targetId: created.id,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          gameSlug: game.slug,
          engineKey: resolvedEngineKey,
          engineVersion: engineSpec.engineVersion,
          configVersion: game.configVersion,
          difficulty: chosenDifficulty,
        },
      });

      return created;
    },
  );

  return toGameSessionDto(session);
}

// =============================================================================
// 2. Session Retrieval, Pause/Resume & Abandonment
// =============================================================================

async function findOwnedSession(
  prisma: ReturnType<typeof requireDatabase>,
  actor: AuthContext,
  sessionId: string,
  meta?: RequestActorMeta,
) {
  const row = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    include: { game: { select: { name: true, slug: true, achievementsEnabled: true } } },
  });
  if (!row) {
    throw new NotFoundAppError('Game session not found.');
  }
  if (row.playerUserId !== actor.userId) {
    await recordAuditLogBestEffort(prisma, {
      actorUserId: actor.userId,
      action: 'AUTHZ_VIOLATION',
      targetType: 'game_session',
      targetId: sessionId,
      requestId: meta?.requestId ?? null,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
      metadata: { reason: 'Cross-player game session access denied.' },
    });
    throw new NotFoundAppError('Game session not found.');
  }
  return row;
}

export async function getPlayerGameSession(
  actor: AuthContext,
  sessionId: string,
  meta?: RequestActorMeta,
): Promise<GameSessionDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();
  const row = await findOwnedSession(prisma, actor, sessionId, meta);
  const now = new Date();
  if (
    (['CREATED', 'ACTIVE', 'PAUSED'].includes(row.status) &&
      now.getTime() > row.expiresAt.getTime()) ||
    (row.status === 'EXPIRED' && row.settlementStatus === 'RESERVED')
  ) {
    const expired = await prisma.$transaction(async (tx) => {
      await finalizeExpiredOrAbandonedSessionInTx(
        tx,
        row.id,
        'EXPIRED',
        'SESSION_EXPIRED',
        now,
      );
      return tx.gameSession.findUniqueOrThrow({
        where: { id: row.id },
        include: { game: { select: { name: true, slug: true } } },
      });
    });
    return toGameSessionDto(expired);
  }
  return toGameSessionDto(row);
}

export async function transitionPlayerGameSessionStatus(
  actor: AuthContext,
  sessionId: string,
  nextStatus: 'PAUSED' | 'ACTIVE' | 'ABANDONED',
  reason: string | undefined,
  meta: RequestActorMeta,
): Promise<GameSessionDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();
  const owned = await findOwnedSession(prisma, actor, sessionId, meta);

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const [locked] = await tx.$queryRaw<
      Array<{ id: string; status: string; expires_at: Date }>
    >`SELECT id, status::text, expires_at FROM game_sessions WHERE id = ${owned.id}::uuid FOR UPDATE`;

    if (!locked) {
      throw new NotFoundAppError('Game session not found.');
    }

    if (
      ['CREATED', 'ACTIVE', 'PAUSED'].includes(locked.status) &&
      now.getTime() > locked.expires_at.getTime()
    ) {
      await finalizeExpiredOrAbandonedSessionInTx(tx, owned.id, 'EXPIRED', 'SESSION_EXPIRED', now);
      return null;
    }

    const currentStatus = locked.status as GameSessionStatus;
    const allowed = ALLOWED_GAME_SESSION_TRANSITIONS[currentStatus] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new ConflictAppError(
        `Cannot transition session from ${currentStatus} to ${nextStatus}.`,
        'INVALID_SESSION_TRANSITION',
      );
    }

    const durationSeconds = Math.max(
      0,
      Math.floor((now.getTime() - owned.startedAt.getTime()) / 1000),
    );

    let nextSettlementStatus = owned.settlementStatus;
    if (nextStatus === 'ABANDONED' && owned.settlementStatus === 'RESERVED') {
      if (owned.status === 'CREATED') {
        // Initialization failure before gameplay starts: refund reservation
        await releaseWalletReservationInTx(tx, {
          gameSessionId: owned.id,
          releaseReason: reason ?? 'INIT_FAILED_BEFORE_START',
        });
        nextSettlementStatus = 'REFUNDED';
      } else {
        // Voluntary abandonment after gameplay starts: settle as LOSS to GAME_POOL
        const reservation = await tx.coinReservation.findUnique({
          where: { gameSessionId: owned.id },
          select: { id: true, walletId: true, amount: true, status: true },
        });
        if (!reservation || reservation.status !== 'ACTIVE') {
          throw new ConflictAppError('Active entry reservation missing.', 'RESERVATION_MISSING');
        } else {
          const gamePool = await ensureGamePoolWalletInTx(tx);
          await executeDoubleEntryMovementInTx(tx, {
            actorUserId: actor.userId,
            transactionType: 'GAME_ENTRY',
            idempotencyScope: 'GAME_ENTRY',
            idempotencyKey: owned.id,
            requestFingerprint: `game-entry:${owned.id}`,
            configVersion: owned.configVersion,
            remarks: `Competitive entry consumed on post-start abandon for ${owned.referenceCode}`,
            meta: { ipAddress: null, userAgent: null, requestId: 'internal-abandon' },
            consumeReservation: {
              reservationId: reservation.id,
              walletId: reservation.walletId,
              amount: owned.entryFee,
            },
            prepareWalletsAndValidate: async () => ({
              sourceWalletId: reservation.walletId,
              destinationWalletId: gamePool.id,
              amount: owned.entryFee,
              auditAction: 'GAME_ENTRY_SETTLED',
            }),
          });
          nextSettlementStatus = 'SETTLED_LOSS';
        }
      }
    }

    const row = await tx.gameSession.update({
      where: { id: owned.id },
      data: {
        status: nextStatus,
        pausedAt: nextStatus === 'PAUSED' ? now : null,
        lastActivityAt: now,
        ...(nextStatus === 'ABANDONED'
          ? {
              completedAt: now,
              completionReason: reason ?? 'PLAYER_ABANDONED',
              durationSeconds,
              settlementStatus: nextSettlementStatus,
            }
          : {}),
      },
      include: { game: { select: { name: true, slug: true } } },
    });

    if (nextStatus === 'ABANDONED') {
      await tx.playerGameStats.upsert({
        where: {
          playerUserId_gameId: {
            playerUserId: actor.userId,
            gameId: owned.gameId,
          },
        },
        update: {
          sessionsAbandoned: { increment: 1 },
          totalDurationSeconds: { increment: durationSeconds },
        },
        create: {
          playerUserId: actor.userId,
          gameId: owned.gameId,
          sessionsAbandoned: 1,
          totalDurationSeconds: durationSeconds,
        },
      });
    }

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action:
        nextStatus === 'PAUSED'
          ? 'GAME_SESSION_PAUSED'
          : nextStatus === 'ACTIVE'
            ? 'GAME_SESSION_RESUMED'
            : 'GAME_SESSION_ABANDONED',
      targetType: 'game_session',
      targetId: owned.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        fromStatus: currentStatus,
        toStatus: nextStatus,
        reason: reason ?? null,
      },
    });

    return row;
  });

  if (!updated) throw new ConflictAppError('Game session has expired.', 'GAME_SESSION_EXPIRED');
  return toGameSessionDto(updated);
}

// =============================================================================
// 3. Result Validation, Atomic Completion & Achievement Unlocking
// =============================================================================

async function evaluateAndUnlockAchievements(
  tx: Prisma.TransactionClient,
  params: {
    playerUserId: string;
    gameId: string;
    sessionId: string;
    engineKey: string;
    difficulty: string;
    outcome: 'WIN' | 'LOSS' | 'DRAW' | 'COMPLETED';
    validatedScore: number;
    isVerified: boolean;
    totalCompletedSessions: number;
    meta: RequestActorMeta;
  },
): Promise<PlayerAchievementUnlockSummaryDto[]> {
  const definitions = await tx.achievementDefinition.findMany({
    where: {
      isEnabled: true,
      OR: [{ gameId: null }, { gameId: params.gameId }],
    },
    orderBy: [{ displayOrder: 'asc' }],
  });

  const alreadyUnlocked = await tx.playerAchievement.findMany({
    where: { playerUserId: params.playerUserId },
    select: { achievementId: true },
  });
  const unlockedIds = new Set(alreadyUnlocked.map((a) => a.achievementId));

  const newlyUnlocked: PlayerAchievementUnlockSummaryDto[] = [];

  for (const def of definitions) {
    if (unlockedIds.has(def.id)) continue;
    if (def.requiresVerifiedScore && !params.isVerified) continue;

    const rule =
      def.ruleConfig && typeof def.ruleConfig === 'object' && !Array.isArray(def.ruleConfig)
        ? (def.ruleConfig as Record<string, unknown>)
        : {};
    const ruleType = typeof rule.type === 'string' ? rule.type : '';

    let matched = false;
    switch (ruleType) {
      case 'FIRST_COMPLETED_SESSION':
        matched = true;
        break;
      case 'MIN_SCORE': {
        const minScore = typeof rule.minScore === 'number' ? rule.minScore : 0;
        matched = params.validatedScore >= minScore;
        break;
      }
      case 'HARD_DIFFICULTY_WIN': {
        const diffs = Array.isArray(rule.difficulties) ? (rule.difficulties as string[]) : [];
        matched = params.outcome === 'WIN' && diffs.includes(params.difficulty);
        break;
      }
      case 'ENGINE_WIN': {
        matched =
          params.engineKey === rule.engineKey && params.outcome === 'WIN';
        break;
      }
      case 'TIC_TAC_TOE_HARD_HOLD': {
        matched =
          params.engineKey === 'tic-tac-toe' &&
          (params.difficulty === 'hard' || params.difficulty === 'expert') &&
          (params.outcome === 'WIN' || params.outcome === 'DRAW');
        break;
      }
      case 'TOTAL_COMPLETED_SESSIONS': {
        const minCount = typeof rule.minCount === 'number' ? rule.minCount : 5;
        matched = params.totalCompletedSessions >= minCount;
        break;
      }
      default:
        matched = false;
    }

    if (!matched) continue;

    const inserted = await tx.playerAchievement.create({
      data: {
        playerUserId: params.playerUserId,
        achievementId: def.id,
        sessionId: params.sessionId,
        metadata: {
          score: params.validatedScore,
          engineKey: params.engineKey,
          difficulty: params.difficulty,
        },
      },
    });

    await recordAuditLog(tx, {
      actorUserId: params.playerUserId,
      action: 'GAME_ACHIEVEMENT_UNLOCKED',
      targetType: 'player_achievement',
      targetId: inserted.id,
      requestId: params.meta.requestId,
      ipAddress: params.meta.ipAddress,
      userAgent: params.meta.userAgent,
      metadata: {
        achievementCode: def.code,
        points: def.points,
        nonMonetary: true,
      },
    });

    newlyUnlocked.push({
      achievementId: def.id,
      code: def.code,
      title: def.title,
      description: def.description,
      points: def.points,
      unlockedAt: inserted.unlockedAt.toISOString(),
    });
  }

  return newlyUnlocked;
}

export async function completePlayerGameSession(
  actor: AuthContext,
  sessionId: string,
  input: CompleteGameSessionInput,
  meta: RequestActorMeta,
): Promise<GameSessionCompletionResponseDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();
  const policy = await readGamingPolicySettings(prisma);
  const owned = await findOwnedSession(prisma, actor, sessionId, meta);

  if (!isRegisteredGameEngine(owned.engineKey)) {
    throw new ValidationAppError('Registered game engine missing for session.');
  }
  const engineKey = owned.engineKey;

  const payloadSchema = resolveCompletionSchema(engineKey);
  if (!payloadSchema) {
    throw new ValidationAppError('No validation schema registered for this game.');
  }
  const parsedPayload = payloadSchema.safeParse(input.payload);
  if (!parsedPayload.success) {
    throw new ValidationAppError('Invalid game completion payload.', [
      { field: 'payload', message: parsedPayload.error.issues[0]?.message ?? 'Invalid submission.' },
    ]);
  }

  if (
    input.configVersion !== owned.configVersion ||
    input.engineVersion !== owned.engineVersion
  ) {
    throw new ConflictAppError(
      'Submitted configuration or engine version does not match the authorized session snapshot.',
      'CONFIG_VERSION_MISMATCH',
    );
  }

  const now = new Date();
  const authoritativeElapsedSeconds = Math.max(
    0,
    Math.floor((now.getTime() - owned.startedAt.getTime()) / 1000),
  );
  const configObj =
    owned.configSnapshot &&
    typeof owned.configSnapshot === 'object' &&
    !Array.isArray(owned.configSnapshot)
      ? (owned.configSnapshot as Record<string, unknown>)
      : {};

  // Run deterministic CPU replay validation outside the Serializable transaction
  // so database row locks are not held during simulation replay.
  const validation = validateAndScoreSession({
    engineKey,
    seed: owned.initSeed,
    difficulty: owned.difficulty,
    configSnapshot: configObj,
    payload: parsedPayload.data as Record<string, unknown>,
    authoritativeElapsedSeconds,
  });

  const txResult = await runSerializableWithRetry(
    prisma,
    async (tx) => {
      const [locked] = await tx.$queryRaw<
        Array<{
          id: string;
          status: string;
          expires_at: Date;
          config_version: number;
          engine_version: string;
          player_user_id: string;
          settlement_status: string | null;
        }>
      >`SELECT id, status::text, expires_at, config_version, engine_version, player_user_id::text, settlement_status::text FROM game_sessions WHERE id = ${owned.id}::uuid FOR UPDATE`;

      if (!locked || locked.player_user_id !== actor.userId) {
        throw new NotFoundAppError('Game session not found.');
      }

      if (
        locked.config_version !== owned.configVersion ||
        locked.engine_version !== owned.engineVersion
      ) {
        throw new ConflictAppError(
          'Authorized session snapshot changed before settlement.',
          'CONFIG_VERSION_MISMATCH',
        );
      }

      if (locked.status === 'COMPLETED' || locked.status === 'INVALIDATED') {
        const existingSession = await tx.gameSession.findUnique({
          where: { id: owned.id },
          include: { game: { select: { name: true, slug: true } } },
        });
        const existingResult = await tx.gameResult.findUnique({
          where: { sessionId: owned.id },
        });
        if (existingSession && existingResult) {
          const recoveredResultDto: GameResultDto = {
            id: existingResult.id,
            sessionId: existingResult.sessionId,
            gameId: existingResult.gameId,
            gameName: existingSession.game.name,
            gameSlug: existingSession.game.slug,
            difficulty: normalizeDifficultyLabel(existingResult.difficulty),
            engineVersion: existingResult.engineVersion,
            configVersion: existingResult.configVersion,
            outcome: existingResult.outcome as GameResultDto['outcome'],
            reportedScore: existingResult.reportedScore,
            validatedScore: existingResult.validatedScore,
            validationStatus: existingResult.validationStatus as GameResultValidationStatus,
            validationNotes: existingResult.validationNotes,
            isPersonalBest: existingResult.isPersonalBest,
            durationSeconds: existingResult.durationSeconds,
            movesCount: existingResult.movesCount,
            payloadSummary:
              existingResult.payloadSummary &&
              typeof existingResult.payloadSummary === 'object' &&
              !Array.isArray(existingResult.payloadSummary)
                ? (existingResult.payloadSummary as Record<string, unknown>)
                : {},
            completedAt: existingResult.completedAt.toISOString(),
          };
          return {
            expired: false as const,
            data: {
              session: toGameSessionDto(existingSession),
              result: recoveredResultDto,
              newlyUnlockedAchievements: [],
              personalBestScore: existingResult.validatedScore,
              isNewPersonalBest: existingResult.isPersonalBest,
            },
          };
        }
        throw new ConflictAppError(
          'Game session has already been completed or finalized.',
          'DUPLICATE_COMPLETION',
        );
      }

      if (!['CREATED', 'ACTIVE', 'PAUSED'].includes(locked.status)) {
        throw new ConflictAppError(
          `Cannot submit results for session in ${locked.status} state.`,
          'INVALID_SESSION_STATE',
        );
      }

      // Allow small 15-second network submission grace window past expiresAt
      if (now.getTime() > locked.expires_at.getTime() + 15_000) {
        return { expired: true as const, data: null };
      }

      const finalStatus: GameSessionStatus = validation.valid
        ? 'COMPLETED'
        : 'INVALIDATED';

      const prevStats = await tx.playerGameStats.findUnique({
        where: {
          playerUserId_gameId: {
            playerUserId: actor.userId,
            gameId: owned.gameId,
          },
        },
      });

      const prevBest = validation.validationStatus === 'VERIFIED'
        ? (prevStats?.bestVerifiedScore ?? 0)
        : (prevStats?.bestReportedScore ?? 0);

      const isNewPersonalBest =
        validation.valid &&
        validation.validatedScore > 0 &&
        validation.validatedScore > prevBest;

      const effectiveOutcome: 'WIN' | 'LOSS' =
        validation.valid && validation.validatedScore >= owned.targetScore ? 'WIN' : 'LOSS';

      // Compute anomaly signals (accuracy, cadence, angle uniformity, score-margin clustering, 65% win-rate)
      const [priorTotalResults, priorWins, recentWins] = await Promise.all([
        tx.gameResult.count({ where: { playerUserId: actor.userId, gameId: owned.gameId } }),
        tx.gameResult.count({
          where: { playerUserId: actor.userId, gameId: owned.gameId, outcome: 'WIN' },
        }),
        tx.gameResult.findMany({
          where: { playerUserId: actor.userId, gameId: owned.gameId, outcome: 'WIN' },
          orderBy: { completedAt: 'desc' },
          take: 5,
          select: { validatedScore: true, session: { select: { targetScore: true } } },
        }),
      ]);
      const totalWithCurrent = priorTotalResults + 1;
      const winsWithCurrent = priorWins + (effectiveOutcome === 'WIN' ? 1 : 0);
      const playerWinRatePct = Number(((winsWithCurrent / totalWithCurrent) * 100).toFixed(2));

      const accuracyPct =
        typeof validation.payloadSummary.accuracyPct === 'number'
          ? validation.payloadSummary.accuracyPct
          : 0;
      const shotsFiredCount =
        typeof validation.payloadSummary.shotsFired === 'number'
          ? validation.payloadSummary.shotsFired
          : 0;
      const roboticCadenceDetected = validation.payloadSummary.roboticCadenceDetected === true;
      const angleUniformityDetected = validation.payloadSummary.angleUniformityDetected === true;
      const highAccuracyDetected = accuracyPct >= 95 && shotsFiredCount >= 20;
      const highWinRateDetected = totalWithCurrent >= 10 && playerWinRatePct >= 65;

      const scoreMarginPct =
        effectiveOutcome === 'WIN' && owned.targetScore > 0
          ? Number((((validation.validatedScore - owned.targetScore) / owned.targetScore) * 100).toFixed(2))
          : null;
      let tightWinCount =
        scoreMarginPct !== null && scoreMarginPct >= 0 && scoreMarginPct <= 5 ? 1 : 0;
      for (const rw of recentWins) {
        const t = rw.session.targetScore > 0 ? rw.session.targetScore : owned.targetScore;
        if (rw.validatedScore >= t && rw.validatedScore <= t * 1.05) {
          tightWinCount += 1;
        }
      }
      const scoreMarginClusteringDetected = tightWinCount >= 4;

      const anomalyReasons: string[] = [];
      if (highAccuracyDetected) anomalyReasons.push('HIGH_ACCURACY_95PCT');
      if (roboticCadenceDetected) anomalyReasons.push('ROBOTIC_SHOT_CADENCE');
      if (angleUniformityDetected) anomalyReasons.push('ANGLE_UNIFORMITY');
      if (highWinRateDetected) anomalyReasons.push('HIGH_WIN_RATE_65PCT');
      if (scoreMarginClusteringDetected) anomalyReasons.push('SCORE_MARGIN_CLUSTERING_0_5PCT');

      const anomalyDetected = !validation.valid || anomalyReasons.length > 0;
      // Replay-verified wins settle immediately; anomaly signals are logged for monitoring without holding payouts.
      const finalValidationStatus = validation.validationStatus;

      const enrichedPayloadSummary = {
        ...validation.payloadSummary,
        scoreMarginPct,
        tightWinCount,
        scoreMarginClusteringDetected,
        playerWinRatePct,
        anomalyReasons,
        anomalyDetected,
      };

      let settlementStatus = owned.settlementStatus;
      let payoutAmountBigInt = 0n;

      if (owned.settlementStatus === 'RESERVED' && owned.entryFee > 0n) {
        if (!validation.valid || finalValidationStatus !== 'VERIFIED') {
          const isDeliberateManipulation = finalValidationStatus === 'REJECTED';
          if (isDeliberateManipulation) {
            const reservation = await tx.coinReservation.findUnique({
              where: { gameSessionId: owned.id },
              select: { id: true, walletId: true, amount: true, status: true },
            });
            if (reservation && reservation.status === 'ACTIVE') {
              const gamePool = await ensureGamePoolWalletInTx(tx);
              await executeDoubleEntryMovementInTx(tx, {
                actorUserId: actor.userId,
                transactionType: 'GAME_ENTRY',
                idempotencyScope: 'GAME_ENTRY',
                idempotencyKey: owned.id,
                requestFingerprint: `game-entry:${owned.id}`,
                configVersion: owned.configVersion,
                remarks: `Competitive entry consumed on confirmed manipulation for ${owned.referenceCode}`,
                meta,
                consumeReservation: {
                  reservationId: reservation.id,
                  walletId: reservation.walletId,
                  amount: owned.entryFee,
                },
                prepareWalletsAndValidate: async () => ({
                  sourceWalletId: reservation.walletId,
                  destinationWalletId: gamePool.id,
                  amount: owned.entryFee,
                  auditAction: 'GAME_ENTRY_SETTLED',
                }),
              });
              settlementStatus = 'SETTLED_LOSS';
            }
          } else {
            await releaseWalletReservationInTx(tx, {
              gameSessionId: owned.id,
              releaseReason: 'VERIFICATION_FAILED',
            });
            settlementStatus = 'REFUNDED';
          }
        } else {
          const reservation = await tx.coinReservation.findUnique({
            where: { gameSessionId: owned.id },
            select: { id: true, walletId: true, amount: true, status: true },
          });
          if (!reservation || reservation.status !== 'ACTIVE') {
            throw new ConflictAppError(
              'Active entry reservation not found for competitive session.',
              'RESERVATION_MISSING',
            );
          }

          const gamePool = await ensureGamePoolWalletInTx(tx);
          const entryTx = await executeDoubleEntryMovementInTx(tx, {
            actorUserId: actor.userId,
            transactionType: 'GAME_ENTRY',
            idempotencyScope: 'GAME_ENTRY',
            idempotencyKey: owned.id,
            requestFingerprint: `game-entry:${owned.id}`,
            configVersion: owned.configVersion,
            remarks: `Competitive entry fee for ${owned.referenceCode}`,
            meta,
            consumeReservation: {
              reservationId: reservation.id,
              walletId: reservation.walletId,
              amount: owned.entryFee,
            },
            prepareWalletsAndValidate: async () => ({
              sourceWalletId: reservation.walletId,
              destinationWalletId: gamePool.id,
              amount: owned.entryFee,
              auditAction: 'GAME_ENTRY_SETTLED',
            }),
          });

          if (effectiveOutcome === 'WIN') {
            const competitive = readCompetitiveSettings(configObj);
            const rawPayout = Math.round(Number(owned.entryFee) * competitive.winPayoutMultiplier);
            let cappedPayout = Math.min(rawPayout, competitive.maxPayoutPerSession);

            // Enforce per-player dailyNetWinCap before GAME_PAYOUT
            const startOfDay = new Date(now);
            startOfDay.setUTCHours(0, 0, 0, 0);
            const [todayEntriesAgg, todayPayoutsAgg] = await Promise.all([
              tx.coinTransaction.aggregate({
                where: {
                  actorUserId: actor.userId,
                  transactionType: 'GAME_ENTRY',
                  createdAt: { gte: startOfDay },
                },
                _sum: { amount: true },
              }),
              tx.coinTransaction.aggregate({
                where: {
                  actorUserId: actor.userId,
                  transactionType: 'GAME_PAYOUT',
                  createdAt: { gte: startOfDay },
                },
                _sum: { amount: true },
              }),
            ]);
            const todayEntries = Number(todayEntriesAgg._sum.amount ?? 0n);
            const todayPayouts = Number(todayPayoutsAgg._sum.amount ?? 0n);
            const currentNetWin = todayPayouts - todayEntries;
            const remainingNetCap = Math.max(0, competitive.dailyNetWinCap - currentNetWin);
            cappedPayout = Math.min(cappedPayout, remainingNetCap);

            if (cappedPayout > 0) {
              payoutAmountBigInt = BigInt(cappedPayout);
              await executeDoubleEntryMovementInTx(tx, {
                actorUserId: actor.userId,
                transactionType: 'GAME_PAYOUT',
                idempotencyScope: 'GAME_PAYOUT',
                idempotencyKey: owned.id,
                requestFingerprint: `game-payout:${owned.id}`,
                configVersion: owned.configVersion,
                remarks: `Competitive win payout for ${owned.referenceCode}`,
                meta,
                relatedTransactionId: entryTx.id,
                prepareWalletsAndValidate: async () => ({
                  sourceWalletId: gamePool.id,
                  destinationWalletId: reservation.walletId,
                  amount: payoutAmountBigInt,
                  auditAction: 'GAME_PAYOUT_SETTLED',
                }),
              });
            }
            settlementStatus = 'SETTLED_WIN';
          } else {
            settlementStatus = 'SETTLED_LOSS';
          }
        }
      }

      const updatedSession = await tx.gameSession.update({
        where: { id: owned.id },
        data: {
          status: finalStatus,
          completedAt: now,
          completionReason: validation.valid
            ? effectiveOutcome
            : 'VALIDATION_REJECTED',
          durationSeconds: authoritativeElapsedSeconds,
          validatedScore: validation.validatedScore,
          validationStatus: finalValidationStatus,
          settlementStatus,
          payoutAmount: payoutAmountBigInt,
        },
        include: { game: { select: { name: true, slug: true } } },
      });

      const createdResult = await tx.gameResult.create({
        data: {
          sessionId: owned.id,
          playerUserId: actor.userId,
          gameId: owned.gameId,
          difficulty: owned.difficulty,
          engineVersion: owned.engineVersion,
          configVersion: owned.configVersion,
          outcome: effectiveOutcome,
          reportedScore: validation.reportedScore,
          validatedScore: validation.validatedScore,
          validationStatus: finalValidationStatus,
          validationNotes: validation.notes,
          isPersonalBest: isNewPersonalBest,
          durationSeconds: authoritativeElapsedSeconds,
          movesCount: validation.movesCount,
          payloadSummary: enrichedPayloadSummary as Prisma.InputJsonValue,
          completedAt: now,
        },
      });

      const maxProgressionSteps =
        typeof configObj.maxProgressionSteps === 'number'
          ? Math.max(0, Math.round(configObj.maxProgressionSteps))
          : 5;
      const nextProgressionStep =
        settlementStatus === 'SETTLED_WIN'
          ? Math.min(maxProgressionSteps, (prevStats?.progressionStep ?? 0) + 1)
          : (prevStats?.progressionStep ?? 0);

      const statsRow = await tx.playerGameStats.upsert({
        where: {
          playerUserId_gameId: {
            playerUserId: actor.userId,
            gameId: owned.gameId,
          },
        },
        update: {
          ...(validation.valid ? { sessionsCompleted: { increment: 1 } } : {}),
          ...(settlementStatus === 'SETTLED_WIN' ? { progressionStep: nextProgressionStep } : {}),
          lastScore: validation.validatedScore,
          totalDurationSeconds: { increment: authoritativeElapsedSeconds },
          lastPlayedAt: now,
          ...(validation.valid && validation.validationStatus === 'VERIFIED'
            ? {
                bestVerifiedScore: Math.max(
                  prevStats?.bestVerifiedScore ?? 0,
                  validation.validatedScore,
                ),
              }
            : {}),
          ...(validation.valid && validation.validationStatus === 'CLIENT_REPORTED'
            ? {
                bestReportedScore: Math.max(
                  prevStats?.bestReportedScore ?? 0,
                  validation.validatedScore,
                ),
              }
            : {}),
        },
        create: {
          playerUserId: actor.userId,
          gameId: owned.gameId,
          sessionsStarted: 1,
          sessionsCompleted: validation.valid ? 1 : 0,
          progressionStep: settlementStatus === 'SETTLED_WIN' ? Math.min(maxProgressionSteps, 1) : 0,
          bestVerifiedScore:
            validation.valid && validation.validationStatus === 'VERIFIED'
              ? validation.validatedScore
              : 0,
          bestReportedScore:
            validation.valid && validation.validationStatus === 'CLIENT_REPORTED'
              ? validation.validatedScore
              : 0,
          lastScore: validation.validatedScore,
          totalDurationSeconds: authoritativeElapsedSeconds,
          lastPlayedAt: now,
        },
      });

      let newlyUnlocked: PlayerAchievementUnlockSummaryDto[] = [];
      if (
        validation.valid &&
        policy.achievementsEnabled &&
        owned.game.achievementsEnabled
      ) {
        const totalCompletedAgg = await tx.playerGameStats.aggregate({
          where: { playerUserId: actor.userId },
          _sum: { sessionsCompleted: true },
        });
        newlyUnlocked = await evaluateAndUnlockAchievements(tx, {
          playerUserId: actor.userId,
          gameId: owned.gameId,
          sessionId: owned.id,
          engineKey,
          difficulty: owned.difficulty,
          outcome: validation.outcome,
          validatedScore: validation.validatedScore,
          isVerified: validation.validationStatus === 'VERIFIED',
          totalCompletedSessions: totalCompletedAgg._sum.sessionsCompleted ?? 1,
          meta,
        });
      }

      await recordAuditLog(tx, {
        actorUserId: actor.userId,
        action: validation.valid ? 'GAME_SESSION_COMPLETED' : 'GAME_RESULT_REJECTED',
        targetType: 'game_session',
        targetId: owned.id,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          gameSlug: owned.game.slug,
          difficulty: owned.difficulty,
          outcome: validation.outcome,
          validatedScore: validation.validatedScore,
          reportedScore: validation.reportedScore,
          validationStatus: validation.validationStatus,
          isNewPersonalBest,
        },
      });

      const resultDto: GameResultDto = {
        id: createdResult.id,
        sessionId: createdResult.sessionId,
        gameId: createdResult.gameId,
        gameName: owned.game.name,
        gameSlug: owned.game.slug,
        difficulty: normalizeDifficultyLabel(createdResult.difficulty),
        engineVersion: createdResult.engineVersion,
        configVersion: createdResult.configVersion,
        outcome: createdResult.outcome as GameResultDto['outcome'],
        reportedScore: createdResult.reportedScore,
        validatedScore: createdResult.validatedScore,
        validationStatus: createdResult.validationStatus as GameResultValidationStatus,
        validationNotes: createdResult.validationNotes,
        isPersonalBest: createdResult.isPersonalBest,
        durationSeconds: createdResult.durationSeconds,
        movesCount: createdResult.movesCount,
        payloadSummary:
          createdResult.payloadSummary &&
          typeof createdResult.payloadSummary === 'object' &&
          !Array.isArray(createdResult.payloadSummary)
            ? (createdResult.payloadSummary as Record<string, unknown>)
            : {},
        completedAt: createdResult.completedAt.toISOString(),
      };

      const personalBestScore = Math.max(
        statsRow.bestVerifiedScore,
        statsRow.bestReportedScore,
      );

      return {
        expired: false as const,
        data: {
          session: toGameSessionDto(updatedSession),
          result: resultDto,
          newlyUnlockedAchievements: newlyUnlocked,
          personalBestScore,
          isNewPersonalBest,
        },
      };
    },
  );

  if (txResult.expired) {
    await prisma.$transaction((tx) =>
      finalizeExpiredOrAbandonedSessionInTx(
        tx,
        owned.id,
        'EXPIRED',
        'EXPIRED_BEFORE_SUBMISSION',
        now,
      ),
    );
    throw new ConflictAppError(
      'Session expired before result submission could be processed.',
      'GAME_SESSION_EXPIRED',
    );
  }

  return txResult.data;
}

// =============================================================================
// 4. Player Game History, Stats & Achievements Queries
// =============================================================================

export async function listPlayerGameHistory(
  actor: AuthContext,
  query: ListPlayerGameHistoryQuery,
): Promise<{ items: PlayerGameHistoryItemDto[]; pagination: PaginationMeta }> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  const where: Prisma.GameSessionWhereInput = {
    playerUserId: actor.userId,
    ...(query.gameId ? { gameId: query.gameId } : {}),
    ...(query.status ? { status: query.status } : {}),
  };
  if (query.dateFrom || query.dateTo) {
    where.startedAt = {
      ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
      ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
    };
  }

  const skip = (query.page - 1) * query.pageSize;
  const [totalItems, rows] = await Promise.all([
    prisma.gameSession.count({ where }),
    prisma.gameSession.findMany({
      where,
      include: {
        game: { select: { name: true, slug: true } },
        result: true,
      },
      orderBy: { startedAt: 'desc' },
      skip,
      take: query.pageSize,
    }),
  ]);

  const items: PlayerGameHistoryItemDto[] = rows.map((r) => ({
    sessionId: r.id,
    referenceCode: r.referenceCode,
    gameId: r.gameId,
    gameName: r.game.name,
    gameSlug: r.game.slug,
    engineKey: r.engineKey,
    difficulty: normalizeDifficultyLabel(r.difficulty),
    status: r.status as GameSessionLifecycleStatus,
    score: r.validatedScore,
    reportedScore: r.result?.reportedScore ?? null,
    outcome: (r.result?.outcome as PlayerGameHistoryItemDto['outcome']) ?? null,
    validationStatus: r.validationStatus as GameResultValidationStatus,
    validationNotes: r.result?.validationNotes ?? null,
    isPersonalBest: r.result?.isPersonalBest ?? false,
    durationSeconds: r.durationSeconds,
    movesCount: r.result?.movesCount ?? null,
    startedAt: r.startedAt.toISOString(),
    completedAt: r.completedAt ? r.completedAt.toISOString() : null,
    configVersion: r.configVersion,
    engineVersion: r.engineVersion,
  }));

  return {
    items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / query.pageSize)),
    },
  };
}

export async function getPlayerGameStats(
  actor: AuthContext,
): Promise<PlayerGameStatsDto[]> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  const rows = await prisma.playerGameStats.findMany({
    where: { playerUserId: actor.userId },
    include: {
      game: { select: { name: true, slug: true } },
    },
    orderBy: [{ lastPlayedAt: 'desc' }, { createdAt: 'desc' }],
  });

  return rows.map((r) => ({
    gameId: r.gameId,
    gameName: r.game.name,
    gameSlug: r.game.slug,
    sessionsStarted: r.sessionsStarted,
    sessionsCompleted: r.sessionsCompleted,
    sessionsAbandoned: r.sessionsAbandoned,
    bestVerifiedScore: r.bestVerifiedScore,
    bestReportedScore: r.bestReportedScore,
    lastScore: r.lastScore,
    totalDurationSeconds: r.totalDurationSeconds,
    lastPlayedAt: r.lastPlayedAt ? r.lastPlayedAt.toISOString() : null,
  }));
}

export async function listPlayerAchievements(
  actor: AuthContext,
): Promise<PlayerAchievementsOverviewDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();
  const policy = await readGamingPolicySettings(prisma);

  const [definitions, unlockedRows] = await Promise.all([
    prisma.achievementDefinition.findMany({
      where: { isEnabled: true },
      include: { game: { select: { name: true } } },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.playerAchievement.findMany({
      where: { playerUserId: actor.userId },
      select: { achievementId: true, unlockedAt: true },
    }),
  ]);

  const unlockedMap = new Map(
    unlockedRows.map((u) => [u.achievementId, u.unlockedAt.toISOString()]),
  );

  let totalNonMonetaryPoints = 0;
  let unlockedCount = 0;

  const items: PlayerAchievementItemDto[] = definitions.map((d) => {
    const unlockedAt = unlockedMap.get(d.id) ?? null;
    const unlocked = unlockedAt !== null;
    if (unlocked) {
      unlockedCount += 1;
      totalNonMonetaryPoints += d.points;
    }
    return {
      id: d.id,
      code: d.code,
      gameId: d.gameId,
      gameName: d.game?.name ?? null,
      title: d.title,
      description: d.description,
      points: d.points,
      requiresVerifiedScore: d.requiresVerifiedScore,
      unlocked,
      unlockedAt,
    };
  });

  return {
    achievementsEnabled: policy.achievementsEnabled,
    totalNonMonetaryPoints,
    unlockedCount,
    totalCount: items.length,
    items,
  };
}
