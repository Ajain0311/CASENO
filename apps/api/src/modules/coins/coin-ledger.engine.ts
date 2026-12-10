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
  account_type: 'TREASURY' | 'ISSUANCE_CONTRA' | 'ADMIN' | 'PLAYER' | 'GAME_POOL';
  balance: bigint;
  reserved_balance: bigint;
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
  consumeReservation?: {
    reservationId: string;
    walletId: string;
    amount: bigint;
  };
  onCommittedInTx?: (
    tx: Prisma.TransactionClient,
    context: {
      transactionId: string;
      referenceCode: string;
      sourceWalletId: string;
      destinationWalletId: string;
      now: Date;
    },
  ) => Promise<void>;
  prepareWalletsAndValidate: (tx: Prisma.TransactionClient) => Promise<{
    sourceWalletId: string;
    destinationWalletId: string;
    amount: bigint;
    auditAction:
      | 'COIN_ISSUED'
      | 'COIN_ALLOCATED'
      | 'COIN_COMPENSATING_ADJUSTMENT'
      | 'COIN_RETURN_COMPLETED'
      | 'GAME_ENTRY_SETTLED'
      | 'GAME_PAYOUT_SETTLED';
    auditMetadata?: Record<string, unknown>;
  }>;
}

function isRetryablePgConflict(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const maybe = error as { code?: string; meta?: { code?: string } };
  const pgCode = maybe.meta?.code ?? maybe.code;
  return pgCode === '40001' || pgCode === '40P01' || pgCode === 'P2034';
}

/**
 * Acquires deterministic UUID-sorted row-level FOR UPDATE locks on `coin_wallets`
 * via the narrowly scoped SECURITY DEFINER function `public.caseno_lock_coin_wallets`,
 * keeping direct arbitrary `UPDATE` privilege revoked from the runtime role.
 */
async function lockCoinWalletsInTx(
  tx: Prisma.TransactionClient,
  walletIds: string[],
): Promise<LockedWalletRow[]> {
  const orderedIds = [...new Set(walletIds)].sort((a, b) => a.localeCompare(b));
  return tx.$queryRaw<LockedWalletRow[]>`
    SELECT "id", "account_type", "balance", "reserved_balance", "version"
    FROM public.caseno_lock_coin_wallets(${orderedIds}::uuid[])
  `;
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
export async function executeDoubleEntryMovementInTx(
  tx: Prisma.TransactionClient,
  params: ExecuteDoubleEntryParams,
): Promise<CoinTransactionDetailDto> {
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
              await recordAuditLogBestEffort(tx, {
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
          const lockedRows = await lockCoinWalletsInTx(tx, [
            prepared.sourceWalletId,
            prepared.destinationWalletId,
          ]);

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
          const sourceReserved = BigInt(sourceWallet.reserved_balance);
          const destBalance = BigInt(destWallet.balance);

          // 4. Enforce spendable balance (excluding reserved balance unless consuming that exact reservation)
          if (params.consumeReservation) {
            if (
              params.consumeReservation.walletId !== sourceWallet.id ||
              params.consumeReservation.amount !== prepared.amount
            ) {
              throw new ValidationAppError(
                'Reservation wallet or amount does not match return settlement.',
              );
            }
            if (sourceReserved < prepared.amount || sourceBalance < prepared.amount) {
              throw new AppError(
                422,
                'INSUFFICIENT_RESERVED_BALANCE',
                'Wallet lacks sufficient reserved virtual coins to settle this return.',
              );
            }
          } else {
            const availableBalance = sourceBalance - sourceReserved;
            if (
              sourceWallet.account_type !== 'ISSUANCE_CONTRA' &&
              availableBalance < prepared.amount
            ) {
              throw new AppError(
                422,
                'INSUFFICIENT_BALANCE',
                'Insufficient available virtual coin balance for this operation.',
              );
            }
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
                : params.transactionType === 'COIN_RETURN'
                  ? 'RTN'
                  : 'TXN',
          );

          // 6. Apply atomic balance updates via narrowly scoped SECURITY DEFINER DB function
          let nextSourceBalance: bigint;
          if (params.consumeReservation) {
            const [settleRes] = await tx.$queryRaw<
              Array<{ caseno_settle_reserved_wallet_debit: bigint }>
            >`
              SELECT public.caseno_settle_reserved_wallet_debit(
                ${sourceWallet.id}::uuid,
                ${sourceWallet.version}::integer,
                ${prepared.amount}::bigint
              )
            `;
            nextSourceBalance = BigInt(
              settleRes?.caseno_settle_reserved_wallet_debit ??
                sourceBalance - prepared.amount,
            );
          } else {
            const [sourceDeltaResult] = await tx.$queryRaw<
              Array<{ caseno_apply_wallet_delta: bigint }>
            >`
              SELECT public.caseno_apply_wallet_delta(
                ${sourceWallet.id}::uuid,
                ${sourceWallet.version}::integer,
                ${-prepared.amount}::bigint
              )
            `;
            nextSourceBalance = BigInt(
              sourceDeltaResult?.caseno_apply_wallet_delta ??
                sourceBalance - prepared.amount,
            );
          }

          const [destDeltaResult] = await tx.$queryRaw<
            Array<{ caseno_apply_wallet_delta: bigint }>
          >`
            SELECT public.caseno_apply_wallet_delta(
              ${destWallet.id}::uuid,
              ${destWallet.version}::integer,
              ${prepared.amount}::bigint
            )
          `;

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

          if (params.consumeReservation) {
            const consumedCount = await tx.coinReservation.updateMany({
              where: {
                id: params.consumeReservation.reservationId,
                status: 'ACTIVE',
              },
              data: {
                status: 'CONSUMED',
                consumedTransactionId: transactionId,
                consumedAt: now,
              },
            });
            if (consumedCount.count !== 1) {
              throw new ConflictAppError(
                'Coin reservation was already settled or released.',
                'RESERVATION_ALREADY_SETTLED',
              );
            }
          }

          if (params.onCommittedInTx) {
            await params.onCommittedInTx(tx, {
              transactionId,
              referenceCode,
              sourceWalletId: sourceWallet.id,
              destinationWalletId: destWallet.id,
              now,
            });
          }

          const persisted = await tx.coinTransaction.findUniqueOrThrow({
            where: { id: transactionId },
            include: TRANSACTION_DETAIL_INCLUDE,
          });

          return toCoinTransactionDetailDto(persisted, false);
}

export async function executeDoubleEntryMovement(
  prisma: PrismaClient,
  params: ExecuteDoubleEntryParams,
): Promise<CoinTransactionDetailDto> {
  let attempt = 0;

  while (attempt < MAX_SERIALIZATION_RETRIES) {
    attempt += 1;

    try {
      return await prisma.$transaction(
        async (tx) => executeDoubleEntryMovementInTx(tx, params),
        { isolationLevel: 'Serializable', timeout: 15_000 },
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

/**
 * Reserves virtual points atomically inside an open transaction for pending return requests.
 * Never alters posted wallet balance; increments `reserved_balance` via SECURITY DEFINER DB function.
 */
export async function reserveWalletBalanceInTx(
  tx: Prisma.TransactionClient,
  params: {
    walletId: string;
    returnRequestId?: string;
    gameSessionId?: string;
    amount: bigint;
  },
): Promise<{ reservationId: string; nextReservedBalance: bigint }> {
  if (params.amount <= 0n) {
    throw new ValidationAppError('Reservation amount must be positive.');
  }
  if (!params.returnRequestId && !params.gameSessionId) {
    throw new ValidationAppError('Reservation target (returnRequestId or gameSessionId) is required.');
  }

  const lockedRows = await lockCoinWalletsInTx(tx, [params.walletId]);

  const wallet = lockedRows[0];
  if (!wallet) {
    throw new ValidationAppError('Player virtual coin wallet was not found.');
  }
  if (wallet.account_type !== 'PLAYER') {
    throw new ValidationAppError('Only PLAYER wallets support coin return reservations.');
  }

  const availableBalance = BigInt(wallet.balance) - BigInt(wallet.reserved_balance);
  if (availableBalance < params.amount) {
    throw new AppError(
      422,
      'INSUFFICIENT_AVAILABLE_BALANCE',
      'Insufficient available virtual coin balance after existing reservations.',
    );
  }

  const [deltaRes] = await tx.$queryRaw<
    Array<{ caseno_apply_wallet_reservation_delta: bigint }>
  >`
    SELECT public.caseno_apply_wallet_reservation_delta(
      ${wallet.id}::uuid,
      ${wallet.version}::integer,
      ${params.amount}::bigint
    )
  `;

  const reservation = await tx.coinReservation.create({
    data: {
      ...(params.returnRequestId ? { returnRequestId: params.returnRequestId } : {}),
      ...(params.gameSessionId ? { gameSessionId: params.gameSessionId } : {}),
      walletId: wallet.id,
      amount: params.amount,
      status: 'ACTIVE',
    },
    select: { id: true },
  });

  return {
    reservationId: reservation.id,
    nextReservedBalance: BigInt(
      deltaRes?.caseno_apply_wallet_reservation_delta ??
        BigInt(wallet.reserved_balance) + params.amount,
    ),
  };
}

/**
 * Releases an ACTIVE coin reservation exactly once inside an open transaction
 * when a manual return request is rejected, cancelled, or expired.
 */
export async function releaseWalletReservationInTx(
  tx: Prisma.TransactionClient,
  params: {
    returnRequestId?: string;
    gameSessionId?: string;
    releaseReason: string;
  },
): Promise<{ releasedAmount: bigint; reservationId: string } | null> {
  if (!params.returnRequestId && !params.gameSessionId) {
    throw new ValidationAppError('Reservation target is required to release.');
  }

  const lockedReservations = params.gameSessionId
    ? await tx.$queryRaw<
        Array<{ id: string; wallet_id: string; amount: bigint; status: string }>
      >`
        SELECT "id", "wallet_id", "amount", "status"::text AS "status"
        FROM "coin_reservations"
        WHERE "game_session_id" = ${params.gameSessionId}::uuid
        FOR UPDATE
      `
    : await tx.$queryRaw<
        Array<{ id: string; wallet_id: string; amount: bigint; status: string }>
      >`
        SELECT "id", "wallet_id", "amount", "status"::text AS "status"
        FROM "coin_reservations"
        WHERE "return_request_id" = ${params.returnRequestId!}::uuid
        FOR UPDATE
      `;

  const reservation = lockedReservations[0];
  if (!reservation) {
    return null;
  }
  if (reservation.status !== 'ACTIVE') {
    throw new ConflictAppError(
      'Reservation has already been consumed or released.',
      'RESERVATION_ALREADY_SETTLED',
    );
  }

  const lockedWallets = await lockCoinWalletsInTx(tx, [reservation.wallet_id]);

  const wallet = lockedWallets[0];
  if (!wallet) {
    throw new ValidationAppError('Reserved wallet could not be located.');
  }

  const amount = BigInt(reservation.amount);
  const updated = await tx.coinReservation.updateMany({
    where: { id: reservation.id, status: 'ACTIVE' },
    data: {
      status: 'RELEASED',
      releaseReason: params.releaseReason.slice(0, 200),
      releasedAt: new Date(),
    },
  });

  if (updated.count !== 1) {
    throw new ConflictAppError(
      'Concurrent modification detected while releasing reservation.',
      'RESERVATION_ALREADY_SETTLED',
    );
  }

  await tx.$queryRaw`
    SELECT public.caseno_apply_wallet_reservation_delta(
      ${wallet.id}::uuid,
      ${wallet.version}::integer,
      ${-amount}::bigint
    )
  `;

  return {
    releasedAmount: amount,
    reservationId: reservation.id,
  };
}
