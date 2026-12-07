import type { Prisma } from '@prisma/client';
import {
  BUSINESS_SETTINGS_DEFINITIONS,
  getSettingDefinition,
} from '@caseno/config';
import type {
  BusinessSettingItemDto,
  SettingHistoryItemDto,
} from '@caseno/shared';
import type { UpdateBusinessSettingInput } from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import {
  ConflictAppError,
  ForbiddenAppError,
  NotFoundAppError,
  ValidationAppError,
} from '../../utils/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import type { RequestActorMeta } from './super-admin.utils.js';

export async function listBusinessSettings(): Promise<BusinessSettingItemDto[]> {
  const prisma = requireDatabase();
  const dbRows = await prisma.systemSetting.findMany({
    select: {
      key: true,
      value: true,
      version: true,
      updatedAt: true,
    },
  });

  const rowByKey = new Map(dbRows.map((row) => [row.key, row]));

  return BUSINESS_SETTINGS_DEFINITIONS.map((def) => {
    const row = rowByKey.get(def.key);
    const effectiveValue = row ? row.value : def.defaultValue;

    return {
      key: def.key,
      label: def.label,
      category: def.category,
      valueType: def.valueType,
      value: effectiveValue,
      defaultValue: def.defaultValue,
      isDefault: !row,
      allowedValues: 'allowedValues' in def ? def.allowedValues : undefined,
      min: 'min' in def ? def.min : undefined,
      max: 'max' in def ? def.max : undefined,
      isPublic: def.isPublic,
      editable: def.editable,
      versioned: def.versioned,
      version: row ? row.version : 0,
      description: def.description,
      updatedAt: row ? row.updatedAt.toISOString() : null,
    };
  });
}

async function assertCrossFieldBounds(
  tx: Prisma.TransactionClient,
  key: string,
  newValue: unknown,
): Promise<void> {
  const readEffectiveNumber = async (targetKey: string, fallback: number): Promise<number> => {
    if (targetKey === key) return Number(newValue);
    const row = await tx.systemSetting.findUnique({
      where: { key: targetKey },
      select: { value: true },
    });
    if (row && typeof row.value === 'number') return row.value;
    const def = getSettingDefinition(targetKey);
    return typeof def?.defaultValue === 'number' ? def.defaultValue : fallback;
  };

  if (
    key === 'virtual_coin.min_allocation_amount' ||
    key === 'virtual_coin.max_allocation_amount'
  ) {
    const minVal = await readEffectiveNumber('virtual_coin.min_allocation_amount', 1);
    const maxVal = await readEffectiveNumber('virtual_coin.max_allocation_amount', 100_000);
    if (minVal > maxVal) {
      throw new ValidationAppError(
        'Minimum allocation amount cannot exceed maximum allocation amount.',
      );
    }
  }

  if (
    key === 'virtual_coin.min_return_amount' ||
    key === 'virtual_coin.max_return_amount'
  ) {
    const minVal = await readEffectiveNumber('virtual_coin.min_return_amount', 1);
    const maxVal = await readEffectiveNumber('virtual_coin.max_return_amount', 100_000);
    if (minVal > maxVal) {
      throw new ValidationAppError(
        'Minimum return amount cannot exceed maximum return amount.',
      );
    }
  }

  if (key === 'account.min_username_length' || key === 'account.max_username_length') {
    const minLen = await readEffectiveNumber('account.min_username_length', 3);
    const maxLen = await readEffectiveNumber('account.max_username_length', 32);
    if (minLen > maxLen) {
      throw new ValidationAppError(
        'Minimum username length cannot exceed maximum username length.',
      );
    }
  }

  if (
    key === 'virtual_coin.max_issuance_per_operation' ||
    key === 'virtual_coin.daily_super_admin_issuance_limit' ||
    key === 'virtual_coin.max_demonstration_supply'
  ) {
    const maxOp = await readEffectiveNumber(
      'virtual_coin.max_issuance_per_operation',
      10_000_000,
    );
    const dailyCap = await readEffectiveNumber(
      'virtual_coin.daily_super_admin_issuance_limit',
      100_000_000,
    );
    const maxSupply = await readEffectiveNumber(
      'virtual_coin.max_demonstration_supply',
      1_000_000_000,
    );
    if (maxOp > dailyCap) {
      throw new ValidationAppError(
        'Maximum issuance per operation cannot exceed daily Super Admin issuance limit.',
      );
    }
    if (dailyCap > maxSupply) {
      throw new ValidationAppError(
        'Daily Super Admin issuance limit cannot exceed maximum demonstration supply.',
      );
    }
  }

  if (
    key === 'virtual_coin.max_allocation_amount' ||
    key === 'virtual_coin.daily_admin_allocation_limit'
  ) {
    const maxAlloc = await readEffectiveNumber(
      'virtual_coin.max_allocation_amount',
      100_000,
    );
    const dailyAdmin = await readEffectiveNumber(
      'virtual_coin.daily_admin_allocation_limit',
      1_000_000,
    );
    if (maxAlloc > dailyAdmin) {
      throw new ValidationAppError(
        'Maximum allocation amount cannot exceed daily Admin allocation limit.',
      );
    }
  }

  if (
    key === 'virtual_coin.min_return_amount' ||
    key === 'virtual_coin.max_return_amount' ||
    key === 'return_request.daily_player_return_limit'
  ) {
    const minReturn = await readEffectiveNumber('virtual_coin.min_return_amount', 1);
    const maxReturn = await readEffectiveNumber('virtual_coin.max_return_amount', 100_000);
    const dailyReturn = await readEffectiveNumber(
      'return_request.daily_player_return_limit',
      200_000,
    );
    if (minReturn > maxReturn) {
      throw new ValidationAppError(
        'Minimum return amount cannot exceed maximum return amount.',
      );
    }
    if (maxReturn > dailyReturn) {
      throw new ValidationAppError(
        'Maximum return amount cannot exceed daily Player return limit.',
      );
    }
  }
}

export async function updateBusinessSetting(
  actor: AuthContext,
  key: string,
  input: UpdateBusinessSettingInput,
  meta: RequestActorMeta,
): Promise<BusinessSettingItemDto> {
  const def = getSettingDefinition(key);
  if (!def) {
    throw new NotFoundAppError('Configuration key is not registered.');
  }
  if (!def.editable) {
    throw new ForbiddenAppError('This configuration setting is read-only.');
  }

  const parsedValue = def.schema.safeParse(input.value);
  if (!parsedValue.success) {
    throw new ValidationAppError(
      parsedValue.error.issues.map((i) => i.message).join('; '),
    );
  }

  const prisma = requireDatabase();

  const updated = await prisma.$transaction(async (tx) => {
    await assertCrossFieldBounds(tx, key, parsedValue.data);

    const existing = await tx.systemSetting.findUnique({
      where: { key },
    });

    if (
      input.expectedVersion !== undefined &&
      ((existing ? existing.version : 0) !== input.expectedVersion)
    ) {
      throw new ConflictAppError(
        'Setting was modified concurrently. Refresh and retry.',
        'VERSION_CONFLICT',
      );
    }

    const previousValue = existing ? existing.value : def.defaultValue;
    const nextVersion = existing ? existing.version + 1 : 1;

    let saved;
    if (existing) {
      const updateResult = await tx.systemSetting.updateMany({
        where: { id: existing.id, version: existing.version },
        data: {
          value: parsedValue.data as Prisma.InputJsonValue,
          version: nextVersion,
          updatedByUserId: actor.userId,
          category: def.category,
          description: def.description,
          isPublic: def.isPublic,
        },
      });
      if (updateResult.count !== 1) {
        throw new ConflictAppError(
          'Setting was modified concurrently. Refresh and retry.',
          'VERSION_CONFLICT',
        );
      }
      saved = await tx.systemSetting.findUniqueOrThrow({ where: { id: existing.id } });
    } else {
      saved = await tx.systemSetting.create({
        data: {
          key,
          value: parsedValue.data as Prisma.InputJsonValue,
          category: def.category,
          description: def.description,
          isPublic: def.isPublic,
          version: 1,
          updatedByUserId: actor.userId,
        },
      });
    }

    await tx.systemSettingHistory.create({
      data: {
        settingId: saved.id,
        settingKey: key,
        previousValue: previousValue as Prisma.InputJsonValue,
        newValue: parsedValue.data as Prisma.InputJsonValue,
        version: saved.version,
        changedByUserId: actor.userId,
        changeReason: input.changeReason ?? null,
        requestId: meta.requestId,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'BUSINESS_SETTING_UPDATED',
      targetType: 'system_setting',
      targetId: key,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        category: def.category,
        previousValue,
        newValue: parsedValue.data,
        version: saved.version,
      },
    });

    return saved;
  });

  return {
    key: def.key,
    label: def.label,
    category: def.category,
    valueType: def.valueType,
    value: updated.value,
    defaultValue: def.defaultValue,
    isDefault: false,
    allowedValues: 'allowedValues' in def ? def.allowedValues : undefined,
    min: 'min' in def ? def.min : undefined,
    max: 'max' in def ? def.max : undefined,
    isPublic: def.isPublic,
    editable: def.editable,
    versioned: def.versioned,
    version: updated.version,
    description: def.description,
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function resetBusinessSetting(
  actor: AuthContext,
  key: string,
  meta: RequestActorMeta,
): Promise<BusinessSettingItemDto> {
  const def = getSettingDefinition(key);
  if (!def) {
    throw new NotFoundAppError('Configuration key is not registered.');
  }
  if (!def.editable) {
    throw new ForbiddenAppError('This configuration setting is read-only.');
  }

  const prisma = requireDatabase();

  const saved = await prisma.$transaction(async (tx) => {
    const existing = await tx.systemSetting.findUnique({ where: { key } });
    const previousValue = existing ? existing.value : def.defaultValue;

    const record = existing
      ? await tx.systemSetting.update({
          where: { id: existing.id },
          data: {
            value: def.defaultValue as Prisma.InputJsonValue,
            version: existing.version + 1,
            updatedByUserId: actor.userId,
          },
        })
      : await tx.systemSetting.create({
          data: {
            key,
            value: def.defaultValue as Prisma.InputJsonValue,
            category: def.category,
            description: def.description,
            isPublic: def.isPublic,
            version: 1,
            updatedByUserId: actor.userId,
          },
        });

    await tx.systemSettingHistory.create({
      data: {
        settingId: record.id,
        settingKey: key,
        previousValue: previousValue as Prisma.InputJsonValue,
        newValue: def.defaultValue as Prisma.InputJsonValue,
        version: record.version,
        changedByUserId: actor.userId,
        changeReason: 'Reset to documented default',
        requestId: meta.requestId,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'BUSINESS_SETTING_RESET',
      targetType: 'system_setting',
      targetId: key,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        previousValue,
        restoredDefault: def.defaultValue,
        version: record.version,
      },
    });

    return record;
  });

  return {
    key: def.key,
    label: def.label,
    category: def.category,
    valueType: def.valueType,
    value: saved.value,
    defaultValue: def.defaultValue,
    isDefault: true,
    allowedValues: 'allowedValues' in def ? def.allowedValues : undefined,
    min: 'min' in def ? def.min : undefined,
    max: 'max' in def ? def.max : undefined,
    isPublic: def.isPublic,
    editable: def.editable,
    versioned: def.versioned,
    version: saved.version,
    description: def.description,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

export async function getSettingHistory(key: string): Promise<SettingHistoryItemDto[]> {
  const def = getSettingDefinition(key);
  if (!def) {
    throw new NotFoundAppError('Configuration key is not registered.');
  }

  const prisma = requireDatabase();
  const rows = await prisma.systemSettingHistory.findMany({
    where: { settingKey: key },
    orderBy: { createdAt: 'desc' },
    take: 30,
    include: {
      changedByUser: { select: { username: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    settingKey: r.settingKey,
    previousValue: r.previousValue,
    newValue: r.newValue,
    version: r.version,
    changedByUsername: r.changedByUser?.username ?? null,
    changeReason: r.changeReason,
    requestId: r.requestId,
    createdAt: r.createdAt.toISOString(),
  }));
}
