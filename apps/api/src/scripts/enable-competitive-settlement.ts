import '../config/load-env.js';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { REGISTERED_GAME_SEEDS } from '@caseno/shared/gaming';
import { initializeDefaultGamesCatalog } from '../modules/gaming/catalog-seed.service.js';
import { disconnectPrisma } from '../database/prisma.js';

// Explicit --apply, or one rollout on a production main deployment. Preview builds never write.
async function main() {
  const args = process.argv.slice(2);
  const deploy = args.includes('--deploy');
  if (deploy && (process.env.VERCEL_ENV !== 'production' || process.env.VERCEL_GIT_COMMIT_REF !== 'main')) {
    console.log('Settlement migration skipped outside production main.');
    return;
  }
  const gameAt = args.indexOf('--game');
  const slug = gameAt < 0 ? undefined : args.splice(gameAt, 2)[1];
  const slugs = REGISTERED_GAME_SEEDS.map(s => s.slug);
  if (gameAt >= 0 && (!slug || !slugs.some(s => s === slug))) throw new Error('Unknown game slug');
  if (args.length > 1 || (args.length && !['--apply','--dry-run','--deploy'].includes(args[0]!)) || (deploy && slug)) {
    throw new Error('Use --dry-run or --apply with optional --game <slug>');
  }
  const sql = readFileSync(new URL('../../src/scripts/enable-competitive-settlement.sql', import.meta.url), 'utf8');
  const db = new PrismaClient();
  try {
    // New registered games must exist before the roster transaction. Production main only;
    // this insert-only seed preserves existing settings and creates configuration versions.
    if (deploy) await initializeDefaultGamesCatalog(null);
    await db.$transaction(async tx => {
      if (deploy) await tx.$queryRaw`SELECT set_config('caseno.deploy_once', 'yes', true)`;
      if (slug) await tx.$queryRaw`SELECT set_config('caseno.game_slug', ${slug}, true)`;
      if (deploy || args.includes('--apply')) await tx.$executeRawUnsafe(sql);
      const games = await tx.gameCatalogItem.findMany({
        where: { slug: { in: slug ? [slug] : slugs } },
        select: { slug: true, gameConfig: true, configVersion: true },
      });
      const pending = games.filter(g => {
        const config = g.gameConfig as Record<string, unknown>;
        return config?.walletSettlementEnabled !== true || config?.gameMode !== 'COMPETITIVE';
      }).map(g => g.slug);
      console.log(JSON.stringify({ mode: args[0] ?? '--dry-run', matched: games.length,
        enabled: games.length - pending.length, pending }));
    }, { timeout: 60000 });
  } finally {
    await db.$disconnect();
    if (deploy) await disconnectPrisma();
  }
}
main().catch(error => {
  console.error('Settlement migration failed', error instanceof Error ? error.message : 'Database error');
  process.exitCode = 1;
});
