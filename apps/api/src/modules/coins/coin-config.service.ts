import type { Prisma, PrismaClient } from '@prisma/client';
import { getSettingDefinition, SECURITY_POLICY } from '@caseno/config';
import type {
  CoinPolicySummaryDto,
  CoinReturnPolicySummaryDto,
} from '@caseno/shared';
import { getServerEnv } from '../../config/index.js';

type DbClient = PrismaClient | Prisma.TransactionClient;

const COIN_SETTING_KEYS = [
  'general.maintenance_mode',
  'virtual_coin.display_name',
  'virtual_coin.symbol',
  'virtual_coin.module_enabled',
  'virtual_coin.min_allocation_amount',
  'virtual_coin.max_allocation_amount',
  'virtual_coin.daily_admin_allocation_limit',
  'virtual_coin.daily_super_admin_allocation_limit',
  'virtual_coin.max_demonstration_supply',
  'virtual_coin.max_issuance_per_operation',
  'virtual_coin.daily_super_admin_issuance_limit',
] as const;

const RETURN_SETTING_KEYS = [
  'general.maintenance_mode',
  'virtual_coin.display_name',
  'virtual_coin.symbol',
  'virtual_coin.module_enabled',
  'virtual_coin.min_return_amount',
  'virtual_coin.max_return_amount',
  'return_request.module_enabled',
  'return_request.approval_required',
  'return_request.daily_player_return_limit',
  'return_request.max_pending_per_player',
  'return_request.player_cancellation_enabled',
  'return_request.attachment_required',
  'return_request.remarks_required',
  'return_request.max_attachment_size_bytes',
  'return_request.allowed_image_formats',
  'return_request.expiration_hours',
  'return_request.attachment_retention_days',
  'notification.in_app_enabled',
  'notification.return_request_enabled',
] as const;

export interface CoinPolicySnapshot {
  coinDisplayName: string;
  coinSymbol: string;
  moduleEnabled: boolean;
  maintenanceMode: boolean;
  minAllocationAmount: bigint;
  maxAllocationAmount: bigint;
  dailyAdminAllocationLimit: bigint;
  dailySuperAdminAllocationLimit: bigint;
  maxDemonstrationSupply: bigint;
  maxIssuancePerOperation: bigint;
  dailySuperAdminIssuanceLimit: bigint;
  configVersion: number;
}

export interface CoinReturnPolicySnapshot {
  coinDisplayName: string;
  coinSymbol: string;
  coinModuleEnabled: boolean;
  returnModuleEnabled: boolean;
  maintenanceMode: boolean;
  approvalRequired: boolean;
  processingMode: 'MANUAL_APPROVAL' | 'AUTOMATIC';
  minReturnAmount: bigint;
  maxReturnAmount: bigint;
  dailyPlayerReturnLimit: bigint;
  maxPendingPerPlayer: number;
  playerCancellationEnabled: boolean;
  attachmentRequired: boolean;
  remarksRequired: boolean;
  maxAttachmentSizeBytes: number;
  allowedImageFormats: string[];
  expirationHours: number;
  attachmentRetentionDays: number;
  inAppNotificationsEnabled: boolean;
  returnNotificationsEnabled: boolean;
  configVersion: number;
}

export async function getCoinPolicySnapshot(
  db: DbClient,
): Promise<CoinPolicySnapshot> {
  const rows = await db.systemSetting.findMany({
    where: { key: { in: [...COIN_SETTING_KEYS] } },
    select: { key: true, value: true, version: true },
  });

  const map = new Map(rows.map((r) => [r.key, r.value]));
  const maxVersion = rows.reduce((acc, r) => Math.max(acc, r.version), 1);

  const readBool = (key: string): boolean => {
    const val = map.get(key);
    if (typeof val === 'boolean') return val;
    return Boolean(getSettingDefinition(key)?.defaultValue);
  };

  const readString = (key: string): string => {
    const val = map.get(key);
    if (typeof val === 'string') return val;
    return String(getSettingDefinition(key)?.defaultValue ?? '');
  };

  const readBigInt = (key: string): bigint => {
    const val = map.get(key);
    if (typeof val === 'number' && Number.isInteger(val) && val > 0) {
      return BigInt(val);
    }
    if (typeof val === 'string' && /^[1-9][0-9]*$/.test(val)) {
      return BigInt(val);
    }
    const def = getSettingDefinition(key)?.defaultValue;
    return typeof def === 'number' ? BigInt(Math.trunc(def)) : 1n;
  };

  return {
    coinDisplayName: readString('virtual_coin.display_name'),
    coinSymbol: readString('virtual_coin.symbol'),
    moduleEnabled: readBool('virtual_coin.module_enabled'),
    maintenanceMode: readBool('general.maintenance_mode'),
    minAllocationAmount: readBigInt('virtual_coin.min_allocation_amount'),
    maxAllocationAmount: readBigInt('virtual_coin.max_allocation_amount'),
    dailyAdminAllocationLimit: readBigInt('virtual_coin.daily_admin_allocation_limit'),
    dailySuperAdminAllocationLimit: readBigInt(
      'virtual_coin.daily_super_admin_allocation_limit',
    ),
    maxDemonstrationSupply: readBigInt('virtual_coin.max_demonstration_supply'),
    maxIssuancePerOperation: readBigInt('virtual_coin.max_issuance_per_operation'),
    dailySuperAdminIssuanceLimit: readBigInt('virtual_coin.daily_super_admin_issuance_limit'),
    configVersion: maxVersion,
  };
}

export function toCoinPolicySummaryDto(
  snapshot: CoinPolicySnapshot,
): CoinPolicySummaryDto {
  return {
    coinDisplayName: snapshot.coinDisplayName,
    coinSymbol: snapshot.coinSymbol,
    moduleEnabled: snapshot.moduleEnabled,
    maintenanceMode: snapshot.maintenanceMode,
    minAllocationAmount: snapshot.minAllocationAmount.toString(10),
    maxAllocationAmount: snapshot.maxAllocationAmount.toString(10),
    dailyAdminAllocationLimit: snapshot.dailyAdminAllocationLimit.toString(10),
    dailySuperAdminAllocationLimit: snapshot.dailySuperAdminAllocationLimit.toString(10),
    maxDemonstrationSupply: snapshot.maxDemonstrationSupply.toString(10),
    maxIssuancePerOperation: snapshot.maxIssuancePerOperation.toString(10),
    dailySuperAdminIssuanceLimit: snapshot.dailySuperAdminIssuanceLimit.toString(10),
    configVersion: snapshot.configVersion,
  };
}

export async function getCoinReturnPolicySnapshot(
  db: DbClient,
): Promise<CoinReturnPolicySnapshot> {
  const rows = await db.systemSetting.findMany({
    where: { key: { in: [...RETURN_SETTING_KEYS] } },
    select: { key: true, value: true, version: true },
  });

  const map = new Map(rows.map((r) => [r.key, r.value]));
  const maxVersion = rows.reduce((acc, r) => Math.max(acc, r.version), 1);

  const readBool = (key: string): boolean => {
    const val = map.get(key);
    if (typeof val === 'boolean') return val;
    return Boolean(getSettingDefinition(key)?.defaultValue);
  };

  const readString = (key: string): string => {
    const val = map.get(key);
    if (typeof val === 'string') return val;
    return String(getSettingDefinition(key)?.defaultValue ?? '');
  };

  const readInt = (key: string): number => {
    const val = map.get(key);
    if (typeof val === 'number' && Number.isInteger(val)) return val;
    const def = getSettingDefinition(key)?.defaultValue;
    return typeof def === 'number' ? Math.trunc(def) : 1;
  };

  const readBigInt = (key: string): bigint => {
    const val = map.get(key);
    if (typeof val === 'number' && Number.isInteger(val) && val > 0) {
      return BigInt(val);
    }
    if (typeof val === 'string' && /^[1-9][0-9]*$/.test(val)) {
      return BigInt(val);
    }
    const def = getSettingDefinition(key)?.defaultValue;
    return typeof def === 'number' ? BigInt(Math.trunc(def)) : 1n;
  };

  const readStringArray = (key: string): string[] => {
    const val = map.get(key);
    if (Array.isArray(val) && val.every((v) => typeof v === 'string')) {
      return val;
    }
    const def = getSettingDefinition(key)?.defaultValue;
    return Array.isArray(def) ? def.map(String) : ['image/jpeg', 'image/png', 'image/webp'];
  };

  const approvalRequired = readBool('return_request.approval_required');
  const rawMaxBytes = readInt('return_request.max_attachment_size_bytes');
  const clampedMaxBytes = Math.min(
    SECURITY_POLICY.attachments.maxHardByteSize,
    Math.max(SECURITY_POLICY.attachments.minConfigurableByteSize, rawMaxBytes),
  );
  const allowedFormats = readStringArray('return_request.allowed_image_formats').filter((f) =>
    (SECURITY_POLICY.attachments.allowedMimeTypes as readonly string[]).includes(f),
  );

  return {
    coinDisplayName: readString('virtual_coin.display_name'),
    coinSymbol: readString('virtual_coin.symbol'),
    coinModuleEnabled: readBool('virtual_coin.module_enabled'),
    returnModuleEnabled: readBool('return_request.module_enabled'),
    maintenanceMode: readBool('general.maintenance_mode'),
    approvalRequired,
    processingMode: approvalRequired ? 'MANUAL_APPROVAL' : 'AUTOMATIC',
    minReturnAmount: readBigInt('virtual_coin.min_return_amount'),
    maxReturnAmount: readBigInt('virtual_coin.max_return_amount'),
    dailyPlayerReturnLimit: readBigInt('return_request.daily_player_return_limit'),
    maxPendingPerPlayer: Math.max(1, Math.min(20, readInt('return_request.max_pending_per_player'))),
    playerCancellationEnabled: readBool('return_request.player_cancellation_enabled'),
    attachmentRequired: readBool('return_request.attachment_required'),
    remarksRequired: readBool('return_request.remarks_required'),
    maxAttachmentSizeBytes: clampedMaxBytes,
    allowedImageFormats:
      allowedFormats.length > 0
        ? allowedFormats
        : [...SECURITY_POLICY.attachments.allowedMimeTypes],
    expirationHours: Math.max(1, Math.min(720, readInt('return_request.expiration_hours'))),
    attachmentRetentionDays: Math.max(
      7,
      Math.min(3650, readInt('return_request.attachment_retention_days')),
    ),
    inAppNotificationsEnabled: readBool('notification.in_app_enabled'),
    returnNotificationsEnabled: readBool('notification.return_request_enabled'),
    configVersion: maxVersion,
  };
}

export function isAttachmentStorageConfigured(): {
  configured: boolean;
  provider: string;
} {
  const env = getServerEnv();
  if (env.STORAGE_PROVIDER === 'none') {
    return { configured: false, provider: 'none' };
  }
  if (env.STORAGE_PROVIDER === 'supabase') {
    return {
      configured: Boolean(
        env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY && env.STORAGE_BUCKET,
      ),
      provider: 'supabase',
    };
  }
  if (env.STORAGE_PROVIDER === 'vercel_blob') {
    return {
      configured: Boolean(env.BLOB_READ_WRITE_TOKEN),
      provider: 'vercel_blob',
    };
  }
  return {
    configured: Boolean(env.STORAGE_BUCKET),
    provider: env.STORAGE_PROVIDER,
  };
}

export function toCoinReturnPolicySummaryDto(
  snapshot: CoinReturnPolicySnapshot,
): CoinReturnPolicySummaryDto {
  const storage = isAttachmentStorageConfigured();
  return {
    coinDisplayName: snapshot.coinDisplayName,
    coinSymbol: snapshot.coinSymbol,
    moduleEnabled: snapshot.coinModuleEnabled && snapshot.returnModuleEnabled,
    maintenanceMode: snapshot.maintenanceMode,
    approvalRequired: snapshot.approvalRequired,
    processingMode: snapshot.processingMode,
    minReturnAmount: snapshot.minReturnAmount.toString(10),
    maxReturnAmount: snapshot.maxReturnAmount.toString(10),
    dailyPlayerReturnLimit: snapshot.dailyPlayerReturnLimit.toString(10),
    maxPendingPerPlayer: snapshot.maxPendingPerPlayer,
    attachmentRequired: snapshot.attachmentRequired,
    remarksRequired: snapshot.remarksRequired,
    playerCancellationEnabled: snapshot.playerCancellationEnabled,
    expirationHours: snapshot.expirationHours,
    maxAttachmentSizeBytes: snapshot.maxAttachmentSizeBytes,
    allowedImageFormats: snapshot.allowedImageFormats,
    attachmentRetentionDays: snapshot.attachmentRetentionDays,
    storageConfigured: storage.configured,
    storageProvider: storage.provider,
    notificationsEnabled:
      snapshot.inAppNotificationsEnabled && snapshot.returnNotificationsEnabled,
    configVersion: snapshot.configVersion,
  };
}
