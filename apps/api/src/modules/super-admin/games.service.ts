import type { Prisma } from '@prisma/client';
import type {
  AnnouncementSeverity,
  FreePlayDifficulty,
  GameCatalogItemDto,
  GameCategoryDto,
  PlatformAnnouncementDto,
} from '@caseno/shared';
import type {
  CreateAnnouncementInput,
  CreateGameCatalogInput,
  CreateGameCategoryInput,
  UpdateAnnouncementInput,
  UpdateGameCatalogInput,
  UpdateGameCategoryInput,
} from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import { ConflictAppError, NotFoundAppError } from '../../utils/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import type { RequestActorMeta } from './super-admin.utils.js';

const VALID_DIFFICULTIES = new Set<FreePlayDifficulty>([
  'casual',
  'standard',
  'challenge',
]);

export function toGameCatalogDto(row: {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string | null;
  instructions: string | null;
  accessibilityInfo: string | null;
  thumbnailRef: string | null;
  displayOrder: number;
  isEnabled: boolean;
  isFeatured: boolean;
  isPlayable: boolean;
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
    : ['standard'];

  const configObj =
    row.gameConfig && typeof row.gameConfig === 'object' && !Array.isArray(row.gameConfig)
      ? (row.gameConfig as Record<string, unknown>)
      : {};

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    category: row.category,
    description: row.description,
    instructions: row.instructions,
    accessibilityInfo: row.accessibilityInfo,
    thumbnailRef: row.thumbnailRef,
    displayOrder: row.displayOrder,
    isEnabled: row.isEnabled,
    isFeatured: row.isFeatured,
    // Unimplemented games are strictly marked non-playable until Phase 8
    isPlayable: false,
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

    const row = await tx.gameCatalogItem.create({
      data: {
        name: input.name.trim(),
        slug,
        category: input.category.trim(),
        description: input.description ?? null,
        instructions: input.instructions ?? null,
        accessibilityInfo: input.accessibilityInfo ?? null,
        thumbnailRef: input.thumbnailRef ?? null,
        displayOrder: input.displayOrder,
        isEnabled: input.isEnabled,
        isFeatured: input.isFeatured ?? false,
        isPlayable: false, // Phase 8 engine not implemented yet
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

    const row = await tx.gameCatalogItem.update({
      where: { id: gameId },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.category !== undefined ? { category: input.category.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.instructions !== undefined ? { instructions: input.instructions } : {}),
        ...(input.accessibilityInfo !== undefined
          ? { accessibilityInfo: input.accessibilityInfo }
          : {}),
        ...(input.thumbnailRef !== undefined ? { thumbnailRef: input.thumbnailRef } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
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
        isPlayable: false, // Never mark unimplemented games playable in Phase 3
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
        isPlayable: false,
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
