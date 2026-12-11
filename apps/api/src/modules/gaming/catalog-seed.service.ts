import type { Prisma } from '@prisma/client';
import { getSettingDefinition } from '@caseno/config';
import {
  GAME_ENGINE_REGISTRY,
  REGISTERED_GAME_SEEDS,
  RETIRED_GAME_ENGINE_SLUGS,
} from '@caseno/shared/gaming';
import type { AuthContext } from '../../types/express.js';
import type { RequestActorMeta } from '../../utils/account-helpers.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';

export interface CatalogSeedSummary {
  inserted: string[];
  skippedExisting: string[];
}

/**
 * Idempotent default game catalog & initial configuration-version seed for all 6
 * implemented Phase 8 free-play engines. Never overwrites existing customized catalog entries.
 */
export async function initializeDefaultGamesCatalog(
  actor: AuthContext | null,
  meta?: RequestActorMeta,
): Promise<CatalogSeedSummary> {
  const prisma = requireDatabase();
  const inserted: string[] = [];
  const skippedExisting: string[] = [];

  const durationSetting = await prisma.systemSetting.findUnique({
    where: { key: 'game.max_session_duration_minutes' },
    select: { value: true },
  });
  const defaultDurationDef = getSettingDefinition('game.max_session_duration_minutes')?.defaultValue;
  const maxSessionDurationMinutes =
    typeof durationSetting?.value === 'number'
      ? durationSetting.value
      : typeof defaultDurationDef === 'number'
        ? defaultDurationDef
        : 60;

  await prisma.$transaction(async (tx) => {
    // Safely deactivate retired casual games while preserving historical records
    await tx.gameCatalogItem.updateMany({
      where: {
        slug: { in: [...RETIRED_GAME_ENGINE_SLUGS] },
      },
      data: {
        isEnabled: false,
        isPlayable: false,
        isFeatured: false,
        updatedByUserId: actor?.userId ?? null,
      },
    });

    for (const seed of REGISTERED_GAME_SEEDS) {
      const existing = await tx.gameCatalogItem.findUnique({
        where: { slug: seed.slug },
        select: { id: true },
      });

      if (existing) {
        skippedExisting.push(seed.slug);
        continue;
      }

      const engineSpec = GAME_ENGINE_REGISTRY[seed.engineKey];
      const defaultMediumConfig = engineSpec.sanitizeConfig({}, 'medium');

      const created = await tx.gameCatalogItem.create({
        data: {
          name: seed.name,
          slug: seed.slug,
          engineKey: seed.engineKey,
          engineVersion: seed.engineVersion,
          category: seed.categorySlug,
          description: seed.description,
          instructions: seed.instructions,
          accessibilityInfo: seed.accessibilityInfo,
          displayOrder: seed.displayOrder,
          isEnabled: true,
          isFeatured: seed.displayOrder <= 3,
          isPlayable: true,
          achievementsEnabled: true,
          maintenanceMode: false,
          supportedDifficulties: [...seed.supportedDifficulties] as Prisma.InputJsonValue,
          gameConfig: defaultMediumConfig as Prisma.InputJsonValue,
          configVersion: 1,
          createdByUserId: actor?.userId ?? null,
          updatedByUserId: actor?.userId ?? null,
        },
      });

      await tx.gameConfigurationVersion.create({
        data: {
          gameId: created.id,
          version: 1,
          engineKey: seed.engineKey,
          engineVersion: seed.engineVersion,
          supportedDifficulties: [...seed.supportedDifficulties] as Prisma.InputJsonValue,
          gameConfig: defaultMediumConfig as Prisma.InputJsonValue,
          maxSessionDurationMinutes,
          achievementsEnabled: true,
          changedByUserId: actor?.userId ?? null,
          changeReason: 'Phase 8 idempotent default game catalog initialization.',
        },
      });

      inserted.push(seed.slug);
    }

    if (actor && inserted.length > 0) {
      await recordAuditLog(tx, {
        actorUserId: actor.userId,
        action: 'GAME_CATALOG_INITIALIZED',
        targetType: 'game_catalog',
        targetId: 'default_engines',
        requestId: meta?.requestId ?? null,
        ipAddress: meta?.ipAddress ?? null,
        userAgent: meta?.userAgent ?? null,
        metadata: { inserted, skippedExisting },
      });
    }
  }, { timeout: 30_000, maxWait: 10_000 });

  return { inserted, skippedExisting };
}

let ensureInFlight: Promise<void> | null = null;
let ensureDoneAt = 0;

/**
 * Insert-only safety net: makes sure every registered engine has a catalog row so new games
 * show up after a deploy without a manual step. Never overwrites existing rows or settings
 * (wallet settlement stays off for new rows until a Super Admin enables it). Cheap and
 * throttled per server instance.
 */
export async function ensureDefaultGamesCatalog(): Promise<void> {
  if (Date.now() - ensureDoneAt < 5 * 60_000) return;
  if (ensureInFlight) return ensureInFlight;
  ensureInFlight = (async () => {
    try {
      const prisma = requireDatabase();
      const existing = await prisma.gameCatalogItem.findMany({
        where: { slug: { in: REGISTERED_GAME_SEEDS.map((s) => s.slug) } },
        select: { slug: true },
      });
      if (existing.length < REGISTERED_GAME_SEEDS.length) {
        await initializeDefaultGamesCatalog(null);
      }
      ensureDoneAt = Date.now();
    } catch (err) {
      // Never block listing on a seeding hiccup; retry on the next request.
      console.error('ensureDefaultGamesCatalog failed', err instanceof Error ? err.message : err);
    } finally {
      ensureInFlight = null;
    }
  })();
  return ensureInFlight;
}
