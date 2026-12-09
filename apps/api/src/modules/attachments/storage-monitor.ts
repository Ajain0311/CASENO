import { requireDatabase } from '../hierarchy/hierarchy.service.js';

export const IMAGE_SIZE_TARGET_MIN_BYTES = 100 * 1024;
export const IMAGE_SIZE_TARGET_MAX_BYTES = 250 * 1024;
export const NEON_FREE_STORAGE_ALLOWANCE_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB
export const STORAGE_WARNING_THRESHOLDS = [70, 85, 95] as const;

export type StorageWarningLevel = 'none' | 'warning_70' | 'warning_85' | 'critical_95';

export interface StorageUsageSummary {
  usedBytes: number;
  allowanceBytes: number;
  usagePercent: number;
  warningLevel: StorageWarningLevel;
  objectCount: number;
  targetImageSizeRange: string;
}

export function evaluateStorageWarningLevel(usagePercent: number): StorageWarningLevel {
  if (usagePercent >= 95) return 'critical_95';
  if (usagePercent >= 85) return 'warning_85';
  if (usagePercent >= 70) return 'warning_70';
  return 'none';
}

export async function getStorageUsageSummary(): Promise<StorageUsageSummary> {
  const prisma = requireDatabase();
  const aggregate = await prisma.attachment.aggregate({
    _sum: { byteSize: true },
    _count: { id: true },
  });

  const usedBytes = Number(aggregate._sum.byteSize ?? 0);
  const usagePercent = Number(
    ((usedBytes / NEON_FREE_STORAGE_ALLOWANCE_BYTES) * 100).toFixed(2),
  );

  return {
    usedBytes,
    allowanceBytes: NEON_FREE_STORAGE_ALLOWANCE_BYTES,
    usagePercent,
    warningLevel: evaluateStorageWarningLevel(usagePercent),
    objectCount: aggregate._count.id,
    targetImageSizeRange: '100-250 KB',
  };
}
