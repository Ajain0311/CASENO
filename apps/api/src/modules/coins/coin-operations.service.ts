import type { CoinTransactionDetailDto } from '@caseno/shared';
import type {
  AllocateCoinsInput,
  CompensatingAdjustmentInput,
  IssueCoinsInput,
} from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import type { RequestActorMeta } from '../../utils/account-helpers.js';
import {
  ConflictAppError,
  ForbiddenAppError,
  NotFoundAppError,
  ServiceUnavailableAppError,
  ValidationAppError,
} from '../../utils/errors.js';
import { recordAuditLog, recordAuditLogBestEffort } from '../audit/audit.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import { computeRequestFingerprint, parsePositiveBigInt } from './coin-amounts.js';
import { getCoinPolicySnapshot } from './coin-config.service.js';
import { executeDoubleEntryMovement } from './coin-ledger.engine.js';
import {
  backfillMissingUserWallets,
  ensureSystemWallets,
  ensureUserWallet,
} from './coin-wallet.service.js';

function getUtcDayStart(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

async function assertCoinMutationsAllowed(
  tx: Parameters<Parameters<ReturnType<typeof requireDatabase>['$transaction']>[0]>[0],
) {
  const policy = await getCoinPolicySnapshot(tx);

  if (policy.maintenanceMode) {
    throw new ServiceUnavailableAppError(
      'Virtual coin operations are paused during platform maintenance mode.',
      'MAINTENANCE_MODE',
    );
  }
  if (!policy.moduleEnabled) {
    throw new ForbiddenAppError(
      'Virtual coin module is currently disabled by platform configuration.',
      'COIN_MODULE_DISABLED',
    );
  }
  return policy;
}

/**
 * Restricted Super Admin demonstration point issuance (ISSUANCE_CONTRA -> TREASURY).
 */
export async function issueDemonstrationCoins(
  actor: AuthContext,
  input: IssueCoinsInput,
  meta: RequestActorMeta,
): Promise<CoinTransactionDetailDto> {
  if (actor.role !== 'SUPER_ADMIN') {
    throw new ForbiddenAppError('Only SUPER_ADMIN may issue demonstration coins.');
  }

  const prisma = requireDatabase();
  const amount = parsePositiveBigInt(input.amount);
  const policySnapshot = await getCoinPolicySnapshot(prisma);
  const fingerprint = computeRequestFingerprint({
    op: 'TREASURY_ISSUANCE',
    amount: amount.toString(10),
    reason: input.reason.trim(),
  });

  try {
    return await executeDoubleEntryMovement(prisma, {
      actorUserId: actor.userId,
      transactionType: 'TREASURY_ISSUANCE',
      idempotencyScope: 'TREASURY_ISSUANCE',
      idempotencyKey: input.idempotencyKey,
      requestFingerprint: fingerprint,
      configVersion: policySnapshot.configVersion,
      remarks: input.reason.trim(),
      issuanceReason: input.reason.trim(),
      meta,
      prepareWalletsAndValidate: async (tx) => {
        const policy = await assertCoinMutationsAllowed(tx);
        const { issuanceContraWalletId, treasuryWalletId } =
          await ensureSystemWallets(tx);

        if (amount > policy.maxIssuancePerOperation) {
          throw new ValidationAppError(
            `Issuance amount exceeds per-operation limit (${policy.maxIssuancePerOperation.toString(10)}).`,
          );
        }

        const contraWallet = await tx.coinWallet.findUniqueOrThrow({
          where: { id: issuanceContraWalletId },
          select: { balance: true },
        });
        const currentTotalIssued =
          contraWallet.balance < 0n ? -contraWallet.balance : 0n;

        if (currentTotalIssued + amount > policy.maxDemonstrationSupply) {
          throw new ValidationAppError(
            `Issuance would exceed maximum demonstration supply (${policy.maxDemonstrationSupply.toString(10)}).`,
          );
        }

        const dayStart = getUtcDayStart();
        const dailyAgg = await tx.coinIssuanceRecord.aggregate({
          where: { createdAt: { gte: dayStart } },
          _sum: { amount: true },
        });
        const issuedToday = dailyAgg._sum.amount ?? 0n;
        if (issuedToday + amount > policy.dailySuperAdminIssuanceLimit) {
          throw new ValidationAppError(
            `Issuance would exceed daily Super Admin issuance limit (${policy.dailySuperAdminIssuanceLimit.toString(10)}).`,
          );
        }

        return {
          sourceWalletId: issuanceContraWalletId,
          destinationWalletId: treasuryWalletId,
          amount,
          auditAction: 'COIN_ISSUED',
          auditMetadata: {
            reason: input.reason.trim(),
            totalIssuedAfter: (currentTotalIssued + amount).toString(10),
          },
        };
      },
    });
  } catch (error) {
    await recordAuditLogBestEffort(prisma, {
      actorUserId: actor.userId,
      action: 'COIN_OPERATION_REJECTED',
      targetType: 'coin_issuance',
      targetId: actor.userId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        operation: 'TREASURY_ISSUANCE',
        amount: amount.toString(10),
        error: error instanceof Error ? error.message : 'Rejected',
      },
    });
    throw error;
  }
}

/**
 * Super Admin allocation from Treasury to an assigned active Admin (TREASURY -> ADMIN).
 */
export async function allocateFromTreasuryToAdmin(
  actor: AuthContext,
  input: AllocateCoinsInput,
  meta: RequestActorMeta,
): Promise<CoinTransactionDetailDto> {
  if (actor.role !== 'SUPER_ADMIN') {
    throw new ForbiddenAppError('Only SUPER_ADMIN may allocate from Treasury.');
  }

  const prisma = requireDatabase();
  const amount = parsePositiveBigInt(input.amount);
  const policySnapshot = await getCoinPolicySnapshot(prisma);
  const fingerprint = computeRequestFingerprint({
    op: 'SUPER_ADMIN_ALLOCATION',
    recipientUserId: input.recipientUserId,
    amount: amount.toString(10),
    remarks: input.remarks?.trim() ?? null,
  });

  try {
    return await executeDoubleEntryMovement(prisma, {
      actorUserId: actor.userId,
      transactionType: 'SUPER_ADMIN_ALLOCATION',
      idempotencyScope: 'SUPER_ADMIN_ALLOCATION',
      idempotencyKey: input.idempotencyKey,
      requestFingerprint: fingerprint,
      configVersion: policySnapshot.configVersion,
      remarks: input.remarks?.trim() ?? null,
      meta,
      prepareWalletsAndValidate: async (tx) => {
        const policy = await assertCoinMutationsAllowed(tx);
        const { treasuryWalletId } = await ensureSystemWallets(tx);

        if (amount < policy.minAllocationAmount || amount > policy.maxAllocationAmount) {
          throw new ValidationAppError(
            `Allocation amount must be between ${policy.minAllocationAmount.toString(10)} and ${policy.maxAllocationAmount.toString(10)}.`,
          );
        }

        const recipientLink = await tx.userHierarchy.findFirst({
          where: {
            parentUserId: actor.userId,
            childUserId: input.recipientUserId,
            hierarchyDepth: 1,
          },
          include: {
            childUser: {
              select: {
                id: true,
                status: true,
                role: { select: { name: true } },
              },
            },
          },
        });

        if (!recipientLink || recipientLink.childUser.role.name !== 'ADMIN') {
          throw new NotFoundAppError('Target Admin account not found in your hierarchy.');
        }
        if (recipientLink.childUser.status !== 'ACTIVE') {
          throw new ForbiddenAppError(
            'Cannot allocate virtual coins to a suspended or inactive Admin account.',
            'RECIPIENT_INACTIVE',
          );
        }

        const dayStart = getUtcDayStart();
        const dailyAgg = await tx.coinTransaction.aggregate({
          where: {
            actorUserId: actor.userId,
            transactionType: 'SUPER_ADMIN_ALLOCATION',
            status: 'COMPLETED',
            createdAt: { gte: dayStart },
          },
          _sum: { amount: true },
        });
        const allocatedToday = dailyAgg._sum.amount ?? 0n;
        if (allocatedToday + amount > policy.dailySuperAdminAllocationLimit) {
          throw new ValidationAppError(
            `Allocation exceeds daily Super Admin limit (${policy.dailySuperAdminAllocationLimit.toString(10)}).`,
          );
        }

        const adminWallet = await ensureUserWallet(
          tx,
          recipientLink.childUser.id,
          'ADMIN',
        );

        return {
          sourceWalletId: treasuryWalletId,
          destinationWalletId: adminWallet.id,
          amount,
          auditAction: 'COIN_ALLOCATED',
          auditMetadata: {
            recipientUserId: recipientLink.childUser.id,
            recipientRole: 'ADMIN',
          },
        };
      },
    });
  } catch (error) {
    await recordAuditLogBestEffort(prisma, {
      actorUserId: actor.userId,
      action: 'COIN_OPERATION_REJECTED',
      targetType: 'coin_allocation',
      targetId: input.recipientUserId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        operation: 'SUPER_ADMIN_ALLOCATION',
        amount: amount.toString(10),
        error: error instanceof Error ? error.message : 'Rejected',
      },
    });
    throw error;
  }
}

/**
 * Admin allocation strictly from own Admin wallet to an assigned active Player (ADMIN -> PLAYER).
 */
export async function allocateFromAdminToPlayer(
  actor: AuthContext,
  input: AllocateCoinsInput,
  meta: RequestActorMeta,
): Promise<CoinTransactionDetailDto> {
  if (actor.role !== 'ADMIN') {
    throw new ForbiddenAppError('Only ADMIN accounts may allocate coins to Players.');
  }

  const prisma = requireDatabase();
  const amount = parsePositiveBigInt(input.amount);
  const policySnapshot = await getCoinPolicySnapshot(prisma);
  const fingerprint = computeRequestFingerprint({
    op: 'ADMIN_ALLOCATION',
    recipientUserId: input.recipientUserId,
    amount: amount.toString(10),
    remarks: input.remarks?.trim() ?? null,
  });

  try {
    return await executeDoubleEntryMovement(prisma, {
      actorUserId: actor.userId,
      transactionType: 'ADMIN_ALLOCATION',
      idempotencyScope: 'ADMIN_ALLOCATION',
      idempotencyKey: input.idempotencyKey,
      requestFingerprint: fingerprint,
      configVersion: policySnapshot.configVersion,
      remarks: input.remarks?.trim() ?? null,
      meta,
      prepareWalletsAndValidate: async (tx) => {
        const policy = await assertCoinMutationsAllowed(tx);

        if (amount < policy.minAllocationAmount || amount > policy.maxAllocationAmount) {
          throw new ValidationAppError(
            `Allocation amount must be between ${policy.minAllocationAmount.toString(10)} and ${policy.maxAllocationAmount.toString(10)}.`,
          );
        }

        const adminRecord = await tx.user.findUniqueOrThrow({
          where: { id: actor.userId },
          select: { status: true },
        });
        if (adminRecord.status !== 'ACTIVE') {
          throw new ForbiddenAppError('Your Admin account is not active.');
        }

        // Strict hierarchy ownership verification inside the transaction
        const playerLink = await tx.userHierarchy.findFirst({
          where: {
            parentUserId: actor.userId,
            childUserId: input.recipientUserId,
            hierarchyDepth: 2,
          },
          include: {
            childUser: {
              select: {
                id: true,
                status: true,
                role: { select: { name: true } },
              },
            },
          },
        });

        if (!playerLink || playerLink.childUser.role.name !== 'PLAYER') {
          // Uniform 404 prevents leaking whether another Admin's Player exists
          throw new NotFoundAppError('Player account not found.');
        }

        if (playerLink.childUser.status !== 'ACTIVE') {
          throw new ForbiddenAppError(
            'Cannot allocate virtual coins to a suspended or inactive Player account.',
            'RECIPIENT_INACTIVE',
          );
        }

        const dayStart = getUtcDayStart();
        const dailyAgg = await tx.coinTransaction.aggregate({
          where: {
            actorUserId: actor.userId,
            transactionType: 'ADMIN_ALLOCATION',
            status: 'COMPLETED',
            createdAt: { gte: dayStart },
          },
          _sum: { amount: true },
        });
        const allocatedToday = dailyAgg._sum.amount ?? 0n;
        if (allocatedToday + amount > policy.dailyAdminAllocationLimit) {
          throw new ValidationAppError(
            `Allocation exceeds daily Admin limit (${policy.dailyAdminAllocationLimit.toString(10)}).`,
          );
        }

        const adminWallet = await ensureUserWallet(tx, actor.userId, 'ADMIN');
        const playerWallet = await ensureUserWallet(
          tx,
          playerLink.childUser.id,
          'PLAYER',
        );

        return {
          sourceWalletId: adminWallet.id,
          destinationWalletId: playerWallet.id,
          amount,
          auditAction: 'COIN_ALLOCATED',
          auditMetadata: {
            recipientUserId: playerLink.childUser.id,
            recipientRole: 'PLAYER',
          },
        };
      },
    });
  } catch (error) {
    await recordAuditLogBestEffort(prisma, {
      actorUserId: actor.userId,
      action: 'COIN_OPERATION_REJECTED',
      targetType: 'coin_allocation',
      targetId: input.recipientUserId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        operation: 'ADMIN_ALLOCATION',
        amount: amount.toString(10),
        error: error instanceof Error ? error.message : 'Rejected',
      },
    });
    throw error;
  }
}

/**
 * Authorized Super Admin compensating reversal linked to an existing COMPLETED transaction.
 * Never allows arbitrary balance edits without a referenced original transaction and reason.
 */
export async function createCompensatingAdjustment(
  actor: AuthContext,
  input: CompensatingAdjustmentInput,
  meta: RequestActorMeta,
): Promise<CoinTransactionDetailDto> {
  if (actor.role !== 'SUPER_ADMIN') {
    throw new ForbiddenAppError(
      'Only SUPER_ADMIN may issue compensating accounting adjustments.',
    );
  }

  const prisma = requireDatabase();
  const policySnapshot = await getCoinPolicySnapshot(prisma);
  const fingerprint = computeRequestFingerprint({
    op: 'COMPENSATING_ADJUSTMENT',
    originalTransactionId: input.originalTransactionId,
    direction: input.direction,
    reason: input.reason.trim(),
  });

  return executeDoubleEntryMovement(prisma, {
    actorUserId: actor.userId,
    transactionType: 'COMPENSATING_ADJUSTMENT',
    idempotencyScope: 'COMPENSATING_ADJUSTMENT',
    idempotencyKey: input.idempotencyKey,
    requestFingerprint: fingerprint,
    configVersion: policySnapshot.configVersion,
    remarks: input.reason.trim(),
    relatedTransactionId: input.originalTransactionId,
    meta,
    prepareWalletsAndValidate: async (tx) => {
      await assertCoinMutationsAllowed(tx);

      const original = await tx.coinTransaction.findUnique({
        where: { id: input.originalTransactionId },
        select: {
          id: true,
          referenceCode: true,
          status: true,
          transactionType: true,
          amount: true,
          sourceWalletId: true,
          destinationWalletId: true,
        },
      });

      if (!original || original.status !== 'COMPLETED') {
        throw new NotFoundAppError('Original completed coin transaction not found.');
      }
      if (original.transactionType === 'COMPENSATING_ADJUSTMENT') {
        throw new ValidationAppError(
          'Cannot compensate an existing compensating adjustment directly.',
        );
      }

      const alreadyCompensated = await tx.coinTransaction.findFirst({
        where: {
          relatedTransactionId: original.id,
          transactionType: 'COMPENSATING_ADJUSTMENT',
          status: 'COMPLETED',
        },
        select: { id: true },
      });

      if (alreadyCompensated) {
        throw new ConflictAppError(
          'A compensating adjustment already exists for this transaction.',
          'ALREADY_COMPENSATED',
        );
      }

      return {
        sourceWalletId: original.destinationWalletId,
        destinationWalletId: original.sourceWalletId,
        amount: original.amount,
        auditAction: 'COIN_COMPENSATING_ADJUSTMENT',
        auditMetadata: {
          originalTransactionId: original.id,
          originalReferenceCode: original.referenceCode,
          reason: input.reason.trim(),
        },
      };
    },
  });
}

export async function runWalletBackfill(
  actor: AuthContext,
  meta: RequestActorMeta,
): Promise<{ provisionedCount: number }> {
  if (actor.role !== 'SUPER_ADMIN') {
    throw new ForbiddenAppError('Only SUPER_ADMIN may run wallet backfill.');
  }

  const prisma = requireDatabase();
  const provisionedCount = await prisma.$transaction(async (tx) => {
    const count = await backfillMissingUserWallets(tx);
    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'COIN_WALLETS_BACKFILLED',
      targetType: 'coin_wallet',
      targetId: 'backfill',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { provisionedCount: count },
    });
    return count;
  });

  return { provisionedCount };
}
