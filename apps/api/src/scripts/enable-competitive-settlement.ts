/**
 * Controlled, idempotent configuration migration script to enable
 * `walletSettlementEnabled: true` on eligible COMPETITIVE game configurations.
 * Creates a new configuration version (preserving history) and records an AuditLog.
 *
 * Usage:
 *   tsx src/scripts/enable-competitive-settlement.ts [--dry-run | --apply] [--game <slug>]
 */
import { Prisma, PrismaClient } from '@prisma/client';

async function main() {
  const args = process.argv.slice(2);
  const hasDryRun = args.includes('--dry-run');
  const apply = args.includes('--apply');
  if (hasDryRun && apply) {
    throw new Error('Conflicting flags: cannot pass both --dry-run and --apply.');
  }

  let filterSlug: string | undefined;
  const gameIdx = args.indexOf('--game');
  if (gameIdx !== -1) {
    const val = args[gameIdx + 1];
    if (!val || val.startsWith('--')) {
      throw new Error('Missing or invalid value for --game <slug>.');
    }
    filterSlug = val;
  }

  const prisma = new PrismaClient();
  const games = await prisma.gameCatalogItem.findMany({
    where: filterSlug ? { slug: filterSlug } : undefined,
    orderBy: { slug: 'asc' },
  });

  if (filterSlug && games.length === 0) {
    await prisma.$disconnect();
    throw new Error(`Game slug not found: "${filterSlug}"`);
  }

  const report: Array<{ slug: string; before: boolean; after: boolean; versionBefore: number; versionAfter: number; action: string }> = [];

  for (const g of games) {
    const latest = await prisma.gameConfigurationVersion.findFirst({
      where: { gameId: g.id },
      orderBy: { version: 'desc' },
    });
    const raw = ((latest as unknown as { configJson?: Record<string, unknown> } | null)?.configJson ?? {}) as Record<string, unknown>;
    const before = raw.walletSettlementEnabled === true;
    const isCompetitive = raw.gameMode === 'COMPETITIVE';
    const vBefore = latest?.version ?? 0;

    if (!latest || !isCompetitive) {
      report.push({ slug: g.slug, before, after: before, versionBefore: vBefore, versionAfter: vBefore, action: 'SKIP_FREE_PRACTICE' });
      continue;
    }
    if (before) {
      report.push({ slug: g.slug, before: true, after: true, versionBefore: vBefore, versionAfter: vBefore, action: 'NOOP_ALREADY_ENABLED' });
      continue;
    }

    const vAfter = vBefore + 1;
    if (apply) {
      const nextConfig = { ...raw, walletSettlementEnabled: true } as Prisma.InputJsonValue;
      await prisma.$transaction(async (tx) => {
        await tx.gameConfigurationVersion.create({
          data: {
            gameId: g.id,
            version: vAfter,
            configJson: nextConfig,
            changeSummary: 'Enable walletSettlementEnabled=true per owner virtual-coin policy',
          } as unknown as Prisma.GameConfigurationVersionUncheckedCreateInput,
        });
        await tx.auditLog.create({
          data: {
            action: 'GAME_CONFIG_SETTLEMENT_ENABLED',
            targetType: 'GameCatalogItem',
            targetId: g.id,
            metadata: { slug: g.slug, versionBefore: vBefore, versionAfter: vAfter },
          } as unknown as Prisma.AuditLogUncheckedCreateInput,
        });
      });
    }
    report.push({ slug: g.slug, before: false, after: true, versionBefore: vBefore, versionAfter: vAfter, action: apply ? 'APPLIED' : 'DRY_RUN_WOULD_APPLY' });
  }

  console.log(JSON.stringify({ mode: apply ? 'APPLY' : 'DRY_RUN', count: report.length, report }, null, 2));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
