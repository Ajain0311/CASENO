/**
 * Administrative reconciliation script for historical stuck game reservations.
 * Default mode: READ-ONLY / DRY RUN.
 * Pass `--apply` to release verified recoverable reservations in bounded batches.
 *
 * Usage:
 *   pnpm --filter @caseno/api exec tsx src/scripts/reconcile-reservations.ts
 *   pnpm --filter @caseno/api exec tsx src/scripts/reconcile-reservations.ts --apply --batch=50
 */
import '../config/load-env.js';
import { PrismaClient } from '@prisma/client';
import { releaseWalletReservationInTx } from '../modules/coins/coin-ledger.engine.js';

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const batchArg = args.find((a) => a.startsWith('--batch='));
const BATCH_SIZE = Math.min(200, Math.max(1, Number(batchArg?.split('=')[1] ?? 50) || 50));

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not configured.');
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient();
  const now = new Date();

  try {
    const candidates = await prisma.gameSession.findMany({
      where: {
        OR: [
          { status: { in: ['EXPIRED', 'ABANDONED', 'INVALIDATED'] }, settlementStatus: 'RESERVED' },
          { status: { in: ['CREATED', 'ACTIVE', 'PAUSED'] }, expiresAt: { lte: now }, settlementStatus: 'RESERVED' },
        ],
      },
      select: {
        id: true,
        playerUserId: true,
        status: true,
        settlementStatus: true,
        entryFee: true,
        expiresAt: true,
      },
      take: BATCH_SIZE,
      orderBy: { createdAt: 'asc' },
    });

    console.log(
      JSON.stringify({
        mode: APPLY ? 'APPLY' : 'DRY_RUN',
        batchSize: BATCH_SIZE,
        recoverableCount: candidates.length,
        candidates: candidates.map((c) => ({
          sessionId: c.id,
          status: c.status,
          settlementStatus: c.settlementStatus,
          entryFee: c.entryFee,
          expiresAt: c.expiresAt.toISOString(),
        })),
      }, null, 2),
    );

    if (!APPLY || candidates.length === 0) {
      return;
    }

    let released = 0;
    let skipped = 0;

    for (const c of candidates) {
      await prisma.$transaction(async (tx) => {
        const [locked] = await tx.$queryRaw<
          Array<{ id: string; status: string; settlement_status: string | null }>
        >`SELECT id, status::text, settlement_status::text FROM game_sessions WHERE id = ${c.id}::uuid FOR UPDATE`;

        if (!locked || locked.settlement_status !== 'RESERVED') {
          skipped += 1;
          return;
        }

        await releaseWalletReservationInTx(tx, {
          gameSessionId: c.id,
          releaseReason: 'RECONCILIATION_RECOVERY',
        });

        await tx.gameSession.update({
          where: { id: c.id },
          data: {
            ...( ['CREATED', 'ACTIVE', 'PAUSED'].includes(locked.status)
              ? { status: 'EXPIRED', completedAt: now, completionReason: 'SESSION_EXPIRED' }
              : {}),
            settlementStatus: 'REFUNDED',
          },
        });
        released += 1;
      });
    }

    console.log(JSON.stringify({ applied: true, released, skipped }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Reconciliation failed:', err);
  process.exitCode = 1;
});
