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

const DEFAULT_CATEGORY_NAMES: Record<string, { name: string; order: number }> = {
  shooting: { name: 'Ocean & Shooting', order: 1 },
  arcade: { name: 'Arcade', order: 2 },
  puzzle: { name: 'Puzzle', order: 3 },
  racing: { name: 'Racing & Action', order: 4 },
  strategy: { name: 'Board & Strategy', order: 5 },
  sports: { name: 'Sports & Skill', order: 6 },
};

export interface CatalogSeedSummary {
  inserted: string[];
  skippedExisting: string[];
}

/**
 * Idempotent default game catalog & initial configuration-version seed for registered
 * virtual-coin games. Never overwrites existing customized catalog entries.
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

    // Insert-only category rows for every category used by a registered engine (never edits
    // existing rows, so a category the Super Admin disabled stays disabled).
    const categorySlugs = [...new Set(REGISTERED_GAME_SEEDS.map((s) => s.categorySlug))];
    await tx.gameCategory.createMany({
      data: categorySlugs.map((slug) => ({
        slug,
        name: DEFAULT_CATEGORY_NAMES[slug]?.name ?? slug,
        displayOrder: DEFAULT_CATEGORY_NAMES[slug]?.order ?? 100,
        isEnabled: true,
      })),
      skipDuplicates: true,
    });

    // Batched (constant query count) so the transaction stays short as the catalog grows.
    const allSlugs = REGISTERED_GAME_SEEDS.map((s) => s.slug);
    const existingRows = await tx.gameCatalogItem.findMany({
      where: { slug: { in: allSlugs } },
      select: { slug: true },
    });
    const have = new Set(existingRows.map((r) => r.slug));
    const missing = REGISTERED_GAME_SEEDS.filter((s) => !have.has(s.slug));
    skippedExisting.push(...REGISTERED_GAME_SEEDS.filter((s) => have.has(s.slug)).map((s) => s.slug));

    if (missing.length > 0) {
      const configs = new Map(
        missing.map((seed) => [seed.slug, GAME_ENGINE_REGISTRY[seed.engineKey]!.sanitizeConfig({ gameMode: 'COMPETITIVE', walletSettlementEnabled: true }, 'medium')]),
      );
      await tx.gameCatalogItem.createMany({
        data: missing.map((seed) => ({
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
          gameConfig: configs.get(seed.slug) as Prisma.InputJsonValue,
          configVersion: 1,
          createdByUserId: actor?.userId ?? null,
          updatedByUserId: actor?.userId ?? null,
        })),
        skipDuplicates: true,
      });
      const createdRows = await tx.gameCatalogItem.findMany({
        where: { slug: { in: missing.map((s) => s.slug) } },
        select: { id: true, slug: true },
      });
      const bySlug = new Map<string, (typeof missing)[number]>(missing.map((s) => [s.slug, s]));
      await tx.gameConfigurationVersion.createMany({
        data: createdRows.map((row) => {
          const seed = bySlug.get(row.slug)!;
          return {
            gameId: row.id,
            version: 1,
            engineKey: seed.engineKey,
            engineVersion: seed.engineVersion,
            supportedDifficulties: [...seed.supportedDifficulties] as Prisma.InputJsonValue,
            gameConfig: configs.get(seed.slug) as Prisma.InputJsonValue,
            maxSessionDurationMinutes,
            achievementsEnabled: true,
            changedByUserId: actor?.userId ?? null,
            changeReason: 'Idempotent default game catalog initialization.',
          };
        }),
        skipDuplicates: true,
      });
      inserted.push(...createdRows.map((r) => r.slug));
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
 * (new games use competitive virtual coins). Cheap and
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
