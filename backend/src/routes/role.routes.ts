import { Router } from 'express';
import { RoleController } from '@/controllers/role.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { standardReadLimiter, standardWriteLimiter } from '@/middlewares/rate-limit.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

router.use(authGuard);

router.get(
  '/permissions',
  standardReadLimiter,
  requirePermission(PERMISSIONS.ROLE_VIEW),
  RoleController.getPermissionsCatalog
);

router.get(
  '/',
  standardReadLimiter,
  requirePermission(PERMISSIONS.ROLE_VIEW),
  RoleController.list
);

router.get(
  '/:roleId',
  standardReadLimiter,
  requirePermission(PERMISSIONS.ROLE_VIEW),
  RoleController.getById
);

router.post(
  '/',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.ROLE_CREATE),
  RoleController.create
);

router.put(
  '/:roleId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.ROLE_UPDATE),
  RoleController.update
);

router.put(
  '/:roleId/permissions',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.ROLE_UPDATE_PERMISSIONS),
  RoleController.updatePermissions
);

router.delete(
  '/:roleId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.ROLE_DELETE),
  RoleController.delete
);

export default router;
