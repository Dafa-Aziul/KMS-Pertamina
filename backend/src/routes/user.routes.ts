import { Router } from 'express';
import { UserController } from '@/controllers/user.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

router.use(authGuard);

router.get(
  '/options',
  UserController.listOptions
);

router.get(
  '/',
  requirePermission(PERMISSIONS.USER_VIEW),
  UserController.list
);

router.get(
  '/:userId',
  requirePermission(PERMISSIONS.USER_VIEW),
  UserController.getById
);

router.post(
  '/',
  requirePermission(PERMISSIONS.USER_CREATE),
  UserController.create
);

router.put(
  '/:userId',
  requirePermission(PERMISSIONS.USER_UPDATE),
  UserController.update
);

router.post(
  '/:userId/projects',
  requirePermission(PERMISSIONS.USER_UPDATE),
  UserController.syncProjects
);

router.post(
  '/:userId/applications',
  requirePermission(PERMISSIONS.USER_UPDATE),
  UserController.syncApplications
);

router.delete(
  '/:userId',
  requirePermission(PERMISSIONS.USER_DELETE),
  UserController.delete
);

export default router;
