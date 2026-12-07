import type { Prisma, PrismaClient } from '@prisma/client';
import { getSettingDefinition } from '@caseno/config';
import type { CoinPolicySummaryDto } from '@caseno/shared';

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
