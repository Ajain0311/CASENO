/**
 * Controlled, idempotent configuration migration script to enable
 * `walletSettlementEnabled: true` on eligible COMPETITIVE game configurations.
 *
 * Usage:
 *   tsx src/scripts/enable-competitive-settlement.ts [--dry-run] [--apply] [--game <slug>]
 */
import { PrismaClient } from '@prisma/client';

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const gameIdx = args.indexOf('--game');
  const filterSlug = gameIdx !== -1 ? args[gameIdx + 1] : undefined;

  const prisma = new PrismaClient();
  const games = await prisma.gameCatalogItem.findMany({
    where: filterSlug ? { slug: filterSlug } : undefined,
    orderBy: { slug: 'asc' },
  });

  const report: Array<{ slug: string; before: boolean; after: boolean; action: string }> = [];

  for (const g of games) {
    const latest = await prisma.gameConfigurationVersion.findFirst({
      where: { gameId: g.id },
      orderBy: { version: 'desc' },
    });
    const raw = ((latest as unknown as { configData?: Record<string, unknown> } | null)?.configData ?? {}) as Record<string, unknown>;
    const before = raw.walletSettlementEnabled === true;
    const isCompetitive = raw.gameMode === 'COMPETITIVE';

    if (!latest || !isCompetitive) {
      report.push({ slug: g.slug, before, after: before, action: 'SKIP_FREE_PRACTICE' });
      continue;
    }
    if (before) {
      report.push({ slug: g.slug, before: true, after: true, action: 'NOOP_ALREADY_ENABLED' });
      continue;
    }

    if (apply) {
      await prisma.$executeRaw`
        UPDATE game_configuration_versions
        SET config_data = jsonb_set(COALESCE(config_data, '{}'::jsonb), '{walletSettlementEnabled}', 'true'::jsonb)
        WHERE id = ${latest.id}
      `;
    }
    report.push({ slug: g.slug, before: false, after: true, action: apply ? 'APPLIED' : 'DRY_RUN_WOULD_APPLY' });
  }

  console.log(JSON.stringify({ mode: apply ? 'APPLY' : 'DRY_RUN', count: report.length, report }, null, 2));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
