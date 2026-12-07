export const ROLE_NAMES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  PLAYER: 'PLAYER',
} as const;

export type RoleName = (typeof ROLE_NAMES)[keyof typeof ROLE_NAMES];

export const ACCOUNT_STATUSES = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISABLED: 'DISABLED',
  PENDING: 'PENDING',
} as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[keyof typeof ACCOUNT_STATUSES];

/**
 * Standard API response conventions across all backend modules.
 */
export interface ApiResponseMeta {
  requestId: string;
  timestamp: string;
  pagination?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: ApiResponseMeta;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
  meta: ApiResponseMeta;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

/**
 * Health and Readiness payloads (strictly non-sensitive).
 */
export interface HealthPayload {
  status: 'ok';
  service: string;
  environment: string;
  uptimeSeconds: number;
}

export type DependencyCheckState = 'healthy' | 'unconfigured' | 'unhealthy';

export interface ReadinessPayload {
  status: 'ready' | 'degraded' | 'not_ready';
  checks: {
    database: {
      status: DependencyCheckState;
      latencyMs?: number;
    };
  };
}

/**
 * Domain permission keys planned for Phase 2+.
 */
export const PERMISSION_KEYS = {
  PLATFORM_SETTINGS_READ: 'platform.settings.read',
  PLATFORM_SETTINGS_WRITE: 'platform.settings.write',
  ADMIN_MANAGE: 'admin.manage',
  PLAYER_MANAGE: 'player.manage',
  USER_READ: 'user.read',
  SESSION_MANAGE: 'session.manage',
  MFA_MANAGE: 'mfa.manage',
  COIN_ALLOCATE: 'coin.allocate',
  COIN_RETURN_REQUEST: 'coin.return.request',
  COIN_RETURN_APPROVE: 'coin.return.approve',
  LEDGER_READ: 'ledger.read',
  AUDIT_READ: 'audit.read',
  GAME_PLAY: 'game.play',
} as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[keyof typeof PERMISSION_KEYS];

/**
 * Sanitized authentication & session DTOs (never expose passwordHash, tokenHash, or MFA secrets).
 */
export interface AuthenticatedUserDto {
  id: string;
  username: string;
  email: string | null;
  displayName: string;
  role: RoleName;
  status: AccountStatus;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  parentUserId: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuthSessionStateDto {
  id: string;
  mfaVerified: boolean;
  mfaRequired: boolean;
  mfaEnrollmentRequired: boolean;
  expiresAt: string;
}

export interface AuthMeDto {
  user: AuthenticatedUserDto;
  session: AuthSessionStateDto;
  permissions: PermissionKey[];
  csrfToken: string;
}

export interface LoginResultDto {
  user: AuthenticatedUserDto;
  session: AuthSessionStateDto;
  csrfToken: string;
}

export interface AuthSessionDto {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  mfaVerified: boolean;
  expiresAt: string;
  lastActivityAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export interface MfaEnrollSetupDto {
  issuer: string;
  accountName: string;
  secretBase32: string;
  otpauthUri: string;
}

export interface MfaEnrollConfirmDto {
  mfaEnabled: true;
  recoveryCodes: string[];
}

/**
 * Phase 3 — Super Admin Management DTOs (strictly sanitized).
 */
export type EffectiveAccountStatus =
  | AccountStatus
  | 'SUSPENDED_BY_ADMIN';

export interface SuperAdminDashboardDto {
  counts: {
    adminsTotal: number;
    adminsActive: number;
    adminsSuspended: number;
    playersTotal: number;
    playersActive: number;
    playersSuspended: number;
  };
  recentAccounts: Array<{
    id: string;
    username: string;
    displayName: string;
    role: RoleName;
    status: AccountStatus;
    createdAt: string;
  }>;
  recentActivity: AuditLogItemDto[];
  securityAlerts: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string | null;
    createdAt: string;
    summary: string;
  }>;
  platformStatus: {
    maintenanceMode: boolean;
    configuredSettingsCount: number;
    totalRegisteredSettingsCount: number;
    gamesCount: number;
    enabledGamesCount: number;
  };
  virtualCoinSummary: {
    integrated: false;
    targetPhase: 5;
    notice: string;
  };
}

export interface AdminSummaryDto {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  mobileNumber: string | null;
  status: AccountStatus;
  mustChangePassword: boolean;
  playerCount: number;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminDetailDto extends AdminSummaryDto {
  adminNotes: string | null;
  suspendedAt: string | null;
  suspendedReason: string | null;
  activeSessionsCount: number;
  assignedPlayers: Array<{
    id: string;
    username: string;
    displayName: string;
    status: AccountStatus;
    effectiveStatus: EffectiveAccountStatus;
    lastLoginAt: string | null;
    createdAt: string;
  }>;
  recentAuditLogs: AuditLogItemDto[];
  virtualCoinWallet: {
    integrated: false;
    targetPhase: 5;
    notice: string;
  };
}

export interface CreateAdminResultDto {
  admin: AdminSummaryDto;
  generatedTemporaryPassword: string | null;
}

export interface ResetAdminPasswordResultDto {
  adminId: string;
  generatedTemporaryPassword: string | null;
  revokedSessionsCount: number;
}

export interface GlobalPlayerSummaryDto {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  mobileNumber: string | null;
  status: AccountStatus;
  effectiveStatus: EffectiveAccountStatus;
  parentAdmin: {
    id: string;
    username: string;
    displayName: string;
    status: AccountStatus;
  } | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface GlobalPlayerDetailDto extends GlobalPlayerSummaryDto {
  adminNotes: string | null;
  suspendedAt: string | null;
  suspendedReason: string | null;
  activeSessionsCount: number;
  recentAuditLogs: AuditLogItemDto[];
  virtualCoinWallet: {
    integrated: false;
    targetPhase: 5;
    notice: string;
  };
}

export interface BusinessSettingItemDto {
  key: string;
  label: string;
  category: string;
  valueType: string;
  value: unknown;
  defaultValue: unknown;
  isDefault: boolean;
  allowedValues?: readonly string[];
  min?: number;
  max?: number;
  isPublic: boolean;
  editable: boolean;
  versioned: boolean;
  version: number;
  description: string;
  updatedAt: string | null;
}

export interface SettingHistoryItemDto {
  id: string;
  settingKey: string;
  previousValue: unknown;
  newValue: unknown;
  version: number;
  changedByUsername: string | null;
  changeReason: string | null;
  requestId: string | null;
  createdAt: string;
}

export type FreePlayDifficulty = 'casual' | 'standard' | 'challenge';

export interface GameCatalogItemDto {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string | null;
  thumbnailRef: string | null;
  displayOrder: number;
  isEnabled: boolean;
  isPlayable: false;
  maintenanceMode: boolean;
  supportedDifficulties: FreePlayDifficulty[];
  gameConfig: Record<string, unknown>;
  configVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogItemDto {
  id: string;
  actorUserId: string | null;
  actorUsername: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  requestId: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuditLogDetailDto extends AuditLogItemDto {
  userAgent: string | null;
  metadata: Record<string, unknown> | null;
}

export interface SuperAdminSecurityOverviewDto {
  account: AuthenticatedUserDto;
  activeSessions: AuthSessionDto[];
  recentLogins: AuditLogItemDto[];
  failedLogins: AuditLogItemDto[];
  lockoutPolicy: {
    maxFailedAttempts: number;
    lockoutDurationMinutes: number;
    mfaMaxFailedAttempts: number;
    mfaLockoutDurationMinutes: number;
  };
  securityPolicySummary: {
    passwordMinLength: number;
    sessionExpirationSeconds: number;
    sessionIdleTimeoutSeconds: number;
    mfaMandatoryInProduction: boolean;
    note: string;
  };
}

/**
 * Phase 4 — Admin Panel & Player Management DTOs (strictly sanitized).
 */
export interface AdminPlayerSummaryDto {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  mobileNumber: string | null;
  status: AccountStatus;
  effectiveStatus: EffectiveAccountStatus;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminPlayerDetailDto extends AdminPlayerSummaryDto {
  adminNotes: string | null;
  suspendedAt: string | null;
  suspendedReason: string | null;
  activeSessionsCount: number;
  recentAuditLogs: AuditLogItemDto[];
  virtualCoinSummary: {
    integrated: false;
    targetPhase: 5;
    notice: string;
  };
  gameHistorySummary: {
    integrated: false;
    targetPhase: 8;
    notice: string;
  };
}

export interface CreatePlayerResultDto {
  player: AdminPlayerSummaryDto;
  generatedTemporaryPassword: string | null;
}

export interface ResetPlayerPasswordResultDto {
  playerId: string;
  generatedTemporaryPassword: string | null;
  revokedSessionsCount: number;
}

export interface AdminDashboardDto {
  counts: {
    playersTotal: number;
    playersActive: number;
    playersSuspended: number;
    maxPlayersPerAdmin: number;
    remainingCapacity: number;
    creationEnabled: boolean;
    maintenanceMode: boolean;
  };
  recentPlayers: AdminPlayerSummaryDto[];
  recentPlayerActivity: AuditLogItemDto[];
  recentSecurityActivity: AuditLogItemDto[];
  adminAccount: {
    id: string;
    username: string;
    displayName: string;
    status: AccountStatus;
    lastLoginAt: string | null;
    createdAt: string;
  };
  parentSuperAdmin: {
    username: string;
    displayName: string;
  } | null;
  virtualCoinSummary: {
    integrated: false;
    targetPhase: 5;
    notice: string;
  };
}

export interface AdminProfileDto {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  mobileNumber: string | null;
  role: RoleName;
  status: AccountStatus;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  parentSuperAdmin: {
    username: string;
    displayName: string;
  } | null;
}

export interface AdminEffectiveSettingsDto {
  maxPlayersPerAdmin: number;
  creationEnabled: boolean;
  minUsernameLength: number;
  maxUsernameLength: number;
  defaultPlayerStatus: 'ACTIVE' | 'PENDING';
  maintenanceMode: boolean;
  virtualCoinDisplayName: string;
  virtualCoinSymbol: string;
  minAllocationAmount: number;
  maxAllocationAmount: number;
  minReturnAmount: number;
  maxReturnAmount: number;
  dailyAdminAllocationLimit: number;
  returnApprovalRequired: boolean;
  returnAttachmentRequired: boolean;
  returnRemarksRequired: boolean;
  capacityRuleNote: string;
}

/**
 * Phase 5 — Secure Virtual Coin Ledger & Accounting DTOs
 * All large integer balances and amounts are serialized as decimal strings.
 */
export type CoinWalletAccountType =
  | 'TREASURY'
  | 'ISSUANCE_CONTRA'
  | 'ADMIN'
  | 'PLAYER';

export type CoinTransactionType =
  | 'TREASURY_ISSUANCE'
  | 'SUPER_ADMIN_ALLOCATION'
  | 'ADMIN_ALLOCATION'
  | 'COMPENSATING_ADJUSTMENT';

export type CoinTransactionStatus = 'COMPLETED' | 'REJECTED';

export type CoinLedgerEntryDirection = 'DEBIT' | 'CREDIT';

export interface CoinWalletDto {
  id: string;
  ownerUserId: string | null;
  ownerUsername: string | null;
  ownerDisplayName: string | null;
  ownerRole: RoleName | null;
  ownerStatus: AccountStatus | null;
  effectiveOwnerStatus: EffectiveAccountStatus | null;
  accountType: CoinWalletAccountType;
  balance: string;
  version: number;
  updatedAt: string;
  createdAt: string;
}

export interface CoinLedgerEntryDto {
  id: string;
  transactionId: string;
  walletId: string;
  walletAccountType: CoinWalletAccountType;
  ownerUsername: string | null;
  direction: CoinLedgerEntryDirection;
  amount: string;
  balanceAfter: string;
  prevEntryHash: string | null;
  entryHash: string;
  createdAt: string;
}

export interface CoinTransactionDto {
  id: string;
  referenceCode: string;
  transactionType: CoinTransactionType;
  status: CoinTransactionStatus;
  amount: string;
  actorUserId: string;
  actorUsername: string | null;
  sourceWalletId: string;
  sourceAccountType: CoinWalletAccountType;
  sourceOwnerUsername: string | null;
  destinationWalletId: string;
  destinationAccountType: CoinWalletAccountType;
  destinationOwnerUsername: string | null;
  relatedTransactionId: string | null;
  configVersion: number;
  remarks: string | null;
  requestId: string | null;
  idempotentReplay?: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface CoinTransactionDetailDto extends CoinTransactionDto {
  entries: CoinLedgerEntryDto[];
}

export interface CoinIssuanceRecordDto {
  id: string;
  transactionId: string;
  referenceCode: string;
  actorUsername: string | null;
  amount: string;
  reason: string;
  treasuryBalanceAfter: string;
  totalIssuedSupplyAfter: string;
  configVersion: number;
  requestId: string | null;
  createdAt: string;
}

export interface CoinReconciliationIssueDto {
  id: string;
  issueType: string;
  severity: string;
  walletId: string | null;
  transactionId: string | null;
  expectedValue: string | null;
  actualValue: string | null;
  description: string;
  createdAt: string;
}

export interface CoinReconciliationRunDto {
  id: string;
  triggeredByUsername: string | null;
  status: 'MATCHED' | 'DISCREPANCY_FOUND';
  walletsChecked: number;
  transactionsChecked: number;
  issuesFound: number;
  totalTreasuryBalance: string;
  totalIssuedSupply: string;
  totalDistributedBalance: string;
  requestId: string | null;
  startedAt: string;
  completedAt: string;
  issues?: CoinReconciliationIssueDto[];
}

export interface CoinPolicySummaryDto {
  coinDisplayName: string;
  coinSymbol: string;
  moduleEnabled: boolean;
  maintenanceMode: boolean;
  minAllocationAmount: string;
  maxAllocationAmount: string;
  dailyAdminAllocationLimit: string;
  dailySuperAdminAllocationLimit: string;
  maxDemonstrationSupply: string;
  maxIssuancePerOperation: string;
  dailySuperAdminIssuanceLimit: string;
  configVersion: number;
}

export interface SuperAdminCoinOverviewDto {
  policy: CoinPolicySummaryDto;
  supply: {
    totalIssuedSupply: string;
    remainingIssuableSupply: string;
    treasuryBalance: string;
    distributedToAdmins: string;
    distributedToPlayers: string;
    totalCirculatingBalance: string;
    dailyIssuedToday: string;
    dailyAllocatedToday: string;
  };
  latestReconciliation: CoinReconciliationRunDto | null;
  accountingAlerts: Array<{
    id: string;
    action: string;
    targetId: string | null;
    createdAt: string;
  }>;
}

export interface AdminCoinOverviewDto {
  policy: {
    coinDisplayName: string;
    coinSymbol: string;
    moduleEnabled: boolean;
    maintenanceMode: boolean;
    minAllocationAmount: string;
    maxAllocationAmount: string;
    dailyAdminAllocationLimit: string;
  };
  ownWallet: CoinWalletDto;
  dailyAllocatedToday: string;
  dailyRemainingAllocation: string;
  assignedPlayersTotalBalance: string;
}

export interface PlayerWalletOverviewDto {
  policy: {
    coinDisplayName: string;
    coinSymbol: string;
    nonMonetaryNotice: string;
  };
  wallet: CoinWalletDto;
}
