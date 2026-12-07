import type {
  AttachmentStatus,
  CoinReturnProcessingMode,
  CoinReturnRequestStatus,
  CoinReservationStatus,
} from '@prisma/client';
import type {
  AttachmentDto,
  CoinReservationDto,
  CoinReturnPolicySnapshotDto,
  CoinReturnRequestDetailDto,
  CoinReturnRequestDto,
  CoinReturnStatusHistoryDto,
} from '@caseno/shared';
import { ConflictAppError } from '../../utils/errors.js';

export const ALLOWED_RETURN_TRANSITIONS: Record<
  CoinReturnRequestStatus,
  readonly CoinReturnRequestStatus[]
> = {
  PENDING: ['APPROVED', 'COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED'],
  APPROVED: ['COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export function isTerminalReturnStatus(status: CoinReturnRequestStatus): boolean {
  return ALLOWED_RETURN_TRANSITIONS[status].length === 0;
}

export function canTransitionReturnStatus(
  from: CoinReturnRequestStatus,
  to: CoinReturnRequestStatus,
): boolean {
  return ALLOWED_RETURN_TRANSITIONS[from].includes(to);
}

export function assertValidReturnStatusTransition(
  from: CoinReturnRequestStatus,
  to: CoinReturnRequestStatus,
): void {
  if (!canTransitionReturnStatus(from, to)) {
    throw new ConflictAppError(
      `Invalid return request state transition from ${from} to ${to}.`,
      'INVALID_RETURN_STATE_TRANSITION',
    );
  }
}

export function extractPolicySnapshotDto(raw: unknown): CoinReturnPolicySnapshotDto {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    approvalRequired: Boolean(obj.approvalRequired ?? true),
    attachmentRequired: Boolean(obj.attachmentRequired ?? false),
    remarksRequired: Boolean(obj.remarksRequired ?? true),
    playerCancellationEnabled: Boolean(obj.playerCancellationEnabled ?? true),
    minReturnAmount: String(obj.minReturnAmount ?? '1'),
    maxReturnAmount: String(obj.maxReturnAmount ?? '100000'),
    dailyPlayerReturnLimit: String(obj.dailyPlayerReturnLimit ?? '200000'),
    expirationHours: Number(obj.expirationHours ?? 72),
    configVersion: Number(obj.configVersion ?? 1),
  };
}

export function toAttachmentDto(row: {
  id: string;
  status: AttachmentStatus;
  mimeType: string;
  byteSize: number;
  width: number | null;
  height: number | null;
  originalFilename: string;
  exifStripped: boolean;
  sha256Checksum: string;
  createdAt: Date;
  attachedAt: Date | null;
}): AttachmentDto {
  return {
    id: row.id,
    status: row.status,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
    width: row.width,
    height: row.height,
    originalFilename: row.originalFilename,
    exifStripped: row.exifStripped,
    sha256Checksum: row.sha256Checksum,
    createdAt: row.createdAt.toISOString(),
    attachedAt: row.attachedAt ? row.attachedAt.toISOString() : null,
  };
}

export function toCoinReservationDto(row: {
  id: string;
  walletId: string;
  amount: bigint;
  status: CoinReservationStatus;
  releaseReason: string | null;
  createdAt: Date;
  consumedAt: Date | null;
  releasedAt: Date | null;
}): CoinReservationDto {
  return {
    id: row.id,
    walletId: row.walletId,
    amount: row.amount.toString(10),
    status: row.status,
    releaseReason: row.releaseReason,
    createdAt: row.createdAt.toISOString(),
    consumedAt: row.consumedAt ? row.consumedAt.toISOString() : null,
    releasedAt: row.releasedAt ? row.releasedAt.toISOString() : null,
  };
}

export interface ReturnRequestRowWithRelations {
  id: string;
  referenceCode: string;
  status: CoinReturnRequestStatus;
  processingMode: CoinReturnProcessingMode;
  amount: bigint;
  remarks: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  configVersion: number;
  policySnapshot: unknown;
  playerUserId: string;
  playerUser: { username: string; displayName: string };
  parentAdminUserId: string;
  parentAdminUser: { username: string; displayName: string };
  settlementTransactionId: string | null;
  settlementTransaction: { referenceCode: string } | null;
  attachment: Parameters<typeof toAttachmentDto>[0] | null;
  reservation: Parameters<typeof toCoinReservationDto>[0] | null;
  reviewedByUser?: { username: string } | null;
  cancelledByUser?: { username: string } | null;
  submittedAt: Date;
  expiresAt: Date;
  approvedAt: Date | null;
  completedAt: Date | null;
  rejectedAt: Date | null;
  cancelledAt: Date | null;
  expiredAt: Date | null;
}

export function toCoinReturnRequestDto(
  row: ReturnRequestRowWithRelations,
): CoinReturnRequestDto {
  return {
    id: row.id,
    referenceCode: row.referenceCode,
    status: row.status,
    processingMode: row.processingMode,
    amount: row.amount.toString(10),
    remarks: row.remarks,
    rejectionReason: row.rejectionReason,
    cancellationReason: row.cancellationReason,
    configVersion: row.configVersion,
    playerUserId: row.playerUserId,
    playerUsername: row.playerUser.username,
    playerDisplayName: row.playerUser.displayName,
    parentAdminUserId: row.parentAdminUserId,
    parentAdminUsername: row.parentAdminUser.username,
    parentAdminDisplayName: row.parentAdminUser.displayName,
    settlementTransactionId: row.settlementTransactionId,
    settlementTransactionRef: row.settlementTransaction?.referenceCode ?? null,
    hasAttachment: Boolean(row.attachment),
    attachment: row.attachment ? toAttachmentDto(row.attachment) : null,
    reservation: row.reservation ? toCoinReservationDto(row.reservation) : null,
    submittedAt: row.submittedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    rejectedAt: row.rejectedAt ? row.rejectedAt.toISOString() : null,
    cancelledAt: row.cancelledAt ? row.cancelledAt.toISOString() : null,
    expiredAt: row.expiredAt ? row.expiredAt.toISOString() : null,
  };
}

export function toCoinReturnRequestDetailDto(
  row: ReturnRequestRowWithRelations & {
    statusHistory: Array<{
      id: string;
      fromStatus: CoinReturnRequestStatus | null;
      toStatus: CoinReturnRequestStatus;
      actorUserId: string | null;
      actorUser: { username: string } | null;
      reason: string | null;
      transactionId: string | null;
      createdAt: Date;
    }>;
  },
): CoinReturnRequestDetailDto {
  const statusHistory: CoinReturnStatusHistoryDto[] = row.statusHistory.map((h) => ({
    id: h.id,
    fromStatus: h.fromStatus,
    toStatus: h.toStatus,
    actorUserId: h.actorUserId,
    actorUsername: h.actorUser?.username ?? null,
    reason: h.reason,
    transactionId: h.transactionId,
    createdAt: h.createdAt.toISOString(),
  }));

  return {
    ...toCoinReturnRequestDto(row),
    policySnapshot: extractPolicySnapshotDto(row.policySnapshot),
    reviewedByUsername: row.reviewedByUser?.username ?? null,
    cancelledByUsername: row.cancelledByUser?.username ?? null,
    statusHistory,
  };
}
