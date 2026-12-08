import type { Prisma, PrismaClient } from '@prisma/client';
import type { RequestActorMeta } from '../../utils/account-helpers.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { getCoinReturnPolicySnapshot } from '../coins/coin-config.service.js';
import { releaseWalletReservationInTx } from '../coins/coin-ledger.engine.js';
import { createReturnNotificationInTx } from '../notifications/notifications.service.js';
import { assertValidReturnStatusTransition } from './coin-return-state.js';

/**
 * Transitions one due PENDING return request to EXPIRED inside an active transaction,
 * releasing its coin reservation exactly once and emitting audit + notifications.
 */
export async function expireReturnRequestInTx(
  tx: Prisma.TransactionClient,
  requestId: string,
  meta: RequestActorMeta,
  notificationsEnabled?: boolean,
): Promise<boolean> {
  const locked = await tx.$queryRaw<
    Array<{
      id: string;
      reference_code: string;
      status: string;
      expires_at: Date;
      amount: bigint;
      player_user_id: string;
      parent_admin_user_id: string;
    }>
  >`
    SELECT "id", "reference_code", "status"::text AS "status", "expires_at", "amount", "player_user_id", "parent_admin_user_id"
    FROM "coin_return_requests"
    WHERE "id" = ${requestId}::uuid
    FOR UPDATE
  `;

  const row = locked[0];
  if (!row || row.status !== 'PENDING') {
    return false;
  }

  const now = new Date();
  if (row.expires_at > now) {
    return false;
  }

  assertValidReturnStatusTransition('PENDING', 'EXPIRED');

  const updated = await tx.coinReturnRequest.updateMany({
    where: { id: row.id, status: 'PENDING' },
    data: {
      status: 'EXPIRED',
      expiredAt: now,
    },
  });

  if (updated.count !== 1) {
    return false;
  }

  const released = await releaseWalletReservationInTx(tx, {
    returnRequestId: row.id,
    releaseReason: 'EXPIRED',
  });

  await tx.coinReturnStatusHistory.create({
    data: {
      returnRequestId: row.id,
      fromStatus: 'PENDING',
      toStatus: 'EXPIRED',
      actorUserId: null,
      reason: 'Pending coin return request exceeded configured expiration window.',
      requestId: meta.requestId,
    },
  });

  await recordAuditLog(tx, {
    actorUserId: null,
    action: 'COIN_RETURN_EXPIRED',
    targetType: 'coin_return_request',
    targetId: row.id,
    requestId: meta.requestId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      referenceCode: row.reference_code,
      amount: row.amount.toString(10),
      playerUserId: row.player_user_id,
      parentAdminUserId: row.parent_admin_user_id,
      releasedReservationId: released?.reservationId ?? null,
    },
  });

  if (released) {
    await recordAuditLog(tx, {
      actorUserId: null,
      action: 'COIN_RESERVATION_RELEASED',
      targetType: 'coin_reservation',
      targetId: released.reservationId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        returnRequestId: row.id,
        amount: released.releasedAmount.toString(10),
        reason: 'EXPIRED',
      },
    });
  }

  await Promise.all([
    createReturnNotificationInTx(tx, {
      recipientUserId: row.player_user_id,
      eventType: 'RETURN_REQUEST_EXPIRED',
      title: `Coin Return ${row.reference_code} Expired`,
      message: `Your pending return request for ${row.amount.toString(10)} VC expired and reserved points were released back to your available balance.`,
      resourceId: row.id,
      actionUrl: `/player/coin-returns/${row.id}`,
      notificationsEnabled,
    }),
    createReturnNotificationInTx(tx, {
      recipientUserId: row.parent_admin_user_id,
      eventType: 'RETURN_REQUEST_EXPIRED',
      title: `Coin Return ${row.reference_code} Expired`,
      message: `Pending coin return request ${row.reference_code} (${row.amount.toString(10)} VC) expired without review.`,
      resourceId: row.id,
      actionUrl: `/admin/coin-returns/${row.id}`,
      notificationsEnabled,
    }),
  ]);

  return true;
}

/**
 * Serverless-friendly bounded expiration sweep.
 * Safe to call lazily during list/overview reads or explicit maintenance runs.
 */
export async function expireOverdueReturnRequests(
  prisma: PrismaClient,
  meta: RequestActorMeta,
  filter?: { playerUserId?: string; parentAdminUserId?: string },
  limit = 25,
): Promise<number> {
  const dueRows = await prisma.coinReturnRequest.findMany({
    where: {
      status: 'PENDING',
      expiresAt: { lte: new Date() },
      ...(filter?.playerUserId ? { playerUserId: filter.playerUserId } : {}),
      ...(filter?.parentAdminUserId ? { parentAdminUserId: filter.parentAdminUserId } : {}),
    },
    orderBy: { expiresAt: 'asc' },
    take: limit,
    select: { id: true },
  });

  if (dueRows.length === 0) {
    return 0;
  }

  const policy = await getCoinReturnPolicySnapshot(prisma);
  const notificationsEnabled =
    policy.inAppNotificationsEnabled && policy.returnNotificationsEnabled;

  let expiredCount = 0;
  for (const candidate of dueRows) {
    try {
      const didExpire = await prisma.$transaction(
        (tx) => expireReturnRequestInTx(tx, candidate.id, meta, notificationsEnabled),
        { isolationLevel: 'Serializable' },
      );
      if (didExpire) {
        expiredCount += 1;
      }
    } catch {
      // Serialization conflicts simply defer to the next bounded sweep without failing reads
    }
  }

  return expiredCount;
}
