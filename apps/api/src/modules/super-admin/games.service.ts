import { ensureDefaultGamesCatalog } from '../gaming/catalog-seed.service.js';
import { resolveGameConfigSchema } from '../gaming/engine-schemas.js';
import type { Prisma } from '@prisma/client';
import type {
  AnnouncementSeverity,
  FreePlayDifficulty,
  GameCatalogItemDto,
  GameCategoryDto,
  GameResultValidationStatus,
  GameSessionLifecycleStatus,
  PlatformAnnouncementDto,
  SuperAdminFlaggedGameSessionDto,
  SuperAdminGameConfigurationDto,
  SuperAdminGameStatisticsDto,
} from '@caseno/shared';
import {
  getRegisteredGameEngine,
  isRegisteredGameEngine,
  normalizeDifficultyLabel,
} from '@caseno/shared/gaming';
import {
  type CreateAnnouncementInput,
  type CreateGameCatalogInput,
  type CreateGameCategoryInput,
  type UpdateAnnouncementInput,
  type UpdateGameCatalogInput,
  type UpdateGameCategoryInput,
  type UpdateGameConfigurationInput,
} from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import {
  ConflictAppError,
  NotFoundAppError,
  ValidationAppError,
} from '../../utils/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import {
  executeDoubleEntryMovementInTx,
  releaseWalletReservationInTx,
} from '../coins/coin-ledger.engine.js';
import {
  ensureGamePoolWalletInTx,
  readCompetitiveSettings,
} from '../gaming/gaming.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import type { RequestActorMeta } from './super-admin.utils.js';

const VALID_DIFFICULTIES = new Set<FreePlayDifficulty>([
  'casual',
  'standard',
  'challenge',
  'easy',
  'medium',
  'hard',
  'expert',
]);

export function toGameCatalogDto(row: {
  id: string;
  name: string;
  slug: string;
  engineKey: string | null;
  engineVersion: string | null;
  category: string;
  description: string | null;
  instructions: string | null;
  accessibilityInfo: string | null;
  thumbnailRef: string | null;
  displayOrder: number;
  isEnabled: boolean;
  isFeatured: boolean;
  isPlayable: boolean;
  achievementsEnabled: boolean;
  maintenanceMode: boolean;
  supportedDifficulties: Prisma.JsonValue;
  gameConfig: Prisma.JsonValue;
  configVersion: number;
  createdAt: Date;
  updatedAt: Date;
}): GameCatalogItemDto {
  const difficulties: FreePlayDifficulty[] = Array.isArray(row.supportedDifficulties)
    ? row.supportedDifficulties.filter(
        (item): item is FreePlayDifficulty =>
          typeof item === 'string' && VALID_DIFFICULTIES.has(item as FreePlayDifficulty),
      )
    : ['medium'];

  const configObj =
    row.gameConfig && typeof row.gameConfig === 'object' && !Array.isArray(row.gameConfig)
      ? (row.gameConfig as Record<string, unknown>)
      : {};

  const resolvedEngineKey = row.engineKey ?? (isRegisteredGameEngine(row.slug) ? row.slug : null);
  const engineSpec = getRegisteredGameEngine(resolvedEngineKey);
  const engineRegistered = Boolean(engineSpec);

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    engineKey: resolvedEngineKey,
    engineVersion: row.engineVersion ?? engineSpec?.engineVersion ?? null,
    engineRegistered,
    category: row.category,
    description: row.description,
    instructions: row.instructions,
    accessibilityInfo: row.accessibilityInfo,
    thumbnailRef: row.thumbnailRef,
    displayOrder: row.displayOrder,
    isEnabled: row.isEnabled,
    isFeatured: row.isFeatured,
    // Unregistered games stay locked non-playable; registered Phase 8 engines respect isPlayable flag.
    isPlayable: engineRegistered ? row.isPlayable : false,
    achievementsEnabled: row.achievementsEnabled,
    maintenanceMode: row.maintenanceMode,
    supportedDifficulties: difficulties,
    gameConfig: configObj,
    configVersion: row.configVersion,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listGameCatalog(): Promise<GameCatalogItemDto[]> {
  const prisma = requireDatabase();
  await ensureDefaultGamesCatalog();
  const rows = await prisma.gameCatalogItem.findMany({
    orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return rows.map(toGameCatalogDto);
}

export async function createGameCatalogEntry(
  actor: AuthContext,
  input: CreateGameCatalogInput,
  meta: RequestActorMeta,
): Promise<GameCatalogItemDto> {
  const prisma = requireDatabase();
  const slug = input.slug.trim().toLowerCase();

  const created = await prisma.$transaction(async (tx) => {
    const existingSlug = await tx.gameCatalogItem.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (existingSlug) {
      throw new ConflictAppError('A game with this slug already exists.', 'GAME_SLUG_TAKEN');
    }

    if (input.engineKey && !isRegisteredGameEngine(input.engineKey)) {
      throw new ValidationAppError('Unknown game engine key.');
    }
    const resolvedEngineKey =
      input.engineKey ?? (isRegisteredGameEngine(slug) ? slug : null);
    const engineSpec = getRegisteredGameEngine(resolvedEngineKey);
    const canBePlayable = Boolean(engineSpec && input.isPlayable);

    if (input.isPlayable && !engineSpec) {
      throw new ValidationAppError(
        'Only catalog entries linked to a registered Phase 8 engine may be marked playable.',
      );
    }

    // Validate against the engine's own strict schema (the route schema is a generic union), and
    // never allow settlement to be switched on at creation: that only happens through the audited
    // configuration-update path.
    const createSchema = resolveGameConfigSchema(resolvedEngineKey);
    if (createSchema) {
      const check = createSchema.safeParse(input.gameConfig ?? {});
      if (!check.success) {
        throw new ValidationAppError('Invalid game-specific configuration parameters.', [
          { field: 'gameConfig', message: check.error.issues[0]?.message ?? 'Invalid config.' },
        ]);
      }
    }
    if ((input.gameConfig as Record<string, unknown> | undefined)?.walletSettlementEnabled === true) {
      throw new ValidationAppError('Wallet settlement cannot be enabled when creating a game.');
    }

    const row = await tx.gameCatalogItem.create({
      data: {
        name: input.name.trim(),
        slug,
        engineKey: resolvedEngineKey,
        engineVersion: engineSpec?.engineVersion ?? null,
        category: input.category.trim(),
        description: input.description ?? null,
        instructions: input.instructions ?? null,
        accessibilityInfo: input.accessibilityInfo ?? null,
        thumbnailRef: input.thumbnailRef ?? null,
        displayOrder: input.displayOrder,
        isEnabled: input.isEnabled,
        isFeatured: input.isFeatured ?? false,
        isPlayable: canBePlayable,
        achievementsEnabled: input.achievementsEnabled ?? true,
        maintenanceMode: input.maintenanceMode,
        supportedDifficulties: input.supportedDifficulties as Prisma.InputJsonValue,
        gameConfig: input.gameConfig as Prisma.InputJsonValue,
        configVersion: 1,
        createdByUserId: actor.userId,
        updatedByUserId: actor.userId,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'GAME_CATALOG_CREATED',
      targetType: 'game_catalog',
      targetId: row.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        slug: row.slug,
        name: row.name,
        category: row.category,
      },
    });

    return row;
  });

  return toGameCatalogDto(created);
}

export async function updateGameCatalogEntry(
  actor: AuthContext,
  gameId: string,
  input: UpdateGameCatalogInput,
  meta: RequestActorMeta,
): Promise<GameCatalogItemDto> {
  const prisma = requireDatabase();

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.gameCatalogItem.findUnique({
      where: { id: gameId },
    });
    if (!existing) {
      throw new NotFoundAppError('Game catalog entry not found.');
    }

    const configChanged =
      input.supportedDifficulties !== undefined || input.gameConfig !== undefined;

    if (input.engineKey && !isRegisteredGameEngine(input.engineKey)) {
      throw new ValidationAppError('Unknown game engine key.');
    }
    const resolvedEngineKey =
      input.engineKey !== undefined ? input.engineKey : existing.engineKey;
    const engineSpec = getRegisteredGameEngine(resolvedEngineKey);
    if (input.isPlayable === true && !engineSpec) {
      throw new ValidationAppError(
        'Unregistered games cannot be enabled as playable.',
      );
    }

    if (input.gameConfig !== undefined && resolveGameConfigSchema(resolvedEngineKey)) {
      const check = resolveGameConfigSchema(resolvedEngineKey)!.safeParse(input.gameConfig);
      if (!check.success) {
        throw new ValidationAppError('Invalid game-specific configuration parameters.', [
          { field: 'gameConfig', message: check.error.issues[0]?.message ?? 'Invalid config.' },
        ]);
      }
    }

    const row = await tx.gameCatalogItem.update({
      where: { id: gameId },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.engineKey !== undefined
          ? {
              engineKey: input.engineKey,
              engineVersion: engineSpec?.engineVersion ?? null,
            }
          : {}),
        ...(input.category !== undefined ? { category: input.category.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.instructions !== undefined ? { instructions: input.instructions } : {}),
        ...(input.accessibilityInfo !== undefined
          ? { accessibilityInfo: input.accessibilityInfo }
          : {}),
        ...(input.thumbnailRef !== undefined ? { thumbnailRef: input.thumbnailRef } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
        ...(input.isPlayable !== undefined
          ? { isPlayable: engineSpec ? input.isPlayable : false }
          : !engineSpec
            ? { isPlayable: false }
            : {}),
        ...(input.achievementsEnabled !== undefined
          ? { achievementsEnabled: input.achievementsEnabled }
          : {}),
        ...(input.maintenanceMode !== undefined
          ? { maintenanceMode: input.maintenanceMode }
          : {}),
        ...(input.supportedDifficulties !== undefined
          ? {
              supportedDifficulties:
                input.supportedDifficulties as Prisma.InputJsonValue,
            }
          : {}),
        ...(input.gameConfig !== undefined
          ? { gameConfig: input.gameConfig as Prisma.InputJsonValue }
          : {}),
        ...(configChanged ? { configVersion: existing.configVersion + 1 } : {}),
        updatedByUserId: actor.userId,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'GAME_CATALOG_UPDATED',
      targetType: 'game_catalog',
      targetId: row.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        slug: row.slug,
        configVersion: row.configVersion,
      },
    });

    return row;
  });

  return toGameCatalogDto(updated);
}

export async function setGameCatalogEnabled(
  actor: AuthContext,
  gameId: string,
  isEnabled: boolean,
  meta: RequestActorMeta,
): Promise<GameCatalogItemDto> {
  const prisma = requireDatabase();

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.gameCatalogItem.findUnique({
      where: { id: gameId },
      select: { id: true, slug: true },
    });
    if (!existing) {
      throw new NotFoundAppError('Game catalog entry not found.');
    }

    const row = await tx.gameCatalogItem.update({
      where: { id: gameId },
      data: {
        isEnabled,
        updatedByUserId: actor.userId,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: isEnabled ? 'GAME_CATALOG_ENABLED' : 'GAME_CATALOG_DISABLED',
      targetType: 'game_catalog',
      targetId: row.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { slug: row.slug, isEnabled },
    });

    return row;
  });

  return toGameCatalogDto(updated);
}

export async function reorderGameCatalog(
  actor: AuthContext,
  orderedIds: string[],
  meta: RequestActorMeta,
): Promise<GameCatalogItemDto[]> {
  const prisma = requireDatabase();

  await prisma.$transaction(async (tx) => {
    for (let index = 0; index < orderedIds.length; index += 1) {
      const id = orderedIds[index]!;
      await tx.gameCatalogItem.updateMany({
        where: { id },
        data: { displayOrder: index, updatedByUserId: actor.userId },
      });
    }

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'GAME_CATALOG_REORDERED',
      targetType: 'game_catalog',
      targetId: 'catalog',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { count: orderedIds.length },
    });
  });

  return listGameCatalog();
}

// =============================================================================
// Phase 7 — Configurable Game Categories & Platform Announcements
// =============================================================================

export function toGameCategoryDto(
  row: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    iconKey: string | null;
    displayOrder: number;
    isEnabled: boolean;
    createdAt: Date;
    updatedAt: Date;
  },
  gameCount?: number,
): GameCategoryDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    iconKey: row.iconKey,
    displayOrder: row.displayOrder,
    isEnabled: row.isEnabled,
    ...(gameCount !== undefined ? { gameCount } : {}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listGameCategories(): Promise<GameCategoryDto[]> {
  const prisma = requireDatabase();
  const rows = await prisma.gameCategory.findMany({
    orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
  });
  return rows.map((r) => toGameCategoryDto(r));
}

export async function createGameCategory(
  actor: AuthContext,
  input: CreateGameCategoryInput,
  meta: RequestActorMeta,
): Promise<GameCategoryDto> {
  const prisma = requireDatabase();
  const slug = input.slug.trim().toLowerCase();

  const row = await prisma.$transaction(async (tx) => {
    const existing = await tx.gameCategory.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictAppError('Category slug already exists.', 'CATEGORY_SLUG_TAKEN');
    }

    const created = await tx.gameCategory.create({
      data: {
        slug,
        name: input.name.trim(),
        description: input.description ?? null,
        iconKey: input.iconKey ?? null,
        displayOrder: input.displayOrder,
        isEnabled: input.isEnabled,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'GAME_CATEGORY_CREATED',
      targetType: 'game_category',
      targetId: created.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { slug: created.slug, name: created.name },
    });

    return created;
  });

  return toGameCategoryDto(row);
}

export async function updateGameCategory(
  actor: AuthContext,
  categoryId: string,
  input: UpdateGameCategoryInput,
  meta: RequestActorMeta,
): Promise<GameCategoryDto> {
  const prisma = requireDatabase();

  const row = await prisma.$transaction(async (tx) => {
    const existing = await tx.gameCategory.findUnique({ where: { id: categoryId } });
    if (!existing) {
      throw new NotFoundAppError('Game category not found.');
    }

    const updated = await tx.gameCategory.update({
      where: { id: categoryId },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.iconKey !== undefined ? { iconKey: input.iconKey } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'GAME_CATEGORY_UPDATED',
      targetType: 'game_category',
      targetId: updated.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { slug: updated.slug, isEnabled: updated.isEnabled },
    });

    return updated;
  });

  return toGameCategoryDto(row);
}

export async function reorderGameCategories(
  actor: AuthContext,
  orderedIds: string[],
  meta: RequestActorMeta,
): Promise<GameCategoryDto[]> {
  const prisma = requireDatabase();

  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < orderedIds.length; i += 1) {
      await tx.gameCategory.updateMany({
        where: { id: orderedIds[i]! },
        data: { displayOrder: i },
      });
    }

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'GAME_CATEGORY_REORDERED',
      targetType: 'game_category',
      targetId: 'categories',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { count: orderedIds.length },
    });
  });

  return listGameCategories();
}

export function toPlatformAnnouncementDto(row: {
  id: string;
  title: string;
  body: string;
  severity: string;
  isActive: boolean;
  startsAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): PlatformAnnouncementDto {
  const severity: AnnouncementSeverity =
    row.severity === 'NOTICE' || row.severity === 'MAINTENANCE' ? row.severity : 'INFO';
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    severity,
    isActive: row.isActive,
    startsAt: row.startsAt ? row.startsAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listPlatformAnnouncements(): Promise<PlatformAnnouncementDto[]> {
  const prisma = requireDatabase();
  const rows = await prisma.platformAnnouncement.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toPlatformAnnouncementDto);
}

export async function createPlatformAnnouncement(
  actor: AuthContext,
  input: CreateAnnouncementInput,
  meta: RequestActorMeta,
): Promise<PlatformAnnouncementDto> {
  const prisma = requireDatabase();

  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.platformAnnouncement.create({
      data: {
        title: input.title.trim(),
        body: input.body.trim(),
        severity: input.severity,
        isActive: input.isActive,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        createdByUserId: actor.userId,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ANNOUNCEMENT_CREATED',
      targetType: 'platform_announcement',
      targetId: created.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { title: created.title, severity: created.severity },
    });

    return created;
  });

  return toPlatformAnnouncementDto(row);
}

export async function updatePlatformAnnouncement(
  actor: AuthContext,
  announcementId: string,
  input: UpdateAnnouncementInput,
  meta: RequestActorMeta,
): Promise<PlatformAnnouncementDto> {
  const prisma = requireDatabase();

  const row = await prisma.$transaction(async (tx) => {
    const existing = await tx.platformAnnouncement.findUnique({
      where: { id: announcementId },
    });
    if (!existing) {
      throw new NotFoundAppError('Announcement not found.');
    }

    const updated = await tx.platformAnnouncement.update({
      where: { id: announcementId },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.body !== undefined ? { body: input.body.trim() } : {}),
        ...(input.severity !== undefined ? { severity: input.severity } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.startsAt !== undefined
          ? { startsAt: input.startsAt ? new Date(input.startsAt) : null }
          : {}),
        ...(input.expiresAt !== undefined
          ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }
          : {}),
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ANNOUNCEMENT_UPDATED',
      targetType: 'platform_announcement',
      targetId: updated.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { title: updated.title, isActive: updated.isActive },
    });

    return updated;
  });

  return toPlatformAnnouncementDto(row);
}

export async function deletePlatformAnnouncement(
  actor: AuthContext,
  announcementId: string,
  meta: RequestActorMeta,
): Promise<{ deleted: true }> {
  const prisma = requireDatabase();

  await prisma.$transaction(async (tx) => {
    const existing = await tx.platformAnnouncement.findUnique({
      where: { id: announcementId },
    });
    if (!existing) {
      throw new NotFoundAppError('Announcement not found.');
    }

    await tx.platformAnnouncement.delete({ where: { id: announcementId } });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ANNOUNCEMENT_DELETED',
      targetType: 'platform_announcement',
      targetId: announcementId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { title: existing.title },
    });
  });

  return { deleted: true };
}

// =============================================================================
// Phase 8 — Super Admin Game Statistics & Versioned Engine Configuration
// =============================================================================

export async function getSuperAdminGameStatistics(
  gameId: string,
): Promise<SuperAdminGameStatisticsDto> {
  const prisma = requireDatabase();
  const game = await prisma.gameCatalogItem.findUnique({ where: { id: gameId } });
  if (!game) {
    throw new NotFoundAppError('Game catalog entry not found.');
  }

  const baseWhere = { gameId };
  const [
    totalSessions,
    activeOrPausedSessions,
    completedSessions,
    abandonedSessions,
    expiredSessions,
    invalidatedSessions,
    verifiedResults,
    clientReportedResults,
    validationFailures,
    recentRows,
  ] = await Promise.all([
    prisma.gameSession.count({ where: baseWhere }),
    prisma.gameSession.count({
      where: { ...baseWhere, status: { in: ['CREATED', 'ACTIVE', 'PAUSED'] } },
    }),
    prisma.gameSession.count({ where: { ...baseWhere, status: 'COMPLETED' } }),
    prisma.gameSession.count({ where: { ...baseWhere, status: 'ABANDONED' } }),
    prisma.gameSession.count({ where: { ...baseWhere, status: 'EXPIRED' } }),
    prisma.gameSession.count({ where: { ...baseWhere, status: 'INVALIDATED' } }),
    prisma.gameResult.count({ where: { ...baseWhere, validationStatus: 'VERIFIED' } }),
    prisma.gameResult.count({ where: { ...baseWhere, validationStatus: 'CLIENT_REPORTED' } }),
    prisma.gameResult.count({
      where: { ...baseWhere, validationStatus: { in: ['REJECTED', 'FLAGGED'] } },
    }),
    prisma.gameSession.findMany({
      where: baseWhere,
      include: {
        playerUser: { select: { username: true } },
      },
      orderBy: { startedAt: 'desc' },
      take: 15,
    }),
  ]);

  return {
    game: toGameCatalogDto(game),
    counts: {
      totalSessions,
      activeOrPausedSessions,
      completedSessions,
      abandonedSessions,
      expiredSessions,
      invalidatedSessions,
      verifiedResults,
      clientReportedResults,
      validationFailures,
    },
    recentSessions: recentRows.map((s) => ({
      sessionId: s.id,
      referenceCode: s.referenceCode,
      playerUsername: s.playerUser.username,
      difficulty: s.difficulty,
      status: s.status as GameSessionLifecycleStatus,
      validationStatus: s.validationStatus as GameResultValidationStatus,
      validatedScore: s.validatedScore,
      durationSeconds: s.durationSeconds,
      startedAt: s.startedAt.toISOString(),
      completedAt: s.completedAt ? s.completedAt.toISOString() : null,
    })),
  };
}

export async function getSuperAdminGameConfiguration(
  gameId: string,
): Promise<SuperAdminGameConfigurationDto> {
  const prisma = requireDatabase();
  const [game, historyRows] = await Promise.all([
    prisma.gameCatalogItem.findUnique({ where: { id: gameId } }),
    prisma.gameConfigurationVersion.findMany({
      where: { gameId },
      include: {
        changedByUser: { select: { username: true } },
      },
      orderBy: { version: 'desc' },
      take: 20,
    }),
  ]);
  if (!game) {
    throw new NotFoundAppError('Game catalog entry not found.');
  }

  const resolvedEngineKey =
    game.engineKey ?? (isRegisteredGameEngine(game.slug) ? game.slug : null);
  const engineSpec = getRegisteredGameEngine(resolvedEngineKey);

  return {
    game: toGameCatalogDto(game),
    engineSpec: engineSpec
      ? {
          registered: true,
          engineKey: engineSpec.seed.engineKey,
          engineVersion: engineSpec.engineVersion,
          validationMode: engineSpec.seed.validationMode,
          supportedDifficulties: [...engineSpec.seed.supportedDifficulties],
          presets: engineSpec.difficultyPresets,
        }
      : {
          registered: false,
          engineKey: null,
          engineVersion: null,
          validationMode: null,
          supportedDifficulties: [],
          presets: {},
        },
    history: historyRows.map((h) => ({
      id: h.id,
      version: h.version,
      engineKey: h.engineKey,
      engineVersion: h.engineVersion,
      supportedDifficulties: Array.isArray(h.supportedDifficulties)
        ? (h.supportedDifficulties as FreePlayDifficulty[])
        : [],
      gameConfig:
        h.gameConfig && typeof h.gameConfig === 'object' && !Array.isArray(h.gameConfig)
          ? (h.gameConfig as Record<string, unknown>)
          : {},
      maxSessionDurationMinutes: h.maxSessionDurationMinutes,
      achievementsEnabled: h.achievementsEnabled,
      changedByUsername: h.changedByUser?.username ?? null,
      changeReason: h.changeReason,
      createdAt: h.createdAt.toISOString(),
    })),
  };
}

export async function updateSuperAdminGameConfiguration(
  actor: AuthContext,
  gameId: string,
  input: UpdateGameConfigurationInput,
  meta: RequestActorMeta,
): Promise<SuperAdminGameConfigurationDto> {
  const prisma = requireDatabase();

  await prisma.$transaction(async (tx) => {
    const existing = await tx.gameCatalogItem.findUnique({ where: { id: gameId } });
    if (!existing) {
      throw new NotFoundAppError('Game catalog entry not found.');
    }

    const resolvedEngineKey =
      existing.engineKey ?? (isRegisteredGameEngine(existing.slug) ? existing.slug : null);
    const engineSpec = getRegisteredGameEngine(resolvedEngineKey);

    if (input.isPlayable === true && !engineSpec) {
      throw new ValidationAppError(
        'Cannot mark an unregistered game catalog item as playable.',
      );
    }

    let sanitizedConfig: Record<string, unknown> =
      existing.gameConfig &&
      typeof existing.gameConfig === 'object' &&
      !Array.isArray(existing.gameConfig)
        ? (existing.gameConfig as Record<string, unknown>)
        : {};

    if (input.gameConfig !== undefined) {
      if (resolveGameConfigSchema(resolvedEngineKey)) {
        const schemaCheck = resolveGameConfigSchema(resolvedEngineKey)!.safeParse(
          input.gameConfig,
        );
        if (!schemaCheck.success) {
          throw new ValidationAppError('Unsafe or invalid game configuration payload.', [
            {
              field: 'gameConfig',
              message: schemaCheck.error.issues[0]?.message ?? 'Invalid configuration.',
            },
          ]);
        }
        sanitizedConfig = schemaCheck.data as Record<string, unknown>;
      } else {
        throw new ValidationAppError(
          'No registered engine configuration schema found for this title.',
        );
      }
    }

    const nextVersion = existing.configVersion + 1;
    const nextSupported =
      input.supportedDifficulties !== undefined
        ? input.supportedDifficulties.map((d) => normalizeDifficultyLabel(d))
        : (existing.supportedDifficulties as string[]);

    const updated = await tx.gameCatalogItem.update({
      where: { id: gameId },
      data: {
        ...(input.isPlayable !== undefined
          ? { isPlayable: engineSpec ? input.isPlayable : false }
          : {}),
        ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
        ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
        ...(input.maintenanceMode !== undefined
          ? { maintenanceMode: input.maintenanceMode }
          : {}),
        ...(input.achievementsEnabled !== undefined
          ? { achievementsEnabled: input.achievementsEnabled }
          : {}),
        ...(input.displayOrder !== undefined
          ? { displayOrder: input.displayOrder }
          : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.instructions !== undefined
          ? { instructions: input.instructions }
          : {}),
        ...(input.accessibilityInfo !== undefined
          ? { accessibilityInfo: input.accessibilityInfo }
          : {}),
        ...(input.thumbnailRef !== undefined
          ? { thumbnailRef: input.thumbnailRef }
          : {}),
        ...(resolvedEngineKey ? { engineKey: resolvedEngineKey } : {}),
        ...(engineSpec ? { engineVersion: engineSpec.engineVersion } : {}),
        supportedDifficulties: nextSupported as Prisma.InputJsonValue,
        gameConfig: sanitizedConfig as Prisma.InputJsonValue,
        configVersion: nextVersion,
        updatedByUserId: actor.userId,
      },
    });

    await tx.gameConfigurationVersion.create({
      data: {
        gameId: updated.id,
        version: nextVersion,
        engineKey: resolvedEngineKey ?? existing.slug,
        engineVersion: engineSpec?.engineVersion ?? '0.0.0',
        supportedDifficulties: nextSupported as Prisma.InputJsonValue,
        gameConfig: sanitizedConfig as Prisma.InputJsonValue,
        maxSessionDurationMinutes: input.maxSessionDurationMinutes ?? 60,
        achievementsEnabled: updated.achievementsEnabled,
        changedByUserId: actor.userId,
        changeReason: input.changeReason ?? 'Super Admin updated game configuration.',
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'GAME_CATALOG_CONFIG_UPDATED',
      targetType: 'game_catalog',
      targetId: updated.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        slug: updated.slug,
        configVersion: nextVersion,
        isPlayable: updated.isPlayable,
        isEnabled: updated.isEnabled,
        maintenanceMode: updated.maintenanceMode,
        achievementsEnabled: updated.achievementsEnabled,
      },
    });
  });

  return getSuperAdminGameConfiguration(gameId);
}

export async function listSuperAdminFlaggedGameSessions(
  limit = 50,
): Promise<SuperAdminFlaggedGameSessionDto[]> {
  const prisma = requireDatabase();
  const rows = await prisma.gameResult.findMany({
    where: {
      OR: [
        { validationStatus: { in: ['FLAGGED', 'REJECTED'] } },
        { session: { validationStatus: { in: ['FLAGGED', 'REJECTED'] } } },
      ],
    },
    orderBy: { completedAt: 'desc' },
    take: Math.min(100, Math.max(1, limit)),
    include: {
      session: { select: { referenceCode: true, settlementStatus: true, validationStatus: true } },
      playerUser: { select: { username: true } },
      game: { select: { name: true } },
    },
  });

  return rows.map((r) => {
    const summary =
      r.payloadSummary && typeof r.payloadSummary === 'object' && !Array.isArray(r.payloadSummary)
        ? (r.payloadSummary as Record<string, unknown>)
        : {};
    return {
      sessionId: r.sessionId,
      referenceCode: r.session.referenceCode,
      playerUserId: r.playerUserId,
      playerUsername: r.playerUser.username,
      gameId: r.gameId,
      gameName: r.game.name,
      outcome: r.outcome,
      reportedScore: r.reportedScore,
      validatedScore: r.validatedScore,
      validationStatus: r.session.validationStatus as GameResultValidationStatus,
      settlementStatus: r.session.settlementStatus,
      validationNotes: r.validationNotes,
      accuracyPct: typeof summary.accuracyPct === 'number' ? summary.accuracyPct : null,
      shotsPerMinute: typeof summary.shotsPerMinute === 'number' ? summary.shotsPerMinute : null,
      playerWinRatePct: typeof summary.playerWinRatePct === 'number' ? summary.playerWinRatePct : null,
      completedAt: r.completedAt.toISOString(),
    };
  });
}

export async function reviewSuperAdminFlaggedGameSession(
  actor: AuthContext,
  sessionId: string,
  decision: 'APPROVE' | 'VOID',
  reason: string,
  meta: RequestActorMeta,
): Promise<{ sessionId: string; settlementStatus: string; validationStatus: GameResultValidationStatus }> {
  const prisma = requireDatabase();
  const trimmedReason = reason.trim() || `Super Admin ${decision.toLowerCase()} flagged session.`;

  return prisma.$transaction(
    async (tx) => {
      const [locked] = await tx.$queryRaw<
        Array<{ id: string; settlement_status: string; validation_status: string }>
      >`SELECT id, settlement_status, validation_status::text FROM game_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;

      if (!locked) {
        throw new NotFoundAppError('Game session not found.');
      }

      const session = await tx.gameSession.findUniqueOrThrow({
        where: { id: sessionId },
        include: { result: true },
      });

      if (session.settlementStatus !== 'HELD' && session.validationStatus !== 'FLAGGED') {
        throw new ConflictAppError(
          'Session is not awaiting flagged review.',
          'SESSION_NOT_HELD',
        );
      }

      let nextSettlementStatus = session.settlementStatus;
      let nextValidationStatus: GameResultValidationStatus =
        decision === 'APPROVE' ? 'VERIFIED' : 'REJECTED';
      let payoutAmountBigInt = session.payoutAmount;

      if (session.settlementStatus === 'HELD' && session.entryFee > 0n) {
        const reservation = await tx.coinReservation.findUnique({
          where: { gameSessionId: session.id },
          select: { id: true, walletId: true, status: true },
        });
        if (!reservation || reservation.status !== 'ACTIVE') {
          throw new ConflictAppError(
            'Active reservation missing for HELD session.',
            'RESERVATION_MISSING',
          );
        }

        if (decision === 'VOID') {
          await releaseWalletReservationInTx(tx, {
            gameSessionId: session.id,
            releaseReason: `ADMIN_VOIDED:${trimmedReason}`.slice(0, 200),
          });
          nextSettlementStatus = 'REFUNDED';
          payoutAmountBigInt = 0n;
        } else {
          const gamePool = await ensureGamePoolWalletInTx(tx);
          const entryTx = await executeDoubleEntryMovementInTx(tx, {
            actorUserId: session.playerUserId,
            transactionType: 'GAME_ENTRY',
            idempotencyScope: 'GAME_ENTRY',
            idempotencyKey: session.id,
            requestFingerprint: `game-entry:${session.id}`,
            configVersion: session.configVersion,
            remarks: `Approved held entry for ${session.referenceCode}`,
            meta,
            consumeReservation: {
              reservationId: reservation.id,
              walletId: reservation.walletId,
              amount: session.entryFee,
            },
            prepareWalletsAndValidate: async () => ({
              sourceWalletId: reservation.walletId,
              destinationWalletId: gamePool.id,
              amount: session.entryFee,
              auditAction: 'GAME_ENTRY_SETTLED',
            }),
          });

          if (session.result?.outcome === 'WIN') {
            const configObj =
              session.configSnapshot && typeof session.configSnapshot === 'object' && !Array.isArray(session.configSnapshot)
                ? (session.configSnapshot as Record<string, unknown>)
                : {};
            const competitive = readCompetitiveSettings(configObj);
            const rawPayout = Math.round(Number(session.entryFee) * competitive.winPayoutMultiplier);
            let cappedPayout = Math.min(rawPayout, competitive.maxPayoutPerSession);

            const startOfDay = new Date();
            startOfDay.setUTCHours(0, 0, 0, 0);
            const [todayEntriesAgg, todayPayoutsAgg] = await Promise.all([
              tx.coinTransaction.aggregate({
                where: { actorUserId: session.playerUserId, transactionType: 'GAME_ENTRY', createdAt: { gte: startOfDay } },
                _sum: { amount: true },
              }),
              tx.coinTransaction.aggregate({
                where: { actorUserId: session.playerUserId, transactionType: 'GAME_PAYOUT', createdAt: { gte: startOfDay } },
                _sum: { amount: true },
              }),
            ]);
            const currentNetWin = Number(todayPayoutsAgg._sum.amount ?? 0n) - Number(todayEntriesAgg._sum.amount ?? 0n);
            const remainingNetCap = Math.max(0, competitive.dailyNetWinCap - currentNetWin);
            cappedPayout = Math.min(cappedPayout, remainingNetCap);

            if (cappedPayout > 0) {
              payoutAmountBigInt = BigInt(cappedPayout);
              await executeDoubleEntryMovementInTx(tx, {
                actorUserId: session.playerUserId,
                transactionType: 'GAME_PAYOUT',
                idempotencyScope: 'GAME_PAYOUT',
                idempotencyKey: session.id,
                requestFingerprint: `game-payout:${session.id}`,
                configVersion: session.configVersion,
                remarks: `Approved held payout for ${session.referenceCode}`,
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
            nextSettlementStatus = 'SETTLED_WIN';
          } else {
            nextSettlementStatus = 'SETTLED_LOSS';
          }
        }
      }

      await tx.gameSession.update({
        where: { id: session.id },
        data: {
          validationStatus: nextValidationStatus,
          settlementStatus: nextSettlementStatus,
          payoutAmount: payoutAmountBigInt,
          completionReason: `${decision}: ${trimmedReason}`.slice(0, 64),
          ...(decision === 'VOID' ? { status: 'INVALIDATED', validatedScore: 0 } : {}),
        },
      });

      await recordAuditLog(tx, {
        actorUserId: actor.userId,
        action: decision === 'APPROVE' ? 'FLAGGED_SESSION_APPROVED' : 'FLAGGED_SESSION_VOIDED',
        targetType: 'game_session',
        targetId: session.id,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          decision,
          reason: trimmedReason,
          nextSettlementStatus,
          nextValidationStatus,
          payoutAmount: Number(payoutAmountBigInt),
        },
      });

      return {
        sessionId: session.id,
        settlementStatus: nextSettlementStatus,
        validationStatus: nextValidationStatus,
      };
    },
    { isolationLevel: 'Serializable', timeout: 15_000 },
  );
}
