import type { Prisma, PrismaClient } from '@prisma/client';
import { logger } from '../../utils/logger.js';

type DbClient = PrismaClient | Prisma.TransactionClient;

export type AuditAction =
  | 'AUTH_LOGIN_SUCCESS'
  | 'AUTH_LOGIN_FAILED'
  | 'AUTH_LOGOUT'
  | 'AUTH_SESSION_REVOKED'
  | 'AUTH_PASSWORD_CHANGED'
  | 'AUTH_PASSWORD_RESET_COMPLETED'
  | 'AUTH_ACCOUNT_LOCKED'
  | 'SUPER_ADMIN_BOOTSTRAPPED'
  | 'MFA_ENROLL_STARTED'
  | 'MFA_ENROLL_COMPLETED'
  | 'MFA_VERIFY_SUCCESS'
  | 'MFA_VERIFY_FAILED'
  | 'MFA_RECOVERY_USED'
  | 'AUTHZ_VIOLATION'
  | 'SECURITY_CONFIG_CHANGED'
  | 'ADMIN_CREATED'
  | 'ADMIN_PROFILE_UPDATED'
  | 'ADMIN_SUSPENDED'
  | 'ADMIN_ACTIVATED'
  | 'ADMIN_PASSWORD_RESET'
  | 'ADMIN_SESSIONS_REVOKED'
  | 'ADMIN_OWN_PROFILE_UPDATED'
  | 'PLAYER_CREATED'
  | 'PLAYER_PROFILE_UPDATED'
  | 'PLAYER_PASSWORD_RESET'
  | 'PLAYER_SUSPENDED'
  | 'PLAYER_ACTIVATED'
  | 'PLAYER_SESSIONS_REVOKED'
  | 'BUSINESS_SETTING_UPDATED'
  | 'BUSINESS_SETTING_RESET'
  | 'GAME_CATALOG_CREATED'
  | 'GAME_CATALOG_UPDATED'
  | 'GAME_CATALOG_ENABLED'
  | 'GAME_CATALOG_DISABLED'
  | 'GAME_CATALOG_REORDERED'
  | 'COIN_ISSUED'
  | 'COIN_ALLOCATED'
  | 'COIN_OPERATION_REJECTED'
  | 'COIN_DUPLICATE_CONFLICT'
  | 'COIN_RECONCILIATION_RUN'
  | 'COIN_DISCREPANCY_DETECTED'
  | 'COIN_COMPENSATING_ADJUSTMENT'
  | 'COIN_WALLETS_BACKFILLED'
  | 'COIN_RETURN_CREATED'
  | 'COIN_RETURN_APPROVED'
  | 'COIN_RETURN_COMPLETED'
  | 'GAME_ENTRY_SETTLED'
  | 'GAME_PAYOUT_SETTLED'
  | 'FLAGGED_SESSION_APPROVED'
  | 'FLAGGED_SESSION_VOIDED'
  | 'COIN_RETURN_REJECTED'
  | 'COIN_RETURN_CANCELLED'
  | 'COIN_RETURN_EXPIRED'
  | 'COIN_RESERVATION_CREATED'
  | 'COIN_RESERVATION_RELEASED'
  | 'COIN_RESERVATION_CONSUMED'
  | 'ATTACHMENT_UPLOAD_INTENT'
  | 'ATTACHMENT_UPLOAD_COMPLETED'
  | 'ATTACHMENT_UPLOAD_REJECTED'
  | 'ATTACHMENT_ATTACHED'
  | 'ATTACHMENT_ACCESSED'
  | 'ATTACHMENT_CLEANED_UP'
  | 'PLAYER_OWN_PROFILE_UPDATED'
  | 'GAME_CATEGORY_CREATED'
  | 'GAME_CATEGORY_UPDATED'
  | 'GAME_CATEGORY_REORDERED'
  | 'ANNOUNCEMENT_CREATED'
  | 'ANNOUNCEMENT_UPDATED'
  | 'ANNOUNCEMENT_DELETED'
  | 'GAME_CATALOG_CONFIG_UPDATED'
  | 'GAME_CATALOG_INITIALIZED'
  | 'GAME_SESSION_CREATED'
  | 'GAME_SESSION_PAUSED'
  | 'GAME_SESSION_RESUMED'
  | 'GAME_SESSION_ABANDONED'
  | 'GAME_SESSION_COMPLETED'
  | 'GAME_RESULT_REJECTED'
  | 'GAME_ACHIEVEMENT_UNLOCKED';

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|recovery|cookie|authorization|hash|otp|totp/i;

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => sanitizeValue(item, depth + 1));
  }

  if (typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        clean[key] = '[REDACTED]';
      } else {
        clean[key] = sanitizeValue(entryValue, depth + 1);
      }
    }
    return clean;
  }

  return value;
}

export interface RecordAuditParams {
  actorUserId?: string | null;
  action: AuditAction;
  targetType: string;
  targetId?: string | null;
  requestId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Append-only centralized audit service.
 * Never persists sensitive credentials, raw tokens, MFA secrets, or recovery codes.
 */
export async function recordAuditLog(
  db: DbClient,
  params: RecordAuditParams,
): Promise<void> {
  const sanitizedMetadata = params.metadata
    ? (sanitizeValue(params.metadata) as Prisma.InputJsonValue)
    : undefined;

  await db.auditLog.create({
    data: {
      actorUserId: params.actorUserId ?? null,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId ?? null,
      requestId: params.requestId ?? null,
      ipAddress: params.ipAddress ? params.ipAddress.slice(0, 64) : null,
      userAgent: params.userAgent ? params.userAgent.slice(0, 512) : null,
      metadata: sanitizedMetadata,
    },
  });
}

export async function recordAuditLogBestEffort(
  db: DbClient,
  params: RecordAuditParams,
): Promise<void> {
  try {
    await recordAuditLog(db, params);
  } catch (error) {
    logger.error({ err: error, action: params.action }, 'Failed to write audit log entry');
  }
}
