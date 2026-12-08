/**
 * Future Database-Backed Business Configuration Defaults (Phase 3+)
 *
 * All values here represent safe defaults and schema definitions for the
 * `SystemSettings` database table.
 *
 * INVARIANTS:
 * - Security-critical protections (in `security.ts`) MUST NOT be disabled or relaxed
 *   through ordinary business configuration.
 * - Free-play difficulty levels govern transparent game mechanics only, NEVER hidden
 *   player-specific outcome manipulation.
 */
export const BUSINESS_CONFIG_DEFAULTS = {
  virtualCoinDisplayName: 'Virtual Coins',
  virtualCoinSymbol: 'VC',
  coinAllocationLimits: {
    minPerTransaction: 1,
    maxPerTransaction: 100_000,
    dailyAdminAllocationCap: 1_000_000,
  },
  returnRequestLimits: {
    minAmount: 1,
    maxAmount: 100_000,
    dailyPlayerReturnLimit: 200_000,
    maxPendingPerPlayer: 3,
    expirationHours: 72,
    playerCancellationEnabled: true,
    attachmentRetentionDays: 90,
  },
  approvalRequirements: {
    requireParentApprovalForReturns: true,
    requireRemarksOnReturn: true,
  },
  attachmentRequirements: {
    requireAttachmentOnReturn: false,
    maxAttachmentsPerRequest: 1,
  },
  attachmentMaxSizeBytes: 5 * 1024 * 1024, // 5 MB default (hard security ceiling: 10 MB)
  allowedImageFormats: ['image/png', 'image/jpeg', 'image/webp'] as const,
  maxPlayersPerAdmin: 100,
  gameAvailability: {
    lobbyEnabled: true, // Activated in Phase 7 (engines remain disabled until Phase 8)
  },
  freePlayDifficultyLevels: ['casual', 'standard', 'challenge'] as const,
  defaultFreePlayDifficulty: 'standard' as const,
  sessionDurationMinutes: 60,
  maintenanceMode: false,
  notificationSettings: {
    inAppNotificationsEnabled: true,
  },
} as const;

export type BusinessConfigDefaults = typeof BUSINESS_CONFIG_DEFAULTS;
