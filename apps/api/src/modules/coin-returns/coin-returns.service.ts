import type { CoinReturnRequestStatus, Prisma } from '@prisma/client';
import type {
  AdminCoinReturnOverviewDto,
  CoinReturnRequestDetailDto,
  CoinReturnRequestDto,
  PaginationMeta,
  PlayerCoinReturnOverviewDto,
  SuperAdminCoinReturnOverviewDto,
} from '@caseno/shared';
import type {
  ApproveCoinReturnInput,
  CancelCoinReturnInput,
  CreateCoinReturnInput,
  ListCoinReturnsQuery,
  RejectCoinReturnInput,
} from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import type { RequestActorMeta } from '../../utils/account-helpers.js';
import {
  AppError,
  ConflictAppError,
  ForbiddenAppError,
  NotFoundAppError,
  ServiceUnavailableAppError,
  ValidationAppError,
} from '../../utils/errors.js';
import { recordAuditLog, recordAuditLogBestEffort } from '../audit/audit.service.js';
import {
  computeRequestFingerprint,
  generateTransactionReference,
  parsePositiveBigInt,
} from '../coins/coin-amounts.js';
import {
  getCoinReturnPolicySnapshot,
  isAttachmentStorageConfigured,
  toCoinReturnPolicySummaryDto,
} from '../coins/coin-config.service.js';
import { toCoinWalletDto } from '../coins/coin-dto.js';
import {
  executeDoubleEntryMovement,
  releaseWalletReservationInTx,
  reserveWalletBalanceInTx,
} from '../coins/coin-ledger.engine.js';
import { ensureUserWallet } from '../coins/coin-wallet.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import { createReturnNotificationInTx } from '../notifications/notifications.service.js';
import {
  expireOverdueReturnRequests,
  expireReturnRequestInTx,
} from './coin-return-expiration.service.js';
import {
  assertValidReturnStatusTransition,
  extractPolicySnapshotDto,
  isTerminalReturnStatus,
  toCoinReturnRequestDetailDto,
  toCoinReturnRequestDto,
} from './coin-return-state.js';

function getUtcDayStart(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

const REQUEST_SUMMARY_INCLUDE = {
  playerUser: { select: { username: true, displayName: true } },
  parentAdminUser: { select: { username: true, displayName: true } },
  settlementTransaction: { select: { referenceCode: true } },
  attachment: true,
  reservation: true,
} as const;

const REQUEST_DETAIL_INCLUDE = {
  ...REQUEST_SUMMARY_INCLUDE,
  reviewedByUser: { select: { username: true } },
  cancelledByUser: { select: { username: true } },
  statusHistory: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      actorUser: { select: { username: true } },
    },
  },
} as const;

const WALLET_WITH_OWNER_INCLUDE = {
  ownerUser: {
    select: {
      username: true,
      displayName: true,
      status: true,
      role: { select: { name: true } },
      parentLink: {
        select: {
          parentUser: { select: { status: true } },
        },
      },
    },
  },
} as const;

async function resolveVerifiedPlayerHierarchy(
  tx: Prisma.TransactionClient,
  playerUserId: string,
) {
  const link = await tx.userHierarchy.findFirst({
    where: {
      childUserId: playerUserId,
      hierarchyDepth: 2,
    },
    include: {
      parentUser: {
        select: {
          id: true,
          username: true,
          displayName: true,
          status: true,
          role: { select: { name: true } },
        },
      },
      childUser: {
        select: {
          id: true,
          username: true,
          displayName: true,
          status: true,
          role: { select: { name: true } },
        },
      },
    },
  });

  if (
    !link ||
    link.childUser.role.name !== 'PLAYER' ||
    link.parentUser.role.name !== 'ADMIN'
  ) {
    throw new NotFoundAppError('Verified parent Admin hierarchy was not found.');
  }

  return link;
}

async function attachVerifiedStagedAttachmentInTx(
  tx: Prisma.TransactionClient,
  params: {
    attachmentId: string;
    playerUserId: string;
    returnRequestId: string;
    retentionDays: number;
    meta: RequestActorMeta;
  },
) {
  const locked = await tx.$queryRaw<
    Array<{
      id: string;
      uploader_user_id: string;
      status: string;
      return_request_id: string | null;
      expires_at: Date | null;
    }>
  >`
    SELECT "id", "uploader_user_id", "status"::text AS "status", "return_request_id", "expires_at"
    FROM "attachments"
    WHERE "id" = ${params.attachmentId}::uuid
    FOR UPDATE
  `;

  const row = locked[0];
  if (!row || row.uploader_user_id !== params.playerUserId) {
    throw new NotFoundAppError('Staged attachment not found.');
  }
  if (row.status !== 'STAGED' || row.return_request_id !== null) {
    throw new ConflictAppError(
      'Attachment has already been claimed or is no longer staged.',
      'ATTACHMENT_ALREADY_CLAIMED',
    );
  }
  const now = new Date();
  if (row.expires_at && row.expires_at <= now) {
    throw new ConflictAppError(
      'Staged upload expired before request submission. Please re-upload.',
      'ATTACHMENT_EXPIRED',
    );
  }

  const retentionExpiry = new Date(
    now.getTime() + params.retentionDays * 24 * 60 * 60 * 1000,
  );

  await tx.attachment.update({
    where: { id: row.id },
    data: {
      status: 'ATTACHED',
      returnRequestId: params.returnRequestId,
      attachedAt: now,
      expiresAt: retentionExpiry,
    },
  });

  await recordAuditLog(tx, {
    actorUserId: params.playerUserId,
    action: 'ATTACHMENT_ATTACHED',
    targetType: 'attachment',
    targetId: row.id,
    requestId: params.meta.requestId,
    ipAddress: params.meta.ipAddress,
    userAgent: params.meta.userAgent,
    metadata: {
      returnRequestId: params.returnRequestId,
    },
  });
}

// =============================================================================
// Overviews
// =============================================================================

export async function getPlayerCoinReturnOverview(
  actor: AuthContext,
  meta: RequestActorMeta,
): Promise<PlayerCoinReturnOverviewDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Player access required.');
  }
  const prisma = requireDatabase();

  await expireOverdueReturnRequests(prisma, meta, { playerUserId: actor.userId });

  const walletId = await prisma.$transaction(async (tx) => {
    const w = await ensureUserWallet(tx, actor.userId, 'PLAYER');
    return w.id;
  });

  const dayStart = getUtcDayStart();
  const [policy, wallet, link, dailyAgg, activePendingCount] = await Promise.all([
    getCoinReturnPolicySnapshot(prisma),
    prisma.coinWallet.findUniqueOrThrow({
      where: { id: walletId },
      include: WALLET_WITH_OWNER_INCLUDE,
    }),
    prisma.userHierarchy.findFirst({
      where: { childUserId: actor.userId, hierarchyDepth: 2 },
      select: {
        parentUser: { select: { id: true, username: true, displayName: true } },
      },
    }),
    prisma.coinReturnRequest.aggregate({
      where: {
        playerUserId: actor.userId,
        status: { in: ['PENDING', 'APPROVED', 'COMPLETED'] },
        submittedAt: { gte: dayStart },
      },
      _sum: { amount: true },
    }),
    prisma.coinReturnRequest.count({
      where: {
        playerUserId: actor.userId,
        status: 'PENDING',
      },
    }),
  ]);

  if (!link?.parentUser) {
    throw new NotFoundAppError('Parent Admin assignment not found.');
  }

  const dailyReturned = dailyAgg._sum.amount ?? 0n;
  const dailyRemaining =
    policy.dailyPlayerReturnLimit > dailyReturned
      ? policy.dailyPlayerReturnLimit - dailyReturned
      : 0n;

  return {
    policy: toCoinReturnPolicySummaryDto(policy),
    wallet: toCoinWalletDto(wallet),
    parentAdmin: link.parentUser,
    dailyReturnedToday: dailyReturned.toString(10),
    dailyRemainingReturn: dailyRemaining.toString(10),
    activePendingCount,
  };
}

export async function getAdminCoinReturnOverview(
  actor: AuthContext,
  meta: RequestActorMeta,
): Promise<AdminCoinReturnOverviewDto> {
  if (actor.role !== 'ADMIN') {
    throw new ForbiddenAppError('Admin access required.');
  }
  const prisma = requireDatabase();

  await expireOverdueReturnRequests(prisma, meta, { parentAdminUserId: actor.userId });

  const ownWalletId = await prisma.$transaction(async (tx) => {
    const w = await ensureUserWallet(tx, actor.userId, 'ADMIN');
    return w.id;
  });

  const [policy, ownWallet, grouped] = await Promise.all([
    getCoinReturnPolicySnapshot(prisma),
    prisma.coinWallet.findUniqueOrThrow({
      where: { id: ownWalletId },
      include: WALLET_WITH_OWNER_INCLUDE,
    }),
    prisma.coinReturnRequest.groupBy({
      by: ['status'],
      where: { parentAdminUserId: actor.userId },
      _count: { _all: true },
    }),
  ]);

  const countFor = (s: CoinReturnRequestStatus) =>
    grouped.find((g) => g.status === s)?._count._all ?? 0;

  return {
    policy: toCoinReturnPolicySummaryDto(policy),
    ownWallet: toCoinWalletDto(ownWallet),
    counts: {
      pending: countFor('PENDING'),
      completed: countFor('COMPLETED'),
      rejected: countFor('REJECTED'),
      cancelled: countFor('CANCELLED'),
      expired: countFor('EXPIRED'),
    },
  };
}

export async function getSuperAdminCoinReturnOverview(
  actor: AuthContext,
  meta: RequestActorMeta,
): Promise<SuperAdminCoinReturnOverviewDto> {
  if (actor.role !== 'SUPER_ADMIN') {
    throw new ForbiddenAppError('Super Admin access required.');
  }
  const prisma = requireDatabase();

  await expireOverdueReturnRequests(prisma, meta);

  const [policy, grouped] = await Promise.all([
    getCoinReturnPolicySnapshot(prisma),
    prisma.coinReturnRequest.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
  ]);

  const countFor = (s: CoinReturnRequestStatus) =>
    grouped.find((g) => g.status === s)?._count._all ?? 0;

  const pending = countFor('PENDING');
  const completed = countFor('COMPLETED');
  const rejected = countFor('REJECTED');
  const cancelled = countFor('CANCELLED');
  const expired = countFor('EXPIRED');

  return {
    policy: toCoinReturnPolicySummaryDto(policy),
    counts: {
      total: pending + completed + rejected + cancelled + expired + countFor('APPROVED'),
      pending,
      completed,
      rejected,
      cancelled,
      expired,
    },
  };
}

// =============================================================================
// Player Submission (Manual Reservation OR Automatic Ledger Completion)
// =============================================================================

export async function submitCoinReturnRequest(
  actor: AuthContext,
  input: CreateCoinReturnInput,
  meta: RequestActorMeta,
): Promise<CoinReturnRequestDetailDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Only PLAYER accounts may submit coin return requests.');
  }

  const prisma = requireDatabase();
  const amount = parsePositiveBigInt(input.amount);
  const trimmedRemarks = input.remarks?.trim() || null;

  await expireOverdueReturnRequests(prisma, meta, { playerUserId: actor.userId });

  const fingerprint = computeRequestFingerprint({
    op: 'COIN_RETURN_SUBMIT',
    playerUserId: actor.userId,
    amount: amount.toString(10),
    remarks: trimmedRemarks,
    attachmentId: input.attachmentId ?? null,
  });

  // Fast pre-transaction check for idempotent replay or payload mismatch
  const preExisting = await prisma.coinReturnRequest.findUnique({
    where: {
      playerUserId_idempotencyScope_idempotencyKey: {
        playerUserId: actor.userId,
        idempotencyScope: 'COIN_RETURN_SUBMIT',
        idempotencyKey: input.idempotencyKey,
      },
    },
    include: REQUEST_DETAIL_INCLUDE,
  });

  if (preExisting) {
    if (preExisting.requestFingerprint !== fingerprint) {
      await recordAuditLogBestEffort(prisma, {
        actorUserId: actor.userId,
        action: 'COIN_DUPLICATE_CONFLICT',
        targetType: 'coin_return_request',
        targetId: preExisting.id,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { idempotencyScope: 'COIN_RETURN_SUBMIT', reason: 'PAYLOAD_FINGERPRINT_MISMATCH' },
      });
      throw new ConflictAppError(
        'Idempotency key has already been used with a different return request payload.',
        'IDEMPOTENCY_PAYLOAD_MISMATCH',
      );
    }
    return toCoinReturnRequestDetailDto(preExisting);
  }

  const policy = await getCoinReturnPolicySnapshot(prisma);

  if (policy.maintenanceMode) {
    throw new ServiceUnavailableAppError(
      'Virtual coin return operations are paused during maintenance mode.',
      'MAINTENANCE_MODE',
    );
  }
  if (!policy.coinModuleEnabled || !policy.returnModuleEnabled) {
    throw new ForbiddenAppError(
      'Coin return requests are currently disabled by platform settings.',
      'RETURN_MODULE_DISABLED',
    );
  }
  if (policy.remarksRequired && !trimmedRemarks) {
    throw new ValidationAppError('Remarks are required for coin return requests.');
  }

  const storageStatus = isAttachmentStorageConfigured();
  if (policy.attachmentRequired && !storageStatus.configured) {
    throw new ServiceUnavailableAppError(
      'Attachments are mandatory for return requests, but private object storage is unconfigured.',
      'STORAGE_UNCONFIGURED',
    );
  }
  if (policy.attachmentRequired && !input.attachmentId) {
    throw new ValidationAppError('An image attachment is required for coin return requests.');
  }

  if (amount < policy.minReturnAmount || amount > policy.maxReturnAmount) {
    throw new ValidationAppError(
      `Return amount must be between ${policy.minReturnAmount.toString(10)} and ${policy.maxReturnAmount.toString(10)}.`,
    );
  }

  const policySnapshotPayload = {
    approvalRequired: policy.approvalRequired,
    attachmentRequired: policy.attachmentRequired,
    remarksRequired: policy.remarksRequired,
    playerCancellationEnabled: policy.playerCancellationEnabled,
    minReturnAmount: policy.minReturnAmount.toString(10),
    maxReturnAmount: policy.maxReturnAmount.toString(10),
    dailyPlayerReturnLimit: policy.dailyPlayerReturnLimit.toString(10),
    expirationHours: policy.expirationHours,
    configVersion: policy.configVersion,
  };

  // Branch A: AUTOMATIC PROCESSING -> single Serializable ledger movement + completed request
  if (!policy.approvalRequired) {
    let createdRequestId: string | null = null;

    await executeDoubleEntryMovement(prisma, {
      actorUserId: actor.userId,
      transactionType: 'COIN_RETURN',
      idempotencyScope: 'COIN_RETURN_AUTO_SETTLE',
      idempotencyKey: input.idempotencyKey,
      requestFingerprint: fingerprint,
      configVersion: policy.configVersion,
      remarks: trimmedRemarks,
      meta,
      prepareWalletsAndValidate: async (tx) => {
        const link = await resolveVerifiedPlayerHierarchy(tx, actor.userId);
        if (link.childUser.status !== 'ACTIVE' || link.parentUser.status !== 'ACTIVE') {
          throw new ForbiddenAppError(
            'Both Player and assigned Parent Admin must be active to complete automatic returns.',
            'ACCOUNT_INACTIVE',
          );
        }

        const dayStart = getUtcDayStart();
        const dailyAgg = await tx.coinReturnRequest.aggregate({
          where: {
            playerUserId: actor.userId,
            status: { in: ['PENDING', 'APPROVED', 'COMPLETED'] },
            submittedAt: { gte: dayStart },
          },
          _sum: { amount: true },
        });
        const returnedToday = dailyAgg._sum.amount ?? 0n;
        if (returnedToday + amount > policy.dailyPlayerReturnLimit) {
          throw new ValidationAppError(
            `Return request exceeds daily Player limit (${policy.dailyPlayerReturnLimit.toString(10)}).`,
          );
        }

        const playerWallet = await ensureUserWallet(tx, actor.userId, 'PLAYER');
        const adminWallet = await ensureUserWallet(tx, link.parentUser.id, 'ADMIN');

        return {
          sourceWalletId: playerWallet.id,
          destinationWalletId: adminWallet.id,
          amount,
          auditAction: 'COIN_RETURN_COMPLETED',
          auditMetadata: {
            processingMode: 'AUTOMATIC',
            playerUserId: actor.userId,
            parentAdminUserId: link.parentUser.id,
          },
        };
      },
      onCommittedInTx: async (tx, ctx) => {
        const link = await resolveVerifiedPlayerHierarchy(tx, actor.userId);
        const referenceCode = generateTransactionReference('RET');
        const expiresAt = new Date(
          ctx.now.getTime() + policy.expirationHours * 3600 * 1000,
        );

        const reqRow = await tx.coinReturnRequest.create({
          data: {
            referenceCode,
            status: 'COMPLETED',
            processingMode: 'AUTOMATIC',
            amount,
            playerUserId: actor.userId,
            parentAdminUserId: link.parentUser.id,
            sourceWalletId: ctx.sourceWalletId,
            destinationWalletId: ctx.destinationWalletId,
            remarks: trimmedRemarks,
            settlementTransactionId: ctx.transactionId,
            idempotencyScope: 'COIN_RETURN_SUBMIT',
            idempotencyKey: input.idempotencyKey,
            requestFingerprint: fingerprint,
            configVersion: policy.configVersion,
            policySnapshot: policySnapshotPayload,
            requestId: meta.requestId,
            submittedAt: ctx.now,
            expiresAt,
            approvedAt: ctx.now,
            completedAt: ctx.now,
          },
          select: { id: true, referenceCode: true },
        });
        createdRequestId = reqRow.id;

        if (input.attachmentId) {
          await attachVerifiedStagedAttachmentInTx(tx, {
            attachmentId: input.attachmentId,
            playerUserId: actor.userId,
            returnRequestId: reqRow.id,
            retentionDays: policy.attachmentRetentionDays,
            meta,
          });
        }

        await tx.coinReturnStatusHistory.createMany({
          data: [
            {
              returnRequestId: reqRow.id,
              fromStatus: null,
              toStatus: 'PENDING',
              actorUserId: actor.userId,
              reason: trimmedRemarks ?? 'Submitted return request (automatic policy).',
              requestId: meta.requestId,
              createdAt: ctx.now,
            },
            {
              returnRequestId: reqRow.id,
              fromStatus: 'PENDING',
              toStatus: 'COMPLETED',
              actorUserId: actor.userId,
              reason: 'Settled automatically by active return request policy.',
              transactionId: ctx.transactionId,
              requestId: meta.requestId,
              createdAt: ctx.now,
            },
          ],
        });

        await recordAuditLog(tx, {
          actorUserId: actor.userId,
          action: 'COIN_RETURN_CREATED',
          targetType: 'coin_return_request',
          targetId: reqRow.id,
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {
            referenceCode: reqRow.referenceCode,
            processingMode: 'AUTOMATIC',
            amount: amount.toString(10),
            settlementTransactionId: ctx.transactionId,
          },
        });

        await createReturnNotificationInTx(tx, {
          recipientUserId: link.parentUser.id,
          eventType: 'RETURN_REQUEST_COMPLETED',
          title: `Automatic Coin Return ${reqRow.referenceCode}`,
          message: `${link.childUser.displayName} automatically returned ${amount.toString(10)} ${policy.coinSymbol} to your wallet.`,
          resourceId: reqRow.id,
          actionUrl: `/admin/coin-returns/${reqRow.id}`,
        });
      },
    });

    if (!createdRequestId) {
      const replay = await prisma.coinReturnRequest.findUniqueOrThrow({
        where: {
          playerUserId_idempotencyScope_idempotencyKey: {
            playerUserId: actor.userId,
            idempotencyScope: 'COIN_RETURN_SUBMIT',
            idempotencyKey: input.idempotencyKey,
          },
        },
        include: REQUEST_DETAIL_INCLUDE,
      });
      return toCoinReturnRequestDetailDto(replay);
    }

    const persisted = await prisma.coinReturnRequest.findUniqueOrThrow({
      where: { id: createdRequestId },
      include: REQUEST_DETAIL_INCLUDE,
    });
    return toCoinReturnRequestDetailDto(persisted);
  }

  // Branch B: MANUAL APPROVAL -> atomic PENDING creation + balance reservation + attachment claim
  const persisted = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.coinReturnRequest.findUnique({
        where: {
          playerUserId_idempotencyScope_idempotencyKey: {
            playerUserId: actor.userId,
            idempotencyScope: 'COIN_RETURN_SUBMIT',
            idempotencyKey: input.idempotencyKey,
          },
        },
        include: REQUEST_DETAIL_INCLUDE,
      });
      if (existing) {
        if (existing.requestFingerprint !== fingerprint) {
          throw new ConflictAppError(
            'Idempotency key mismatch.',
            'IDEMPOTENCY_PAYLOAD_MISMATCH',
          );
        }
        return existing;
      }

      const link = await resolveVerifiedPlayerHierarchy(tx, actor.userId);
      if (link.childUser.status !== 'ACTIVE' || link.parentUser.status !== 'ACTIVE') {
        throw new ForbiddenAppError(
          'Your account or assigned Parent Admin account is inactive.',
          'ACCOUNT_INACTIVE',
        );
      }

      const pendingCount = await tx.coinReturnRequest.count({
        where: { playerUserId: actor.userId, status: 'PENDING' },
      });
      if (pendingCount >= policy.maxPendingPerPlayer) {
        throw new ValidationAppError(
          `You already have ${policy.maxPendingPerPlayer} pending coin return requests.`,
        );
      }

      const dayStart = getUtcDayStart();
      const dailyAgg = await tx.coinReturnRequest.aggregate({
        where: {
          playerUserId: actor.userId,
          status: { in: ['PENDING', 'APPROVED', 'COMPLETED'] },
          submittedAt: { gte: dayStart },
        },
        _sum: { amount: true },
      });
      const returnedToday = dailyAgg._sum.amount ?? 0n;
      if (returnedToday + amount > policy.dailyPlayerReturnLimit) {
        throw new ValidationAppError(
          `Return request exceeds daily Player limit (${policy.dailyPlayerReturnLimit.toString(10)}).`,
        );
      }

      const playerWallet = await ensureUserWallet(tx, actor.userId, 'PLAYER');
      const adminWallet = await ensureUserWallet(tx, link.parentUser.id, 'ADMIN');

      const now = new Date();
      const expiresAt = new Date(
        now.getTime() + policy.expirationHours * 3600 * 1000,
      );
      const referenceCode = generateTransactionReference('RET');

      const reqRow = await tx.coinReturnRequest.create({
        data: {
          referenceCode,
          status: 'PENDING',
          processingMode: 'MANUAL_APPROVAL',
          amount,
          playerUserId: actor.userId,
          parentAdminUserId: link.parentUser.id,
          sourceWalletId: playerWallet.id,
          destinationWalletId: adminWallet.id,
          remarks: trimmedRemarks,
          idempotencyScope: 'COIN_RETURN_SUBMIT',
          idempotencyKey: input.idempotencyKey,
          requestFingerprint: fingerprint,
          configVersion: policy.configVersion,
          policySnapshot: policySnapshotPayload,
          requestId: meta.requestId,
          submittedAt: now,
          expiresAt,
        },
      });

      const reservation = await reserveWalletBalanceInTx(tx, {
        walletId: playerWallet.id,
        returnRequestId: reqRow.id,
        amount,
      });

      if (input.attachmentId) {
        await attachVerifiedStagedAttachmentInTx(tx, {
          attachmentId: input.attachmentId,
          playerUserId: actor.userId,
          returnRequestId: reqRow.id,
          retentionDays: policy.attachmentRetentionDays,
          meta,
        });
      }

      await tx.coinReturnStatusHistory.create({
        data: {
          returnRequestId: reqRow.id,
          fromStatus: null,
          toStatus: 'PENDING',
          actorUserId: actor.userId,
          reason: trimmedRemarks ?? 'Submitted return request pending parent Admin review.',
          requestId: meta.requestId,
          createdAt: now,
        },
      });

      await Promise.all([
        recordAuditLog(tx, {
          actorUserId: actor.userId,
          action: 'COIN_RETURN_CREATED',
          targetType: 'coin_return_request',
          targetId: reqRow.id,
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {
            referenceCode,
            processingMode: 'MANUAL_APPROVAL',
            amount: amount.toString(10),
            parentAdminUserId: link.parentUser.id,
            reservationId: reservation.reservationId,
          },
        }),
        recordAuditLog(tx, {
          actorUserId: actor.userId,
          action: 'COIN_RESERVATION_CREATED',
          targetType: 'coin_reservation',
          targetId: reservation.reservationId,
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {
            returnRequestId: reqRow.id,
            walletId: playerWallet.id,
            amount: amount.toString(10),
            reservedBalanceAfter: reservation.nextReservedBalance.toString(10),
          },
        }),
      ]);

      await createReturnNotificationInTx(tx, {
        recipientUserId: link.parentUser.id,
        eventType: 'RETURN_REQUEST_SUBMITTED',
        title: `New Coin Return Request ${referenceCode}`,
        message: `${link.childUser.displayName} requested to return ${amount.toString(10)} ${policy.coinSymbol}. Review required.`,
        resourceId: reqRow.id,
        actionUrl: `/admin/coin-returns/${reqRow.id}`,
      });

      return tx.coinReturnRequest.findUniqueOrThrow({
        where: { id: reqRow.id },
        include: REQUEST_DETAIL_INCLUDE,
      });
    },
    { isolationLevel: 'Serializable', timeout: 15_000 },
  );

  return toCoinReturnRequestDetailDto(persisted);
}

// =============================================================================
// Admin Approve & Reject (Atomic Ledger Completion / Reservation Release)
// =============================================================================

export async function approveCoinReturnRequest(
  actor: AuthContext,
  requestId: string,
  input: ApproveCoinReturnInput,
  meta: RequestActorMeta,
): Promise<CoinReturnRequestDetailDto> {
  if (actor.role !== 'ADMIN') {
    throw new ForbiddenAppError('Only ADMIN accounts may approve Player return requests.');
  }

  const prisma = requireDatabase();

  // Check ownership and due expiration cleanly outside settlement transaction first
  const preCheck = await prisma.coinReturnRequest.findUnique({
    where: { id: requestId },
    include: {
      reservation: true,
      settlementTransaction: { select: { actorUserId: true, idempotencyKey: true } },
    },
  });

  if (!preCheck || preCheck.parentAdminUserId !== actor.userId) {
    if (preCheck) {
      await recordAuditLogBestEffort(prisma, {
        actorUserId: actor.userId,
        action: 'AUTHZ_VIOLATION',
        targetType: 'coin_return_request',
        targetId: requestId,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { reason: 'CROSS_ADMIN_RETURN_APPROVE_ATTEMPT' },
      });
    }
    throw new NotFoundAppError('Coin return request not found.');
  }

  if (preCheck.status === 'PENDING' && preCheck.expiresAt <= new Date()) {
    await prisma.$transaction(
      (tx) => expireReturnRequestInTx(tx, requestId, meta),
      { isolationLevel: 'Serializable', timeout: 15_000 },
    );
    throw new ConflictAppError(
      'This coin return request has expired and its reserved coins were released.',
      'RETURN_REQUEST_EXPIRED',
    );
  }

  // Idempotent retry detection if already completed under this exact idempotencyKey
  if (
    preCheck.status === 'COMPLETED' &&
    preCheck.settlementTransaction?.actorUserId === actor.userId &&
    preCheck.settlementTransaction.idempotencyKey === input.idempotencyKey
  ) {
    const existingDetail = await prisma.coinReturnRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: REQUEST_DETAIL_INCLUDE,
    });
    return toCoinReturnRequestDetailDto(existingDetail);
  }

  if (preCheck.status !== 'PENDING') {
    throw new ConflictAppError(
      `Return request cannot be approved in status ${preCheck.status}.`,
      'RETURN_REQUEST_NOT_PENDING',
    );
  }

  if (!preCheck.reservation || preCheck.reservation.status !== 'ACTIVE') {
    throw new ConflictAppError(
      'Return request reservation is no longer active.',
      'RESERVATION_NOT_ACTIVE',
    );
  }

  const fingerprint = computeRequestFingerprint({
    op: 'COIN_RETURN_APPROVE',
    requestId,
    remarks: input.remarks?.trim() ?? null,
  });

  const policySnapshot = await getCoinReturnPolicySnapshot(prisma);
  if (policySnapshot.maintenanceMode) {
    throw new ServiceUnavailableAppError(
      'Coin return approvals are paused during maintenance mode.',
      'MAINTENANCE_MODE',
    );
  }

  await executeDoubleEntryMovement(prisma, {
    actorUserId: actor.userId,
    transactionType: 'COIN_RETURN',
    idempotencyScope: `COIN_RETURN_APPROVE:${requestId}`,
    idempotencyKey: input.idempotencyKey,
    requestFingerprint: fingerprint,
    configVersion: preCheck.configVersion,
    remarks: input.remarks?.trim() ?? preCheck.remarks,
    meta,
    consumeReservation: {
      reservationId: preCheck.reservation.id,
      walletId: preCheck.sourceWalletId,
      amount: preCheck.amount,
    },
    prepareWalletsAndValidate: async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{
          id: string;
          status: CoinReturnRequestStatus;
          expires_at: Date;
          parent_admin_user_id: string;
          player_user_id: string;
          source_wallet_id: string;
          destination_wallet_id: string;
          amount: bigint;
        }>
      >`
        SELECT "id", "status"::text AS "status", "expires_at", "parent_admin_user_id", "player_user_id", "source_wallet_id", "destination_wallet_id", "amount"
        FROM "coin_return_requests"
        WHERE "id" = ${requestId}::uuid
        FOR UPDATE
      `;

      const row = locked[0];
      if (!row || row.parent_admin_user_id !== actor.userId) {
        throw new NotFoundAppError('Coin return request not found.');
      }
      assertValidReturnStatusTransition(row.status, 'APPROVED');
      assertValidReturnStatusTransition('APPROVED', 'COMPLETED');

      if (row.expires_at <= new Date()) {
        throw new ConflictAppError(
          'This coin return request has expired and cannot be approved.',
          'RETURN_REQUEST_EXPIRED',
        );
      }

      const link = await resolveVerifiedPlayerHierarchy(tx, row.player_user_id);
      if (link.parentUser.id !== actor.userId) {
        throw new NotFoundAppError('Coin return request not found.');
      }
      if (link.parentUser.status !== 'ACTIVE' || link.childUser.status !== 'ACTIVE') {
        throw new ForbiddenAppError(
          'Both Player and assigned Parent Admin accounts must be active.',
          'ACCOUNT_INACTIVE',
        );
      }

      return {
        sourceWalletId: row.source_wallet_id,
        destinationWalletId: row.destination_wallet_id,
        amount: BigInt(row.amount),
        auditAction: 'COIN_RETURN_COMPLETED',
        auditMetadata: {
          returnRequestId: row.id,
          referenceCode: preCheck.referenceCode,
          playerUserId: row.player_user_id,
        },
      };
    },
    onCommittedInTx: async (tx, ctx) => {
      const approvalNote = input.remarks?.trim() || null;

      await tx.coinReturnRequest.update({
        where: { id: requestId },
        data: {
          status: 'COMPLETED',
          reviewedByUserId: actor.userId,
          settlementTransactionId: ctx.transactionId,
          approvedAt: ctx.now,
          completedAt: ctx.now,
        },
      });

      await tx.coinReturnStatusHistory.createMany({
        data: [
          {
            returnRequestId: requestId,
            fromStatus: 'PENDING',
            toStatus: 'APPROVED',
            actorUserId: actor.userId,
            reason: approvalNote ?? 'Approved by assigned parent Admin.',
            requestId: meta.requestId,
            createdAt: ctx.now,
          },
          {
            returnRequestId: requestId,
            fromStatus: 'APPROVED',
            toStatus: 'COMPLETED',
            actorUserId: actor.userId,
            reason: 'Double-entry settlement completed and reservation consumed.',
            transactionId: ctx.transactionId,
            requestId: meta.requestId,
            createdAt: ctx.now,
          },
        ],
      });

      await Promise.all([
        recordAuditLog(tx, {
          actorUserId: actor.userId,
          action: 'COIN_RETURN_APPROVED',
          targetType: 'coin_return_request',
          targetId: requestId,
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {
            referenceCode: preCheck.referenceCode,
            transactionId: ctx.transactionId,
            amount: preCheck.amount.toString(10),
          },
        }),
        recordAuditLog(tx, {
          actorUserId: actor.userId,
          action: 'COIN_RESERVATION_CONSUMED',
          targetType: 'coin_reservation',
          targetId: preCheck.reservation!.id,
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {
            returnRequestId: requestId,
            transactionId: ctx.transactionId,
            amount: preCheck.amount.toString(10),
          },
        }),
      ]);

      await createReturnNotificationInTx(tx, {
        recipientUserId: preCheck.playerUserId,
        eventType: 'RETURN_REQUEST_COMPLETED',
        title: `Coin Return ${preCheck.referenceCode} Completed`,
        message: `Your return request for ${preCheck.amount.toString(10)} VC was approved and settled (${ctx.referenceCode}).`,
        resourceId: requestId,
        actionUrl: `/player/coin-returns/${requestId}`,
      });
    },
  });

  const updatedDetail = await prisma.coinReturnRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: REQUEST_DETAIL_INCLUDE,
  });
  return toCoinReturnRequestDetailDto(updatedDetail);
}

export async function rejectCoinReturnRequest(
  actor: AuthContext,
  requestId: string,
  input: RejectCoinReturnInput,
  meta: RequestActorMeta,
): Promise<CoinReturnRequestDetailDto> {
  if (actor.role !== 'ADMIN') {
    throw new ForbiddenAppError('Only ADMIN accounts may reject Player return requests.');
  }

  const prisma = requireDatabase();
  const reason = input.reason.trim();

  const updated = await prisma.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{
          id: string;
          reference_code: string;
          status: CoinReturnRequestStatus;
          amount: bigint;
          player_user_id: string;
          parent_admin_user_id: string;
          expires_at: Date;
        }>
      >`
        SELECT "id", "reference_code", "status"::text AS "status", "amount", "player_user_id", "parent_admin_user_id", "expires_at"
        FROM "coin_return_requests"
        WHERE "id" = ${requestId}::uuid
        FOR UPDATE
      `;

      const row = locked[0];
      if (!row || row.parent_admin_user_id !== actor.userId) {
        if (row) {
          await recordAuditLog(tx, {
            actorUserId: actor.userId,
            action: 'AUTHZ_VIOLATION',
            targetType: 'coin_return_request',
            targetId: requestId,
            requestId: meta.requestId,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            metadata: { reason: 'CROSS_ADMIN_RETURN_REJECT_ATTEMPT' },
          });
        }
        throw new NotFoundAppError('Coin return request not found.');
      }

      if (isTerminalReturnStatus(row.status)) {
        throw new ConflictAppError(
          `Return request is already in terminal status ${row.status}.`,
          'RETURN_REQUEST_TERMINAL',
        );
      }
      assertValidReturnStatusTransition(row.status, 'REJECTED');

      const now = new Date();
      await tx.coinReturnRequest.update({
        where: { id: row.id },
        data: {
          status: 'REJECTED',
          rejectionReason: reason,
          reviewedByUserId: actor.userId,
          rejectedAt: now,
        },
      });

      const released = await releaseWalletReservationInTx(tx, {
        returnRequestId: row.id,
        releaseReason: 'REJECTED_BY_ADMIN',
      });

      await tx.coinReturnStatusHistory.create({
        data: {
          returnRequestId: row.id,
          fromStatus: row.status,
          toStatus: 'REJECTED',
          actorUserId: actor.userId,
          reason,
          requestId: meta.requestId,
          createdAt: now,
        },
      });

      await recordAuditLog(tx, {
        actorUserId: actor.userId,
        action: 'COIN_RETURN_REJECTED',
        targetType: 'coin_return_request',
        targetId: row.id,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          referenceCode: row.reference_code,
          reason,
          amount: BigInt(row.amount).toString(10),
        },
      });

      if (released) {
        await recordAuditLog(tx, {
          actorUserId: actor.userId,
          action: 'COIN_RESERVATION_RELEASED',
          targetType: 'coin_reservation',
          targetId: released.reservationId,
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {
            returnRequestId: row.id,
            amount: released.releasedAmount.toString(10),
            reason: 'REJECTED_BY_ADMIN',
          },
        });
      }

      await createReturnNotificationInTx(tx, {
        recipientUserId: row.player_user_id,
        eventType: 'RETURN_REQUEST_REJECTED',
        title: `Coin Return ${row.reference_code} Rejected`,
        message: `Your return request for ${BigInt(row.amount).toString(10)} VC was rejected: "${reason}". Reserved points were returned to your available balance.`,
        resourceId: row.id,
        actionUrl: `/player/coin-returns/${row.id}`,
      });

      return tx.coinReturnRequest.findUniqueOrThrow({
        where: { id: row.id },
        include: REQUEST_DETAIL_INCLUDE,
      });
    },
    { isolationLevel: 'Serializable', timeout: 15_000 },
  );

  return toCoinReturnRequestDetailDto(updated);
}

// =============================================================================
// Player Cancellation
// =============================================================================

export async function cancelCoinReturnRequest(
  actor: AuthContext,
  requestId: string,
  input: CancelCoinReturnInput,
  meta: RequestActorMeta,
): Promise<CoinReturnRequestDetailDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Only the owning PLAYER may cancel return requests.');
  }

  const prisma = requireDatabase();
  const reason = input.reason?.trim() || 'Cancelled by Player.';

  const updated = await prisma.$transaction(
    async (tx) => {
      const policy = await getCoinReturnPolicySnapshot(tx);
      if (!policy.playerCancellationEnabled) {
        throw new ForbiddenAppError(
          'Player cancellation is currently disabled by platform settings.',
          'CANCELLATION_DISABLED',
        );
      }

      const locked = await tx.$queryRaw<
        Array<{
          id: string;
          reference_code: string;
          status: CoinReturnRequestStatus;
          amount: bigint;
          player_user_id: string;
          parent_admin_user_id: string;
          policy_snapshot: unknown;
        }>
      >`
        SELECT "id", "reference_code", "status"::text AS "status", "amount", "player_user_id", "parent_admin_user_id", "policy_snapshot"
        FROM "coin_return_requests"
        WHERE "id" = ${requestId}::uuid
        FOR UPDATE
      `;

      const row = locked[0];
      if (!row || row.player_user_id !== actor.userId) {
        throw new NotFoundAppError('Coin return request not found.');
      }

      const snap = extractPolicySnapshotDto(row.policy_snapshot);
      if (!snap.playerCancellationEnabled) {
        throw new ForbiddenAppError(
          'Cancellation is not enabled under this request’s snapshotted policy.',
          'CANCELLATION_DISABLED',
        );
      }

      if (isTerminalReturnStatus(row.status)) {
        throw new ConflictAppError(
          `Return request is already ${row.status} and cannot be cancelled.`,
          'RETURN_REQUEST_TERMINAL',
        );
      }
      assertValidReturnStatusTransition(row.status, 'CANCELLED');

      const now = new Date();
      await tx.coinReturnRequest.update({
        where: { id: row.id },
        data: {
          status: 'CANCELLED',
          cancellationReason: reason,
          cancelledByUserId: actor.userId,
          cancelledAt: now,
        },
      });

      const released = await releaseWalletReservationInTx(tx, {
        returnRequestId: row.id,
        releaseReason: 'CANCELLED_BY_PLAYER',
      });

      await tx.coinReturnStatusHistory.create({
        data: {
          returnRequestId: row.id,
          fromStatus: row.status,
          toStatus: 'CANCELLED',
          actorUserId: actor.userId,
          reason,
          requestId: meta.requestId,
          createdAt: now,
        },
      });

      await recordAuditLog(tx, {
        actorUserId: actor.userId,
        action: 'COIN_RETURN_CANCELLED',
        targetType: 'coin_return_request',
        targetId: row.id,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          referenceCode: row.reference_code,
          reason,
          amount: BigInt(row.amount).toString(10),
        },
      });

      if (released) {
        await recordAuditLog(tx, {
          actorUserId: actor.userId,
          action: 'COIN_RESERVATION_RELEASED',
          targetType: 'coin_reservation',
          targetId: released.reservationId,
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {
            returnRequestId: row.id,
            amount: released.releasedAmount.toString(10),
            reason: 'CANCELLED_BY_PLAYER',
          },
        });
      }

      await createReturnNotificationInTx(tx, {
        recipientUserId: row.parent_admin_user_id,
        eventType: 'RETURN_REQUEST_CANCELLED',
        title: `Coin Return ${row.reference_code} Cancelled`,
        message: `Player cancelled pending coin return request ${row.reference_code} (${BigInt(row.amount).toString(10)} VC).`,
        resourceId: row.id,
        actionUrl: `/admin/coin-returns/${row.id}`,
      });

      return tx.coinReturnRequest.findUniqueOrThrow({
        where: { id: row.id },
        include: REQUEST_DETAIL_INCLUDE,
      });
    },
    { isolationLevel: 'Serializable', timeout: 15_000 },
  );

  return toCoinReturnRequestDetailDto(updated);
}

// =============================================================================
// Role-Scoped Listings & Details
// =============================================================================

export async function listScopedCoinReturns(
  actor: AuthContext,
  query: ListCoinReturnsQuery,
  meta: RequestActorMeta,
): Promise<{ items: CoinReturnRequestDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();

  if (actor.role === 'PLAYER') {
    await expireOverdueReturnRequests(prisma, meta, { playerUserId: actor.userId });
  } else if (actor.role === 'ADMIN') {
    await expireOverdueReturnRequests(prisma, meta, { parentAdminUserId: actor.userId });
  } else {
    await expireOverdueReturnRequests(prisma, meta);
  }

  const andClauses: Prisma.CoinReturnRequestWhereInput[] = [];

  if (actor.role === 'PLAYER') {
    andClauses.push({ playerUserId: actor.userId });
  } else if (actor.role === 'ADMIN') {
    andClauses.push({ parentAdminUserId: actor.userId });
  } else if (actor.role === 'SUPER_ADMIN') {
    if (query.adminUserId) {
      andClauses.push({ parentAdminUserId: query.adminUserId });
    }
    if (query.playerUserId) {
      andClauses.push({ playerUserId: query.playerUserId });
    }
  }

  if (query.status) {
    andClauses.push({ status: query.status });
  }
  if (query.transactionRef) {
    andClauses.push({
      settlementTransaction: {
        referenceCode: { contains: query.transactionRef, mode: 'insensitive' },
      },
    });
  }
  if (query.search) {
    andClauses.push({
      OR: [
        { referenceCode: { contains: query.search, mode: 'insensitive' } },
        { playerUser: { username: { contains: query.search, mode: 'insensitive' } } },
        { playerUser: { displayName: { contains: query.search, mode: 'insensitive' } } },
        {
          settlementTransaction: {
            referenceCode: { contains: query.search, mode: 'insensitive' },
          },
        },
      ],
    });
  }
  if (query.dateFrom || query.dateTo) {
    andClauses.push({
      submittedAt: {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
      },
    });
  }

  const where: Prisma.CoinReturnRequestWhereInput =
    andClauses.length > 0 ? { AND: andClauses } : {};

  const skip = (query.page - 1) * query.pageSize;
  const [totalItems, rows] = await Promise.all([
    prisma.coinReturnRequest.count({ where }),
    prisma.coinReturnRequest.findMany({
      where,
      orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      skip,
      take: query.pageSize,
      include: REQUEST_SUMMARY_INCLUDE,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  return {
    items: rows.map(toCoinReturnRequestDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function getScopedCoinReturnDetail(
  actor: AuthContext,
  requestId: string,
  meta: RequestActorMeta,
): Promise<CoinReturnRequestDetailDto> {
  const prisma = requireDatabase();

  // Lazily expire this specific request if past expiresAt before reading
  try {
    await prisma.$transaction(
      (tx) => expireReturnRequestInTx(tx, requestId, meta),
      { isolationLevel: 'Serializable', timeout: 15_000 },
    );
  } catch {
    // Non-fatal if locked concurrently
  }

  const row = await prisma.coinReturnRequest.findUnique({
    where: { id: requestId },
    include: REQUEST_DETAIL_INCLUDE,
  });

  if (!row) {
    throw new NotFoundAppError('Coin return request not found.');
  }

  if (actor.role === 'PLAYER' && row.playerUserId !== actor.userId) {
    throw new NotFoundAppError('Coin return request not found.');
  }

  if (actor.role === 'ADMIN' && row.parentAdminUserId !== actor.userId) {
    await recordAuditLogBestEffort(prisma, {
      actorUserId: actor.userId,
      action: 'AUTHZ_VIOLATION',
      targetType: 'coin_return_request',
      targetId: requestId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { reason: 'CROSS_ADMIN_RETURN_DETAIL_ATTEMPT' },
    });
    throw new NotFoundAppError('Coin return request not found.');
  }

  return toCoinReturnRequestDetailDto(row);
}

export async function runSuperAdminReturnMaintenanceSweep(
  actor: AuthContext,
  meta: RequestActorMeta,
): Promise<{ expiredReturnRequests: number; cleanedAttachments: number; expiredSessions: number }> {
  if (actor.role !== 'SUPER_ADMIN') {
    throw new ForbiddenAppError('Only SUPER_ADMIN may run maintenance cleanup.');
  }
  const prisma = requireDatabase();
  const expiredReturnRequests = await expireOverdueReturnRequests(prisma, meta, undefined, 50);
  const { cleanupExpiredUnclaimedAttachments } = await import(
    '../attachments/attachments.service.js'
  );
  const cleanupRes = await cleanupExpiredUnclaimedAttachments(actor, meta, 25);

  return {
    expiredReturnRequests,
    cleanedAttachments: cleanupRes.cleanedAttachments,
    expiredSessions: cleanupRes.expiredSessions,
  };
}
