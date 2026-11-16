import { prisma } from '@/config/database';
import { AppError } from '@/utils/app-error';
import { SseManager } from '@/utils/sse-manager';
import { PaginationParams, buildPaginationMeta } from '@/utils/pagination';
import { NotificationMapper } from '@/mappers';
import { NotificationHelper } from '@/helpers/notification.helper';

export class NotificationService {
  static async getUnreadCount(userId: string): Promise<number> {
    await NotificationHelper.syncPendingApprovalNotifications(userId);
    return await prisma.notifications.count({
      where: { user_id: userId, is_read: false, deleted_at: null }
    });
  }

  static async listUserNotifications(
    userId: string,
    pagination: PaginationParams,
    options?: { unreadOnly?: boolean; type?: string }
  ) {
    await NotificationHelper.syncPendingApprovalNotifications(userId);
    const where: any = { user_id: userId, deleted_at: null };

    if (options?.unreadOnly) {
      where.is_read = false;
    }

    if (options?.type) {
      where.type = options.type;
    }

    const [rows, total, unreadCount] = await Promise.all([
      prisma.notifications.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { created_at: 'desc' },
        include: {
          actor: { select: { id: true, name: true, job_title: true } }
        }
      }),
      prisma.notifications.count({ where }),
      prisma.notifications.count({ where: { user_id: userId, is_read: false, deleted_at: null } })
    ]);

    return {
      unread_count: unreadCount,
      items: rows.map((row) => NotificationMapper.toNotificationDto(row)),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit)
    };
  }

  static async markAsRead(userId: string, notificationId: string) {
    const existing = await prisma.notifications.findFirst({
      where: { id: notificationId, user_id: userId, deleted_at: null }
    });

    if (!existing) {
      throw AppError.notFound('NOTIFICATION_NOT_FOUND', 'Notifikasi tidak ditemukan.');
    }

    const updated = await prisma.notifications.update({
      where: { id: notificationId },
      data: {
        is_read: true,
        read_at: existing.read_at ?? new Date()
      },
      include: {
        actor: { select: { id: true, name: true, job_title: true } }
      }
    });

    const unreadCount = await this.getUnreadCount(userId);
    SseManager.emitToUser(userId, 'unread_count_updated', {
      unread_count: unreadCount,
      read_notification_id: notificationId
    });

    return {
      unread_count: unreadCount,
      notification: NotificationMapper.toNotificationDto(updated)
    };
  }

  static async markAllAsRead(userId: string) {
    const now = new Date();
    const result = await prisma.notifications.updateMany({
      where: { user_id: userId, is_read: false, deleted_at: null },
      data: {
        is_read: true,
        read_at: now
      }
    });

    SseManager.emitToUser(userId, 'unread_count_updated', {
      unread_count: 0,
      marked_all_read: true
    });

    return {
      marked_count: result.count,
      unread_count: 0
    };
  }

  static async deleteNotification(userId: string, notificationId: string) {
    const existing = await prisma.notifications.findFirst({
      where: { id: notificationId, user_id: userId, deleted_at: null }
    });

    if (!existing) {
      throw AppError.notFound('NOTIFICATION_NOT_FOUND', 'Notifikasi tidak ditemukan.');
    }

    await prisma.notifications.update({
      where: { id: notificationId },
      data: { deleted_at: new Date() }
    });

    const unreadCount = await this.getUnreadCount(userId);
    SseManager.emitToUser(userId, 'unread_count_updated', {
      unread_count: unreadCount,
      deleted_notification_id: notificationId
    });

    return {
      deleted_id: notificationId,
      unread_count: unreadCount
    };
  }

  static async restoreNotification(userId: string, notificationId: string) {
    const existing = await prisma.notifications.findFirst({
      where: { id: notificationId, user_id: userId, deleted_at: { not: null } }
    });

    if (!existing) {
      throw AppError.notFound('NOTIFICATION_NOT_FOUND', 'Notifikasi yang terhapus tidak ditemukan.');
    }

    await prisma.notifications.update({
      where: { id: notificationId },
      data: { deleted_at: null }
    });

    const unreadCount = await this.getUnreadCount(userId);
    SseManager.emitToUser(userId, 'unread_count_updated', {
      unread_count: unreadCount,
      restored_notification_id: notificationId
    });

    return {
      restored_id: notificationId,
      unread_count: unreadCount
    };
  }
}

export default NotificationService;
