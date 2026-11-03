import { Router } from 'express';
import { NotificationController } from '@/controllers/notification.controller';
import { authGuard } from '@/middlewares/auth.middleware';

const router = Router();

router.use(authGuard);

router.get('/stream', NotificationController.stream);

router.get('/', NotificationController.list);

router.patch('/read-all', NotificationController.markAllAsRead);

router.patch('/:notificationId/read', NotificationController.markAsRead);

router.patch('/:notificationId/restore', NotificationController.restore);

router.delete('/:notificationId', NotificationController.remove);

export default router;
