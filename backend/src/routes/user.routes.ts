import { Router } from 'express';
import { UserController } from '@/controllers/user.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { standardReadLimiter, standardWriteLimiter } from '@/middlewares/rate-limit.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

router.use(authGuard);

router.get(
  '/options',
  standardReadLimiter,
  UserController.listOptions
);

router.get(
  '/',
  standardReadLimiter,
  requirePermission(PERMISSIONS.USER_VIEW),
  UserController.list
);

router.get(
  '/:userId',
  standardReadLimiter,
  requirePermission(PERMISSIONS.USER_VIEW),
  UserController.getById
);

router.post(
  '/',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.USER_CREATE),
  UserController.create
);

router.put(
  '/:userId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.USER_UPDATE),
  UserController.update
);

router.post(
  '/:userId/applications',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.USER_UPDATE),
  UserController.syncApplications
);

router.delete(
  '/:userId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.USER_DELETE),
  UserController.delete
);

export default router;
