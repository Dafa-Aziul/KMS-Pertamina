import { Router } from 'express';
import { NotificationController } from '@/controllers/notification.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { standardReadLimiter, standardWriteLimiter } from '@/middlewares/rate-limit.middleware';

const router = Router();

router.use(authGuard);

// SSE long-lived stream is intentionally exempt from rate limiting
router.get('/stream', NotificationController.stream);

router.get('/', standardReadLimiter, NotificationController.list);

router.patch('/read-all', standardWriteLimiter, NotificationController.markAllAsRead);

router.patch('/:notificationId/read', standardWriteLimiter, NotificationController.markAsRead);

router.patch('/:notificationId/restore', standardWriteLimiter, NotificationController.restore);

router.delete('/:notificationId', standardWriteLimiter, NotificationController.remove);

export default router;
