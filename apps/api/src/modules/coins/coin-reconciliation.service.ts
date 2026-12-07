import type { CoinReconciliationRunDto, PaginationMeta } from '@caseno/shared';
import type { PaginationQuery } from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import type { RequestActorMeta } from '../../utils/account-helpers.js';
import { ForbiddenAppError } from '../../utils/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import { toCoinReconciliationRunDto } from './coin-dto.js';
import { ensureSystemWallets } from './coin-wallet.service.js';

interface DetectedIssueDraft {
  issueType: string;
  severity: 'HIGH' | 'CRITICAL';
  walletId: string | null;
  transactionId: string | null;
  expectedValue: string | null;
  actualValue: string | null;
  description: string;
}

/**
 * Serverless-compatible on-demand reconciliation engine.
 * Compares authoritative double-entry ledger totals against cached wallet balances,
 * verifies balanced transactions, checks spendable non-negativity, and verifies supply.
 * Never automatically overwrites balances to hide discrepancies.
 */
export async function runCoinReconciliation(
  actor: AuthContext,
  meta: RequestActorMeta,
): Promise<CoinReconciliationRunDto> {
  if (actor.role !== 'SUPER_ADMIN') {
    throw new ForbiddenAppError('Only SUPER_ADMIN may run coin reconciliation.');
  }

  const prisma = requireDatabase();
  const startedAt = new Date();

  await prisma.$transaction(async (tx) => {
    await ensureSystemWallets(tx);
  });

  const [
    wallets,
    ledgerAggsByWallet,
    activeReservationsByWallet,
    unbalancedTxRows,
    duplicateRefs,
    issuanceTotalAgg,
    invalidOwnerWallets,
    invalidReturnSettlements,
    transactionsCount,
  ] = await Promise.all([
    prisma.coinWallet.findMany({
      select: {
        id: true,
        accountType: true,
        balance: true,
        reservedBalance: true,
        ownerUserId: true,
      },
    }),
    prisma.$queryRaw<
      Array<{ wallet_id: string; credit_sum: bigint; debit_sum: bigint }>
    >`
      SELECT
        "wallet_id",
        COALESCE(SUM(CASE WHEN "direction" = 'CREDIT' THEN "amount" ELSE 0 END), 0)::bigint AS "credit_sum",
        COALESCE(SUM(CASE WHEN "direction" = 'DEBIT' THEN "amount" ELSE 0 END), 0)::bigint AS "debit_sum"
      FROM "coin_ledger_entries"
      GROUP BY "wallet_id"
    `,
    prisma.$queryRaw<
      Array<{ wallet_id: string; reserved_sum: bigint }>
    >`
      SELECT
        "wallet_id",
        COALESCE(SUM("amount"), 0)::bigint AS "reserved_sum"
      FROM "coin_reservations"
      WHERE "status" = 'ACTIVE'
      GROUP BY "wallet_id"
    `,
    prisma.$queryRaw<
      Array<{
        id: string;
        expected_amount: bigint;
        credit_sum: bigint;
        debit_sum: bigint;
        entry_count: bigint;
      }>
    >`
      SELECT
        t."id",
        t."amount" AS "expected_amount",
        COALESCE(SUM(CASE WHEN e."direction" = 'CREDIT' THEN e."amount" ELSE 0 END), 0)::bigint AS "credit_sum",
        COALESCE(SUM(CASE WHEN e."direction" = 'DEBIT' THEN e."amount" ELSE 0 END), 0)::bigint AS "debit_sum",
        COUNT(e."id")::bigint AS "entry_count"
      FROM "coin_transactions" t
      LEFT JOIN "coin_ledger_entries" e ON e."transaction_id" = t."id"
      WHERE t."status" = 'COMPLETED'
      GROUP BY t."id", t."amount"
      HAVING COUNT(e."id") < 2
         OR COALESCE(SUM(CASE WHEN e."direction" = 'CREDIT' THEN e."amount" ELSE 0 END), 0)
            <> COALESCE(SUM(CASE WHEN e."direction" = 'DEBIT' THEN e."amount" ELSE 0 END), 0)
         OR COALESCE(SUM(CASE WHEN e."direction" = 'CREDIT' THEN e."amount" ELSE 0 END), 0) <> t."amount"
    `,
    prisma.$queryRaw<Array<{ reference_code: string; cnt: bigint }>>`
      SELECT "reference_code", COUNT(*)::bigint AS "cnt"
      FROM "coin_transactions"
      GROUP BY "reference_code"
      HAVING COUNT(*) > 1
    `,
    prisma.coinIssuanceRecord.aggregate({
      _sum: { amount: true },
    }),
    prisma.coinWallet.findMany({
      where: {
        accountType: { in: ['ADMIN', 'PLAYER'] },
        ownerUser: { is: null },
      },
      select: { id: true },
    }),
    prisma.coinReturnRequest.findMany({
      where: {
        status: 'COMPLETED',
        OR: [
          { settlementTransactionId: null },
          { settlementTransaction: { status: { not: 'COMPLETED' } } },
        ],
      },
      select: { id: true, referenceCode: true, settlementTransactionId: true },
    }),
    prisma.coinTransaction.count(),
  ]);

  const ledgerByWallet = new Map(
    ledgerAggsByWallet.map((row) => [
      row.wallet_id,
      BigInt(row.credit_sum) - BigInt(row.debit_sum),
    ]),
  );
  const activeReservationsMap = new Map(
    activeReservationsByWallet.map((row) => [row.wallet_id, BigInt(row.reserved_sum)]),
  );

  const issues: DetectedIssueDraft[] = [];

  let totalTreasuryBalance = 0n;
  let totalIssuedSupply = 0n;
  let totalDistributedBalance = 0n;

  for (const w of wallets) {
    const ledgerDerived = ledgerByWallet.get(w.id) ?? 0n;
    const cached = BigInt(w.balance);
    const cachedReserved = BigInt(w.reservedBalance);
    const expectedReserved = activeReservationsMap.get(w.id) ?? 0n;

    if (cached !== ledgerDerived) {
      issues.push({
        issueType: 'BALANCE_MISMATCH',
        severity: 'CRITICAL',
        walletId: w.id,
        transactionId: null,
        expectedValue: ledgerDerived.toString(10),
        actualValue: cached.toString(10),
        description: `Cached wallet balance (${cached.toString(10)}) disagrees with ledger sum (${ledgerDerived.toString(10)}).`,
      });
    }

    if (cachedReserved !== expectedReserved) {
      issues.push({
        issueType: 'RESERVATION_MISMATCH',
        severity: 'CRITICAL',
        walletId: w.id,
        transactionId: null,
        expectedValue: expectedReserved.toString(10),
        actualValue: cachedReserved.toString(10),
        description: `Cached reserved balance (${cachedReserved.toString(10)}) disagrees with active reservations sum (${expectedReserved.toString(10)}).`,
      });
    }

    if (
      w.accountType !== 'ISSUANCE_CONTRA' &&
      (cachedReserved < 0n || cachedReserved > cached)
    ) {
      issues.push({
        issueType: 'RESERVATION_BOUNDS_VIOLATION',
        severity: 'CRITICAL',
        walletId: w.id,
        transactionId: null,
        expectedValue: `0..${cached.toString(10)}`,
        actualValue: cachedReserved.toString(10),
        description: 'Reserved wallet balance is negative or exceeds posted wallet balance.',
      });
    }

    if (w.accountType !== 'ISSUANCE_CONTRA' && cached < 0n) {
      issues.push({
        issueType: 'BALANCE_MISMATCH',
        severity: 'CRITICAL',
        walletId: w.id,
        transactionId: null,
        expectedValue: '>= 0',
        actualValue: cached.toString(10),
        description: `Spendable wallet (${w.accountType}) has negative balance.`,
      });
    }

    if (w.accountType === 'TREASURY') totalTreasuryBalance += cached;
    if (w.accountType === 'ISSUANCE_CONTRA') {
      totalIssuedSupply = cached < 0n ? -cached : 0n;
    }
    if (w.accountType === 'ADMIN' || w.accountType === 'PLAYER') {
      totalDistributedBalance += cached;
    }
  }

  for (const txRow of unbalancedTxRows) {
    const entryCount = Number(txRow.entry_count);
    issues.push({
      issueType: entryCount < 2 ? 'MISSING_LEDGER_ENTRIES' : 'UNBALANCED_TRANSACTION',
      severity: 'CRITICAL',
      walletId: null,
      transactionId: txRow.id,
      expectedValue: BigInt(txRow.expected_amount).toString(10),
      actualValue: `credit=${BigInt(txRow.credit_sum).toString(10)},debit=${BigInt(txRow.debit_sum).toString(10)},entries=${entryCount}`,
      description: 'Completed transaction has missing or unbalanced double-entry ledger rows.',
    });
  }

  for (const dup of duplicateRefs) {
    issues.push({
      issueType: 'DUPLICATE_REFERENCE',
      severity: 'HIGH',
      walletId: null,
      transactionId: null,
      expectedValue: '1',
      actualValue: dup.cnt.toString(),
      description: `Duplicate transaction reference code detected: ${dup.reference_code}`,
    });
  }

  for (const orphan of invalidOwnerWallets) {
    issues.push({
      issueType: 'INVALID_RELATIONSHIP',
      severity: 'HIGH',
      walletId: orphan.id,
      transactionId: null,
      expectedValue: 'valid owner user',
      actualValue: 'missing owner',
      description: 'Personal wallet is missing its associated owner user.',
    });
  }

  for (const brokenReturn of invalidReturnSettlements) {
    issues.push({
      issueType: 'RETURN_SETTLEMENT_MISMATCH',
      severity: 'CRITICAL',
      walletId: null,
      transactionId: brokenReturn.settlementTransactionId,
      expectedValue: 'COMPLETED CoinTransaction',
      actualValue: brokenReturn.settlementTransactionId ?? 'null',
      description: `Completed return request ${brokenReturn.referenceCode} is missing a valid COMPLETED settlement transaction.`,
    });
  }

  // Supply conservation check: Issued contra == Treasury + Distributed == Sum(IssuanceRecords)
  const issuanceRecordSum = issuanceTotalAgg._sum.amount ?? 0n;
  const circulatingTotal = totalTreasuryBalance + totalDistributedBalance;
  if (totalIssuedSupply !== circulatingTotal || totalIssuedSupply !== issuanceRecordSum) {
    issues.push({
      issueType: 'SUPPLY_MISMATCH',
      severity: 'CRITICAL',
      walletId: null,
      transactionId: null,
      expectedValue: totalIssuedSupply.toString(10),
      actualValue: `circulating=${circulatingTotal.toString(10)},issuanceRecords=${issuanceRecordSum.toString(10)}`,
      description:
        'Total issued contra supply does not equal circulating balances plus issuance records.',
    });
  }

  const completedAt = new Date();
  const status = issues.length === 0 ? 'MATCHED' : 'DISCREPANCY_FOUND';

  const savedRun = await prisma.$transaction(async (tx) => {
    const run = await tx.coinReconciliationRun.create({
      data: {
        triggeredByUserId: actor.userId,
        status,
        walletsChecked: wallets.length,
        transactionsChecked: transactionsCount,
        issuesFound: issues.length,
        totalTreasuryBalance,
        totalIssuedSupply,
        totalDistributedBalance,
        requestId: meta.requestId,
        startedAt,
        completedAt,
      },
    });

    if (issues.length > 0) {
      await tx.coinReconciliationIssue.createMany({
        data: issues.map((issue) => ({
          runId: run.id,
          issueType: issue.issueType,
          severity: issue.severity,
          walletId: issue.walletId,
          transactionId: issue.transactionId,
          expectedValue: issue.expectedValue,
          actualValue: issue.actualValue,
          description: issue.description,
        })),
      });
    }

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: issues.length > 0 ? 'COIN_DISCREPANCY_DETECTED' : 'COIN_RECONCILIATION_RUN',
      targetType: 'coin_reconciliation_run',
      targetId: run.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        status,
        walletsChecked: wallets.length,
        transactionsChecked: transactionsCount,
        issuesFound: issues.length,
      },
    });

    return tx.coinReconciliationRun.findUniqueOrThrow({
      where: { id: run.id },
      include: {
        triggeredByUser: { select: { username: true } },
        issues: { orderBy: { createdAt: 'asc' } },
      },
    });
  });

  return toCoinReconciliationRunDto(savedRun);
}

export async function listCoinReconciliationRuns(
  query: PaginationQuery,
): Promise<{ items: CoinReconciliationRunDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();
  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.coinReconciliationRun.count(),
    prisma.coinReconciliationRun.findMany({
      orderBy: { startedAt: 'desc' },
      skip,
      take: query.pageSize,
      include: {
        triggeredByUser: { select: { username: true } },
        issues: { orderBy: { createdAt: 'asc' } },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  return {
    items: rows.map(toCoinReconciliationRunDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}
