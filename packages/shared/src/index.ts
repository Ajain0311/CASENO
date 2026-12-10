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

export type FreePlayDifficulty =
  | 'casual'
  | 'standard'
  | 'challenge'
  | 'easy'
  | 'medium'
  | 'hard'
  | 'expert';

export interface GameCatalogItemDto {
  id: string;
  name: string;
  slug: string;
  engineKey: string | null;
  engineVersion: string | null;
  engineRegistered: boolean;
  category: string;
  description: string | null;
  instructions: string | null;
  accessibilityInfo: string | null;
  thumbnailRef: string | null;
  displayOrder: number;
  isEnabled: boolean;
  isFeatured: boolean;
  isPlayable: boolean;
  achievementsEnabled: boolean;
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
  | 'PLAYER'
  | 'GAME_POOL';

export type CoinTransactionType =
  | 'TREASURY_ISSUANCE'
  | 'SUPER_ADMIN_ALLOCATION'
  | 'ADMIN_ALLOCATION'
  | 'COIN_RETURN'
  | 'COMPENSATING_ADJUSTMENT'
  | 'GAME_ENTRY'
  | 'GAME_PAYOUT'
  | 'GAME_REFUND';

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
  reservedBalance: string;
  availableBalance: string;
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
    showReservedBreakdown: boolean;
    showDailyReturnQuota: boolean;
    showReceivedAndReturnedTotals: boolean;
  };
  wallet: CoinWalletDto;
  summary: {
    totalReceived: string;
    totalReturned: string;
  };
  recentTransactions: CoinTransactionDto[];
  parentAdmin: {
    id: string;
    username: string;
    displayName: string;
  } | null;
}

/**
 * Phase 6 — Secure Virtual Coin Return Requests, Private Attachments & Notifications
 */
export type CoinReturnRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED';

export type CoinReturnProcessingMode = 'MANUAL_APPROVAL' | 'AUTOMATIC';

export type CoinReservationStatus = 'ACTIVE' | 'CONSUMED' | 'RELEASED';

export type AttachmentStatus = 'STAGED' | 'ATTACHED' | 'EXPIRED' | 'DELETED';

export type NotificationCategory = 'RETURN_REQUEST' | 'ACCOUNT_ACTIVITY' | 'SYSTEM';

export type NotificationEventType =
  | 'RETURN_REQUEST_SUBMITTED'
  | 'RETURN_REQUEST_COMPLETED'
  | 'RETURN_REQUEST_REJECTED'
  | 'RETURN_REQUEST_CANCELLED'
  | 'RETURN_REQUEST_EXPIRED';

export interface CoinReturnPolicySummaryDto {
  coinDisplayName: string;
  coinSymbol: string;
  moduleEnabled: boolean;
  maintenanceMode: boolean;
  approvalRequired: boolean;
  processingMode: CoinReturnProcessingMode;
  minReturnAmount: string;
  maxReturnAmount: string;
  dailyPlayerReturnLimit: string;
  maxPendingPerPlayer: number;
  attachmentRequired: boolean;
  remarksRequired: boolean;
  playerCancellationEnabled: boolean;
  expirationHours: number;
  maxAttachmentSizeBytes: number;
  allowedImageFormats: string[];
  attachmentRetentionDays: number;
  storageConfigured: boolean;
  storageProvider: string;
  notificationsEnabled: boolean;
  configVersion: number;
}

export interface CoinReservationDto {
  id: string;
  walletId: string;
  amount: string;
  status: CoinReservationStatus;
  releaseReason: string | null;
  createdAt: string;
  consumedAt: string | null;
  releasedAt: string | null;
}

export interface CoinReturnStatusHistoryDto {
  id: string;
  fromStatus: CoinReturnRequestStatus | null;
  toStatus: CoinReturnRequestStatus;
  actorUserId: string | null;
  actorUsername: string | null;
  reason: string | null;
  transactionId: string | null;
  createdAt: string;
}

export interface AttachmentDto {
  id: string;
  status: AttachmentStatus;
  mimeType: string;
  byteSize: number;
  width: number | null;
  height: number | null;
  originalFilename: string;
  exifStripped: boolean;
  sha256Checksum: string;
  createdAt: string;
  attachedAt: string | null;
}

export interface CoinReturnRequestDto {
  id: string;
  referenceCode: string;
  status: CoinReturnRequestStatus;
  processingMode: CoinReturnProcessingMode;
  amount: string;
  remarks: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  configVersion: number;
  playerUserId: string;
  playerUsername: string;
  playerDisplayName: string;
  parentAdminUserId: string;
  parentAdminUsername: string;
  parentAdminDisplayName: string;
  settlementTransactionId: string | null;
  settlementTransactionRef: string | null;
  hasAttachment: boolean;
  attachment: AttachmentDto | null;
  reservation: CoinReservationDto | null;
  submittedAt: string;
  expiresAt: string;
  approvedAt: string | null;
  completedAt: string | null;
  rejectedAt: string | null;
  cancelledAt: string | null;
  expiredAt: string | null;
}

export interface CoinReturnPolicySnapshotDto {
  approvalRequired: boolean;
  attachmentRequired: boolean;
  remarksRequired: boolean;
  playerCancellationEnabled: boolean;
  minReturnAmount: string;
  maxReturnAmount: string;
  dailyPlayerReturnLimit: string;
  expirationHours: number;
  configVersion: number;
}

export interface CoinReturnRequestDetailDto extends CoinReturnRequestDto {
  policySnapshot: CoinReturnPolicySnapshotDto;
  reviewedByUsername: string | null;
  cancelledByUsername: string | null;
  statusHistory: CoinReturnStatusHistoryDto[];
}

export interface UploadIntentResponseDto {
  uploadSessionId: string;
  uploadUrl: string;
  method: 'PUT' | 'POST';
  requiredHeaders: Record<string, string>;
  expiresAt: string;
  maxByteSize: number;
}

export interface SignedAttachmentAccessDto {
  attachmentId: string;
  url: string;
  expiresAt: string;
  mimeType: string;
  originalFilename: string;
  byteSize: number;
  width: number | null;
  height: number | null;
}

export interface NotificationDto {
  id: string;
  category: NotificationCategory;
  eventType: NotificationEventType;
  title: string;
  message: string;
  resourceType: string | null;
  resourceId: string | null;
  actionUrl: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface PlayerCoinReturnOverviewDto {
  policy: CoinReturnPolicySummaryDto;
  wallet: CoinWalletDto;
  parentAdmin: {
    id: string;
    username: string;
    displayName: string;
  };
  dailyReturnedToday: string;
  dailyRemainingReturn: string;
  activePendingCount: number;
}

export interface AdminCoinReturnOverviewDto {
  policy: CoinReturnPolicySummaryDto;
  ownWallet: CoinWalletDto;
  counts: {
    pending: number;
    completed: number;
    rejected: number;
    cancelled: number;
    expired: number;
  };
}

export interface SuperAdminCoinReturnOverviewDto {
  policy: CoinReturnPolicySummaryDto;
  counts: {
    total: number;
    pending: number;
    completed: number;
    rejected: number;
    cancelled: number;
    expired: number;
  };
}

/**
 * Phase 7 — Player Website, Game Lobby Categories, Favorites, Announcements & Preferences
 */
export interface GameCategoryDto {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  iconKey: string | null;
  displayOrder: number;
  isEnabled: boolean;
  gameCount?: number;
  createdAt: string;
  updatedAt: string;
}

export type AnnouncementSeverity = 'INFO' | 'NOTICE' | 'MAINTENANCE';

export interface PlatformAnnouncementDto {
  id: string;
  title: string;
  body: string;
  severity: AnnouncementSeverity;
  isActive: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PlayerGameAvailabilityState =
  | 'PLAYABLE'
  | 'COMING_SOON'
  | 'MAINTENANCE'
  | 'DISABLED';

export interface PlayerGameCardDto extends GameCatalogItemDto {
  categoryName: string | null;
  isFavorite: boolean;
  availabilityState: PlayerGameAvailabilityState;
}

export interface PlayerGameDetailDto extends PlayerGameCardDto {
  categoryDetails: GameCategoryDto | null;
  instructionsNotice: string;
  transparentMechanicsNotice: string;
  maxSessionDurationMinutes: number;
}

export interface PlayerPreferenceDto {
  themePreference: 'light' | 'dark' | 'system';
  language: 'en';
  reducedMotion: boolean;
}

export interface PlayerProfileDto {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  mobileNumber: string | null;
  status: AccountStatus;
  effectiveStatus: EffectiveAccountStatus;
  lastLoginAt: string | null;
  createdAt: string;
  parentAdmin: {
    id: string;
    username: string;
    displayName: string;
  } | null;
  preferences: PlayerPreferenceDto;
}

export type PlayerActivityKind =
  | 'SECURITY'
  | 'WALLET_TRANSACTION'
  | 'COIN_RETURN'
  | 'NOTIFICATION';

export interface PlayerActivityItemDto {
  id: string;
  kind: PlayerActivityKind;
  title: string;
  description: string;
  referenceCode: string | null;
  amount: string | null;
  statusLabel: string | null;
  actionUrl: string | null;
  createdAt: string;
}

export interface PlayerHomeDto {
  branding: {
    platformName: string;
    platformTagline: string;
    logoRef: string | null;
    nonMonetaryNotice: string;
    defaultTheme: 'light' | 'dark' | 'system';
  };
  player: {
    id: string;
    username: string;
    displayName: string;
    preferences: PlayerPreferenceDto;
  };
  wallet: CoinWalletDto;
  coinSymbol: string;
  coinDisplayName: string;
  unreadNotificationCount: number;
  lobbyEnabled: boolean;
  maintenanceMode: boolean;
  homeSections: {
    showFeatured: boolean;
    showCategories: boolean;
    showNewGames: boolean;
    showFavorites: boolean;
    showRecentlyPlayed: boolean;
    showAnnouncements: boolean;
  };
  announcements: PlatformAnnouncementDto[];
  bannerAnnouncement: string | null;
  categories: GameCategoryDto[];
  featuredGames: PlayerGameCardDto[];
  newGames: PlayerGameCardDto[];
  favoriteGames: PlayerGameCardDto[];
  allGamesCount: number;
}

export interface PlayerSupportDto {
  isConfigured: boolean;
  supportContact: string | null;
  platformName: string;
  nonMonetaryNotice: string;
  instructionsNotice: string;
  transparentMechanicsNotice: string;
  faqs: Array<{
    question: string;
    answer: string;
  }>;
  coinReturnGuide: string[];
  securityGuidance: string[];
}

export interface PublicPlatformOverviewDto {
  platformName: string;
  platformDescription: string;
  brandingNotice: string;
  platformLogoRef: string | null;
  defaultTheme: 'light' | 'dark' | 'system';
  playerDefaultTheme: 'light' | 'dark' | 'system';
  maintenanceMode: boolean;
  categories: Array<{
    slug: string;
    name: string;
    description: string | null;
  }>;
}

/**
 * Phase 8 — Reusable Free-Play Gaming Engine, Sessions, Results, History & Achievements
 * Note: Strictly non-monetary; zero coupling to transferable wallet balances.
 */
export type GameSessionLifecycleStatus =
  | 'CREATED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'ABANDONED'
  | 'EXPIRED'
  | 'INVALIDATED';

export type GameResultValidationStatus =
  | 'PENDING'
  | 'VERIFIED'
  | 'CLIENT_REPORTED'
  | 'FLAGGED'
  | 'REJECTED';

export interface GameSessionDto {
  id: string;
  referenceCode: string;
  playerUserId: string;
  gameId: string;
  gameName: string;
  gameSlug: string;
  engineKey: string;
  engineVersion: string;
  configVersion: number;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  gameMode?: 'FREE_PRACTICE' | 'COMPETITIVE';
  entryFee?: number;
  targetScore?: number;
  payoutAmount?: number;
  settlementStatus?: string;
  status: GameSessionLifecycleStatus;
  configSnapshot: Record<string, unknown>;
  initSeed: string;
  initPayload: Record<string, unknown>;
  maxDurationMinutes: number;
  startedAt: string;
  pausedAt: string | null;
  expiresAt: string;
  completedAt: string | null;
  completionReason: string | null;
  durationSeconds: number | null;
  validatedScore: number | null;
  validationStatus: GameResultValidationStatus;
  createdAt: string;
}

export interface GameResultDto {
  id: string;
  sessionId: string;
  gameId: string;
  gameName: string;
  gameSlug: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  engineVersion: string;
  configVersion: number;
  outcome: 'WIN' | 'LOSS' | 'DRAW' | 'COMPLETED';
  reportedScore: number;
  validatedScore: number;
  validationStatus: GameResultValidationStatus;
  settlementStatus?: string;
  validationNotes: string | null;
  isPersonalBest: boolean;
  durationSeconds: number;
  movesCount: number | null;
  payloadSummary: Record<string, unknown>;
  completedAt: string;
}

export interface PlayerAchievementUnlockSummaryDto {
  achievementId: string;
  code: string;
  title: string;
  description: string;
  points: number;
  unlockedAt: string;
}

export interface SuperAdminFlaggedGameSessionDto {
  sessionId: string;
  referenceCode: string;
  playerUserId: string;
  playerUsername: string;
  gameId: string;
  gameName: string;
  outcome: string;
  reportedScore: number;
  validatedScore: number;
  validationStatus: GameResultValidationStatus;
  settlementStatus?: string;
  validationNotes: string | null;
  accuracyPct: number | null;
  shotsPerMinute: number | null;
  playerWinRatePct: number | null;
  completedAt: string;
}

export interface GameSessionCompletionResponseDto {
  session: GameSessionDto;
  result: GameResultDto;
  newlyUnlockedAchievements: PlayerAchievementUnlockSummaryDto[];
  personalBestScore: number;
  isNewPersonalBest: boolean;
}

export interface PlayerGameHistoryItemDto {
  sessionId: string;
  referenceCode: string;
  gameId: string;
  gameName: string;
  gameSlug: string;
  engineKey: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  gameMode?: 'FREE_PRACTICE' | 'COMPETITIVE';
  entryFee?: number;
  targetScore?: number;
  payoutAmount?: number;
  settlementStatus?: string;
  status: GameSessionLifecycleStatus;
  score: number | null;
  reportedScore: number | null;
  outcome: 'WIN' | 'LOSS' | 'DRAW' | 'COMPLETED' | null;
  validationStatus: GameResultValidationStatus;
  validationNotes: string | null;
  isPersonalBest: boolean;
  durationSeconds: number | null;
  movesCount: number | null;
  startedAt: string;
  completedAt: string | null;
  configVersion: number;
  engineVersion: string;
}

export interface PlayerGameStatsDto {
  gameId: string;
  gameName: string;
  gameSlug: string;
  sessionsStarted: number;
  sessionsCompleted: number;
  sessionsAbandoned: number;
  bestVerifiedScore: number;
  bestReportedScore: number;
  lastScore: number;
  totalDurationSeconds: number;
  lastPlayedAt: string | null;
}

export interface PlayerAchievementItemDto {
  id: string;
  code: string;
  gameId: string | null;
  gameName: string | null;
  title: string;
  description: string;
  points: number;
  requiresVerifiedScore: boolean;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface PlayerAchievementsOverviewDto {
  achievementsEnabled: boolean;
  totalNonMonetaryPoints: number;
  unlockedCount: number;
  totalCount: number;
  items: PlayerAchievementItemDto[];
}

export interface SuperAdminGameConfigurationVersionDto {
  id: string;
  version: number;
  engineKey: string;
  engineVersion: string;
  supportedDifficulties: FreePlayDifficulty[];
  gameConfig: Record<string, unknown>;
  maxSessionDurationMinutes: number;
  achievementsEnabled: boolean;
  changedByUsername: string | null;
  changeReason: string | null;
  createdAt: string;
}

export interface SuperAdminGameConfigurationDto {
  game: GameCatalogItemDto;
  engineSpec: {
    registered: boolean;
    engineKey: string | null;
    engineVersion: string | null;
    validationMode: 'DETERMINISTIC_REPLAY' | 'BOUNDED_ARCADE' | null;
    supportedDifficulties: Array<'easy' | 'medium' | 'hard' | 'expert'>;
    presets: Record<string, Record<string, unknown>>;
  };
  history: SuperAdminGameConfigurationVersionDto[];
}

export interface SuperAdminGameStatisticsDto {
  game: GameCatalogItemDto;
  counts: {
    totalSessions: number;
    activeOrPausedSessions: number;
    completedSessions: number;
    abandonedSessions: number;
    expiredSessions: number;
    invalidatedSessions: number;
    verifiedResults: number;
    clientReportedResults: number;
    validationFailures: number;
  };
  recentSessions: Array<{
    sessionId: string;
    referenceCode: string;
    playerUsername: string;
    difficulty: string;
    status: GameSessionLifecycleStatus;
    validationStatus: GameResultValidationStatus;
    validatedScore: number | null;
    durationSeconds: number | null;
    startedAt: string;
    completedAt: string | null;
  }>;
}

export interface AdminPlayerGameHistoryItemDto extends PlayerGameHistoryItemDto {
  playerUserId: string;
  playerUsername: string;
  playerDisplayName: string;
}

export interface AdminGameActivityOverviewDto {
  counts: {
    totalSessions: number;
    completedSessions: number;
    activeOrPausedSessions: number;
    validationFailures: number;
  };
  recentlyPlayedGames: Array<{
    gameId: string;
    gameName: string;
    gameSlug: string;
    sessionCount: number;
    lastPlayedAt: string;
  }>;
  recentSessions: AdminPlayerGameHistoryItemDto[];
}
