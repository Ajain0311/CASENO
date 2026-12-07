import type { Prisma } from '@prisma/client';
import type { FreePlayDifficulty, GameCatalogItemDto } from '@caseno/shared';
import type {
  CreateGameCatalogInput,
  UpdateGameCatalogInput,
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

function toGameCatalogDto(row: {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string | null;
  thumbnailRef: string | null;
  displayOrder: number;
  isEnabled: boolean;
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
    thumbnailRef: row.thumbnailRef,
    displayOrder: row.displayOrder,
    isEnabled: row.isEnabled,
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
        thumbnailRef: input.thumbnailRef ?? null,
        displayOrder: input.displayOrder,
        isEnabled: input.isEnabled,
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
        ...(input.thumbnailRef !== undefined ? { thumbnailRef: input.thumbnailRef } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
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
