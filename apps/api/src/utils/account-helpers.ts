import { randomInt } from 'node:crypto';
import type { AccountStatus, AuditLogItemDto, EffectiveAccountStatus } from '@caseno/shared';

export interface RequestActorMeta {
  requestId: string;
  ipAddress: string | null;
  userAgent: string | null;
}

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%^&*()-_=+';
const ALL_CHARS = `${UPPER}${LOWER}${DIGITS}${SYMBOLS}`;

/**
 * Generates a 16-character cryptographically random temporary password that
 * strictly satisfies `passwordPolicySchema`.
 */
export function generateSecureTemporaryPassword(length = 16): string {
  const chars: string[] = [
    UPPER[randomInt(UPPER.length)]!,
    LOWER[randomInt(LOWER.length)]!,
    DIGITS[randomInt(DIGITS.length)]!,
    SYMBOLS[randomInt(SYMBOLS.length)]!,
  ];

  while (chars.length < length) {
    chars.push(ALL_CHARS[randomInt(ALL_CHARS.length)]!);
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    const tmp = chars[i]!;
    chars[i] = chars[j]!;
    chars[j] = tmp;
  }

  return chars.join('');
}

export function computeEffectivePlayerStatus(
  playerStatus: AccountStatus,
  parentAdminStatus: AccountStatus | null | undefined,
): EffectiveAccountStatus {
  if (playerStatus === 'ACTIVE' && parentAdminStatus && parentAdminStatus !== 'ACTIVE') {
    return 'SUSPENDED_BY_ADMIN';
  }
  return playerStatus;
}

export const AUDIT_LOG_ITEM_SELECT = {
  id: true,
  actorUserId: true,
  action: true,
  targetType: true,
  targetId: true,
  requestId: true,
  ipAddress: true,
  createdAt: true,
  actorUser: { select: { username: true } },
} as const;

export function toAuditLogItemDto(row: {
  id: string;
  actorUserId: string | null;
  actorUser?: { username: string } | null;
  action: string;
  targetType: string;
  targetId: string | null;
  requestId: string | null;
  ipAddress: string | null;
  createdAt: Date;
}): AuditLogItemDto {
  return {
    id: row.id,
    actorUserId: row.actorUserId,
    actorUsername: row.actorUser?.username ?? null,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    requestId: row.requestId,
    ipAddress: row.ipAddress,
    createdAt: row.createdAt.toISOString(),
  };
}
