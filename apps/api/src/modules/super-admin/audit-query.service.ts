import type { Prisma } from '@prisma/client';
import type {
  AuditLogDetailDto,
  AuditLogItemDto,
  PaginationMeta,
} from '@caseno/shared';
import type { ListAuditLogsQuery } from '@caseno/validation';
import { NotFoundAppError } from '../../utils/errors.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import { toAuditLogItemDto } from './super-admin.utils.js';

export async function listAuditLogs(
  query: ListAuditLogsQuery,
): Promise<{ items: AuditLogItemDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();

  const where: Prisma.AuditLogWhereInput = {};
  if (query.actorUserId) where.actorUserId = query.actorUserId;
  if (query.action) {
    where.action = { contains: query.action, mode: 'insensitive' };
  }
  if (query.targetType) {
    where.targetType = { contains: query.targetType, mode: 'insensitive' };
  }
  if (query.targetId) {
    where.targetId = { contains: query.targetId, mode: 'insensitive' };
  }
  if (query.requestId) {
    where.requestId = { contains: query.requestId, mode: 'insensitive' };
  }
  if (query.dateFrom || query.dateTo) {
    where.createdAt = {
      ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
      ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
    };
  }

  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
      select: {
        id: true,
        actorUserId: true,
        action: true,
        targetType: true,
        targetId: true,
        requestId: true,
        ipAddress: true,
        createdAt: true,
        actorUser: { select: { username: true } },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));

  return {
    items: rows.map(toAuditLogItemDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function getAuditLogDetail(auditId: string): Promise<AuditLogDetailDto> {
  const prisma = requireDatabase();
  const row = await prisma.auditLog.findUnique({
    where: { id: auditId },
    include: {
      actorUser: { select: { username: true } },
    },
  });

  if (!row) {
    throw new NotFoundAppError('Audit log entry not found.');
  }

  const metadata =
    row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : null;

  return {
    ...toAuditLogItemDto(row),
    userAgent: row.userAgent,
    metadata,
  };
}
