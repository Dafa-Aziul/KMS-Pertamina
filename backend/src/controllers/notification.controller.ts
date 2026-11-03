import { Request, Response, NextFunction } from 'express';
import { NotificationService } from '@/services/notification.service';
import { SseManager } from '@/utils/sse-manager';
import { ApiResponse } from '@/utils/api-response';
import { parsePaginationParams } from '@/utils/pagination';

export class NotificationController {
  static async stream(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const unreadCount = await NotificationService.getUnreadCount(userId);

      SseManager.addClient(req, res, userId, {
        unread_count: unreadCount
      });
    } catch (error) {
      next(error);
    }
  }

  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = parsePaginationParams(req.query, 'created_at');
      const unreadOnly = req.query.unread_only === 'true' || req.query.unread_only === '1';
      const type = req.query.type as string | undefined;

      const result = await NotificationService.listUserNotifications(req.user!.userId, pagination, {
        unreadOnly,
        type
      });

      return ApiResponse.success(
        res,
        'Daftar notifikasi berhasil diambil.',
        {
          unread_count: result.unread_count,
          items: result.items
        },
        200,
        result.meta
      );
    } catch (error) {
      next(error);
    }
  }

  static async markAllAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await NotificationService.markAllAsRead(req.user!.userId);
      return ApiResponse.success(
        res,
        'Seluruh notifikasi berhasil ditandai sebagai telah dibaca.',
        result
      );
    } catch (error) {
      next(error);
    }
  }

  static async markAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const { notificationId } = req.params;
      const result = await NotificationService.markAsRead(req.user!.userId, notificationId);
      return ApiResponse.success(res, 'Notifikasi berhasil ditandai sebagai telah dibaca.', result);
    } catch (error) {
      next(error);
    }
  }

  static async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const { notificationId } = req.params;
      const result = await NotificationService.deleteNotification(req.user!.userId, notificationId);
      return ApiResponse.success(res, 'Notifikasi berhasil dihapus.', result);
    } catch (error) {
      next(error);
    }
  }

  static async restore(req: Request, res: Response, next: NextFunction) {
    try {
      const { notificationId } = req.params;
      const result = await NotificationService.restoreNotification(req.user!.userId, notificationId);
      return ApiResponse.success(res, 'Notifikasi berhasil dipulihkan.', result);
    } catch (error) {
      next(error);
    }
  }
}

export default NotificationController;
