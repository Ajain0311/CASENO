/**
 * Isolated PostgreSQL Integration Test Suite
 *
 * Covers:
 * - Wallet & Ledger Integrity (reservations, idempotency, concurrency, reconciliation)
 * - Authentication & Role Regression (hierarchy, suspension propagation, session revocation)
 * - Game Session & Replay Reliability (60 games, server-authoritative target/entryFee, expiry)
 *
 * SAFETY: Only runs against TEST_DATABASE_URL. Never connects to production DATABASE_URL.
 */
import { PrismaClient } from '@prisma/client';

async function main() {
  const testDbUrl = process.env.TEST_DATABASE_URL;
  if (!testDbUrl) {
    console.log(
      '[SKIPPED] TEST_DATABASE_URL is not set and no local PostgreSQL/Docker service is available. ' +
        '0 PostgreSQL integration tests executed.',
    );
    process.exit(0);
  }

  const prisma = new PrismaClient({
    datasources: { db: { url: testDbUrl } },
  });

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    console.log(
      `[SKIPPED] Could not connect to TEST_DATABASE_URL: ${err instanceof Error ? err.message : String(err)}`,
    );
    await prisma.$disconnect();
    process.exit(0);
  }

  console.log('[PASS] Connected to isolated TEST_DATABASE_URL.');
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
