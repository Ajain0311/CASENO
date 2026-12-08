import type {
  NotificationCategory,
  NotificationEventType,
  Prisma,
} from '@prisma/client';
import type { NotificationDto, PaginationMeta } from '@caseno/shared';
import type { ListNotificationsQuery } from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import { ForbiddenAppError, NotFoundAppError } from '../../utils/errors.js';
import { getCoinReturnPolicySnapshot } from '../coins/coin-config.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';

type DbClient = Prisma.TransactionClient;

function toNotificationDto(row: {
  id: string;
  category: NotificationCategory;
  eventType: NotificationEventType;
  title: string;
  message: string;
  resourceType: string | null;
  resourceId: string | null;
  actionUrl: string | null;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}): NotificationDto {
  return {
    id: row.id,
    category: row.category,
    eventType: row.eventType,
    title: row.title,
    message: row.message,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    actionUrl: row.actionUrl,
    isRead: row.isRead,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Persists a lightweight in-app notification inside an existing database transaction.
 * Respects centralized `notification.in_app_enabled` and `notification.return_request_enabled`.
 */
export async function createReturnNotificationInTx(
  tx: DbClient,
  params: {
    recipientUserId: string;
    eventType: NotificationEventType;
    title: string;
    message: string;
    resourceId: string;
    actionUrl: string;
    notificationsEnabled?: boolean;
  },
): Promise<void> {
  if (params.notificationsEnabled === false) {
    return;
  }
  if (params.notificationsEnabled === undefined) {
    const policy = await getCoinReturnPolicySnapshot(tx);
    if (!policy.inAppNotificationsEnabled || !policy.returnNotificationsEnabled) {
      return;
    }
  }

  await tx.notification.create({
    data: {
      recipientUserId: params.recipientUserId,
      category: 'RETURN_REQUEST',
      eventType: params.eventType,
      title: params.title.slice(0, 160),
      message: params.message.slice(0, 500),
      resourceType: 'coin_return_request',
      resourceId: params.resourceId,
      actionUrl: params.actionUrl.slice(0, 255),
    },
  });
}

export async function listUserNotifications(
  actor: AuthContext,
  query: ListNotificationsQuery,
): Promise<{ items: NotificationDto[]; pagination: PaginationMeta; unreadCount: number }> {
  const prisma = requireDatabase();
  const where: Prisma.NotificationWhereInput = {
    recipientUserId: actor.userId,
    ...(query.unreadOnly ? { isRead: false } : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, unreadCount, rows] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({
      where: { recipientUserId: actor.userId, isRead: false },
    }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  return {
    items: rows.map(toNotificationDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
    unreadCount,
  };
}

export async function getUnreadNotificationCount(
  actor: AuthContext,
): Promise<{ unreadCount: number }> {
  const prisma = requireDatabase();
  const unreadCount = await prisma.notification.count({
    where: { recipientUserId: actor.userId, isRead: false },
  });
  return { unreadCount };
}

export async function markNotificationAsRead(
  actor: AuthContext,
  notificationId: string,
): Promise<NotificationDto> {
  const prisma = requireDatabase();
  const existing = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (!existing || existing.recipientUserId !== actor.userId) {
    throw new NotFoundAppError('Notification not found.');
  }

  if (existing.isRead) {
    return toNotificationDto(existing);
  }

  const updated = await prisma.notification.update({
    where: { id: existing.id },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return toNotificationDto(updated);
}

export async function markAllNotificationsAsRead(
  actor: AuthContext,
): Promise<{ updatedCount: number }> {
  const prisma = requireDatabase();
  if (!actor.userId) {
    throw new ForbiddenAppError('Authentication required.');
  }

  const res = await prisma.notification.updateMany({
    where: {
      recipientUserId: actor.userId,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return { updatedCount: res.count };
}
