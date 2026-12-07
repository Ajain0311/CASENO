import { randomUUID } from 'node:crypto';
import type { CoinTransactionType, Prisma, PrismaClient } from '@prisma/client';
import type { CoinTransactionDetailDto } from '@caseno/shared';
import type { RequestActorMeta } from '../../utils/account-helpers.js';
import {
  AppError,
  ConflictAppError,
  ValidationAppError,
} from '../../utils/errors.js';
import { recordAuditLog, recordAuditLogBestEffort } from '../audit/audit.service.js';
import {
  computeLedgerEntryHash,
  generateTransactionReference,
} from './coin-amounts.js';
import { toCoinTransactionDetailDto } from './coin-dto.js';

const MAX_SERIALIZATION_RETRIES = 3;

interface LockedWalletRow {
  id: string;
  account_type: 'TREASURY' | 'ISSUANCE_CONTRA' | 'ADMIN' | 'PLAYER';
  balance: bigint;
  version: number;
}

export interface ExecuteDoubleEntryParams {
  actorUserId: string;
  transactionType: CoinTransactionType;
  idempotencyScope: string;
  idempotencyKey: string;
  requestFingerprint: string;
  configVersion: number;
  remarks: string | null;
  meta: RequestActorMeta;
  relatedTransactionId?: string | null;
  issuanceReason?: string;
  prepareWalletsAndValidate: (tx: Prisma.TransactionClient) => Promise<{
    sourceWalletId: string;
    destinationWalletId: string;
    amount: bigint;
    auditAction: 'COIN_ISSUED' | 'COIN_ALLOCATED' | 'COIN_COMPENSATING_ADJUSTMENT';
    auditMetadata?: Record<string, unknown>;
  }>;
}

function isRetryablePgConflict(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const maybe = error as { code?: string; meta?: { code?: string } };
  const pgCode = maybe.meta?.code ?? maybe.code;
  return pgCode === '40001' || pgCode === '40P01' || pgCode === 'P2034';
}

const TRANSACTION_DETAIL_INCLUDE = {
  actorUser: { select: { username: true } },
  sourceWallet: {
    select: {
      accountType: true,
      ownerUser: { select: { username: true } },
    },
  },
  destinationWallet: {
    select: {
      accountType: true,
      ownerUser: { select: { username: true } },
    },
  },
  ledgerEntries: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      wallet: {
        select: {
          accountType: true,
          ownerUser: { select: { username: true } },
        },
      },
    },
  },
} as const;

/**
 * Authoritative double-entry accounting engine.
 * All virtual coin balance mutations across the entire platform MUST execute
 * through this function inside a Serializable PostgreSQL transaction.
 */
export async function executeDoubleEntryMovement(
  prisma: PrismaClient,
  params: ExecuteDoubleEntryParams,
): Promise<CoinTransactionDetailDto> {
  let attempt = 0;

  while (attempt < MAX_SERIALIZATION_RETRIES) {
    attempt += 1;

    try {
      return await prisma.$transaction(
        async (tx) => {
          // 1. Atomic idempotency check inside the Serializable transaction
          const existingTx = await tx.coinTransaction.findUnique({
            where: {
              actorUserId_idempotencyScope_idempotencyKey: {
                actorUserId: params.actorUserId,
                idempotencyScope: params.idempotencyScope,
                idempotencyKey: params.idempotencyKey,
              },
            },
            include: TRANSACTION_DETAIL_INCLUDE,
          });

          if (existingTx) {
            if (existingTx.requestFingerprint !== params.requestFingerprint) {
              await recordAuditLogBestEffort(prisma, {
                actorUserId: params.actorUserId,
                action: 'COIN_DUPLICATE_CONFLICT',
                targetType: 'coin_transaction',
                targetId: existingTx.id,
                requestId: params.meta.requestId,
                ipAddress: params.meta.ipAddress,
                userAgent: params.meta.userAgent,
                metadata: {
                  idempotencyScope: params.idempotencyScope,
                  reason: 'PAYLOAD_FINGERPRINT_MISMATCH',
                },
              });
              throw new ConflictAppError(
                'Idempotency key has already been used with a different request payload.',
                'IDEMPOTENCY_PAYLOAD_MISMATCH',
              );
            }

            return toCoinTransactionDetailDto(existingTx, true);
          }

          // 2. Domain & business-limit validation + wallet resolution
          const prepared = await params.prepareWalletsAndValidate(tx);
          if (prepared.sourceWalletId === prepared.destinationWalletId) {
            throw new ValidationAppError('Source and destination wallets must differ.');
          }
          if (prepared.amount <= 0n) {
            throw new ValidationAppError('Transaction amount must be positive.');
          }

          // 3. Deterministic UUID-ordered FOR UPDATE locks prevent deadlocks
          const orderedIds = [
            prepared.sourceWalletId,
            prepared.destinationWalletId,
          ].sort((a, b) => a.localeCompare(b));

          const lockedRows = await tx.$queryRaw<LockedWalletRow[]>`
            SELECT "id", "account_type"::text AS "account_type", "balance", "version"
            FROM "coin_wallets"
            WHERE "id" IN (${orderedIds[0]}::uuid, ${orderedIds[1]}::uuid)
            ORDER BY "id" ASC
            FOR UPDATE
          `;

          const sourceWallet = lockedRows.find(
            (w) => w.id === prepared.sourceWalletId,
          );
          const destWallet = lockedRows.find(
            (w) => w.id === prepared.destinationWalletId,
          );

          if (!sourceWallet || !destWallet) {
            throw new ValidationAppError('Required virtual coin wallet was not found.');
          }

          const sourceBalance = BigInt(sourceWallet.balance);
          const destBalance = BigInt(destWallet.balance);

          // 4. Enforce non-negative spendable balance
          if (
            sourceWallet.account_type !== 'ISSUANCE_CONTRA' &&
            sourceBalance < prepared.amount
          ) {
            throw new AppError(
              422,
              'INSUFFICIENT_BALANCE',
              'Insufficient virtual coin balance for this allocation.',
            );
          }

          // 5. Fetch previous entry hashes for per-wallet tamper-evidence chaining
          const [lastSourceEntry, lastDestEntry] = await Promise.all([
            tx.coinLedgerEntry.findFirst({
              where: { walletId: sourceWallet.id },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              select: { entryHash: true },
            }),
            tx.coinLedgerEntry.findFirst({
              where: { walletId: destWallet.id },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              select: { entryHash: true },
            }),
          ]);

          const now = new Date();
          const nowIso = now.toISOString();
          const transactionId = randomUUID();
          const referenceCode = generateTransactionReference(
            params.transactionType === 'TREASURY_ISSUANCE'
              ? 'ISS'
              : params.transactionType === 'COMPENSATING_ADJUSTMENT'
                ? 'CMP'
                : 'TXN',
          );

          // 6. Apply atomic balance updates via narrowly scoped SECURITY DEFINER DB function
          const [sourceDeltaResult] = await tx.$queryRaw<
            Array<{ caseno_apply_wallet_delta: bigint }>
          >`
            SELECT public.caseno_apply_wallet_delta(
              ${sourceWallet.id}::uuid,
              ${sourceWallet.version}::integer,
              ${-prepared.amount}::bigint
            )
          `;

          const [destDeltaResult] = await tx.$queryRaw<
            Array<{ caseno_apply_wallet_delta: bigint }>
          >`
            SELECT public.caseno_apply_wallet_delta(
              ${destWallet.id}::uuid,
              ${destWallet.version}::integer,
              ${prepared.amount}::bigint
            )
          `;

          const nextSourceBalance = BigInt(
            sourceDeltaResult?.caseno_apply_wallet_delta ??
              sourceBalance - prepared.amount,
          );
          const nextDestBalance = BigInt(
            destDeltaResult?.caseno_apply_wallet_delta ??
              destBalance + prepared.amount,
          );

          // 7. Create immutable CoinTransaction + balanced DEBIT/CREDIT CoinLedgerEntry rows
          await tx.coinTransaction.create({
            data: {
              id: transactionId,
              referenceCode,
              transactionType: params.transactionType,
              status: 'COMPLETED',
              amount: prepared.amount,
              actorUserId: params.actorUserId,
              sourceWalletId: sourceWallet.id,
              destinationWalletId: destWallet.id,
              relatedTransactionId: params.relatedTransactionId ?? null,
              idempotencyScope: params.idempotencyScope,
              idempotencyKey: params.idempotencyKey,
              requestFingerprint: params.requestFingerprint,
              configVersion: params.configVersion,
              remarks: params.remarks,
              requestId: params.meta.requestId,
              createdAt: now,
              completedAt: now,
            },
          });

          const debitEntryHash = computeLedgerEntryHash({
            prevEntryHash: lastSourceEntry?.entryHash ?? null,
            transactionId,
            walletId: sourceWallet.id,
            direction: 'DEBIT',
            amount: prepared.amount,
            balanceAfter: nextSourceBalance,
            createdAtIso: nowIso,
          });

          const creditEntryHash = computeLedgerEntryHash({
            prevEntryHash: lastDestEntry?.entryHash ?? null,
            transactionId,
            walletId: destWallet.id,
            direction: 'CREDIT',
            amount: prepared.amount,
            balanceAfter: nextDestBalance,
            createdAtIso: nowIso,
          });

          await tx.coinLedgerEntry.createMany({
            data: [
              {
                transactionId,
                walletId: sourceWallet.id,
                direction: 'DEBIT',
                amount: prepared.amount,
                balanceAfter: nextSourceBalance,
                prevEntryHash: lastSourceEntry?.entryHash ?? null,
                entryHash: debitEntryHash,
                createdAt: now,
              },
              {
                transactionId,
                walletId: destWallet.id,
                direction: 'CREDIT',
                amount: prepared.amount,
                balanceAfter: nextDestBalance,
                prevEntryHash: lastDestEntry?.entryHash ?? null,
                entryHash: creditEntryHash,
                createdAt: now,
              },
            ],
          });

          if (params.transactionType === 'TREASURY_ISSUANCE') {
            const totalIssuedSupplyAfter =
              nextSourceBalance < 0n ? -nextSourceBalance : 0n;
            await tx.coinIssuanceRecord.create({
              data: {
                transactionId,
                actorUserId: params.actorUserId,
                amount: prepared.amount,
                reason: params.issuanceReason ?? params.remarks ?? 'Treasury issuance',
                treasuryBalanceAfter: nextDestBalance,
                totalIssuedSupplyAfter,
                configVersion: params.configVersion,
                requestId: params.meta.requestId,
                createdAt: now,
              },
            });
          }

          await recordAuditLog(tx, {
            actorUserId: params.actorUserId,
            action: prepared.auditAction,
            targetType: 'coin_transaction',
            targetId: transactionId,
            requestId: params.meta.requestId,
            ipAddress: params.meta.ipAddress,
            userAgent: params.meta.userAgent,
            metadata: {
              referenceCode,
              transactionType: params.transactionType,
              amount: prepared.amount.toString(10),
              configVersion: params.configVersion,
              ...prepared.auditMetadata,
            },
          });

          const persisted = await tx.coinTransaction.findUniqueOrThrow({
            where: { id: transactionId },
            include: TRANSACTION_DETAIL_INCLUDE,
          });

          return toCoinTransactionDetailDto(persisted, false);
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      if (isRetryablePgConflict(error) && attempt < MAX_SERIALIZATION_RETRIES) {
        continue;
      }
      throw error;
    }
  }

  throw new ConflictAppError(
    'Concurrent transaction conflict occurred. Please retry with the same idempotency key.',
    'CONCURRENT_CONFLICT',
  );
}
