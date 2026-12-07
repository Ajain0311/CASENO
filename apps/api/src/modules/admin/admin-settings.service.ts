import { getSettingDefinition } from '@caseno/config';
import type { AdminEffectiveSettingsDto } from '@caseno/shared';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';

const ADMIN_VISIBLE_KEYS = [
  'account.max_players_per_admin',
  'account.creation_enabled',
  'account.min_username_length',
  'account.max_username_length',
  'account.default_player_status',
  'general.maintenance_mode',
  'virtual_coin.display_name',
  'virtual_coin.symbol',
  'virtual_coin.min_allocation_amount',
  'virtual_coin.max_allocation_amount',
  'virtual_coin.min_return_amount',
  'virtual_coin.max_return_amount',
  'virtual_coin.daily_admin_allocation_limit',
  'return_request.approval_required',
  'return_request.attachment_required',
  'return_request.remarks_required',
] as const;

export async function getAdminEffectiveSettings(): Promise<AdminEffectiveSettingsDto> {
  const prisma = requireDatabase();
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: [...ADMIN_VISIBLE_KEYS] } },
    select: { key: true, value: true },
  });

  const rowMap = new Map(rows.map((r) => [r.key, r.value]));

  const readBool = (key: string): boolean => {
    const val = rowMap.get(key);
    if (typeof val === 'boolean') return val;
    return Boolean(getSettingDefinition(key)?.defaultValue);
  };

  const readNumber = (key: string): number => {
    const val = rowMap.get(key);
    if (typeof val === 'number') return val;
    return Number(getSettingDefinition(key)?.defaultValue ?? 0);
  };

  const readString = (key: string): string => {
    const val = rowMap.get(key);
    if (typeof val === 'string') return val;
    return String(getSettingDefinition(key)?.defaultValue ?? '');
  };

  const rawDefaultStatus = readString('account.default_player_status');
  const defaultPlayerStatus: 'ACTIVE' | 'PENDING' =
    rawDefaultStatus === 'PENDING' ? 'PENDING' : 'ACTIVE';

  return {
    maxPlayersPerAdmin: readNumber('account.max_players_per_admin'),
    creationEnabled: readBool('account.creation_enabled'),
    minUsernameLength: readNumber('account.min_username_length'),
    maxUsernameLength: readNumber('account.max_username_length'),
    defaultPlayerStatus,
    maintenanceMode: readBool('general.maintenance_mode'),
    virtualCoinDisplayName: readString('virtual_coin.display_name'),
    virtualCoinSymbol: readString('virtual_coin.symbol'),
    minAllocationAmount: readNumber('virtual_coin.min_allocation_amount'),
    maxAllocationAmount: readNumber('virtual_coin.max_allocation_amount'),
    minReturnAmount: readNumber('virtual_coin.min_return_amount'),
    maxReturnAmount: readNumber('virtual_coin.max_return_amount'),
    dailyAdminAllocationLimit: readNumber('virtual_coin.daily_admin_allocation_limit'),
    returnApprovalRequired: readBool('return_request.approval_required'),
    returnAttachmentRequired: readBool('return_request.attachment_required'),
    returnRemarksRequired: readBool('return_request.remarks_required'),
    capacityRuleNote:
      'All assigned non-archived Players (including suspended Players) count toward the Admin Player capacity limit pending final BA confirmation.',
  };
}
