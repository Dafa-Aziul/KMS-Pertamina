import { Router } from 'express';
import { RoleController } from '@/controllers/role.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

router.use(authGuard);

router.get(
  '/permissions',
  requirePermission(PERMISSIONS.ROLE_VIEW),
  RoleController.getPermissionsCatalog
);

router.get(
  '/',
  requirePermission(PERMISSIONS.ROLE_VIEW),
  RoleController.list
);

router.get(
  '/:roleId',
  requirePermission(PERMISSIONS.ROLE_VIEW),
  RoleController.getById
);

router.post(
  '/',
  requirePermission(PERMISSIONS.ROLE_CREATE),
  RoleController.create
);

router.put(
  '/:roleId',
  requirePermission(PERMISSIONS.ROLE_UPDATE),
  RoleController.update
);

router.put(
  '/:roleId/permissions',
  requirePermission(PERMISSIONS.ROLE_UPDATE_PERMISSIONS),
  RoleController.updatePermissions
);

router.delete(
  '/:roleId',
  requirePermission(PERMISSIONS.ROLE_DELETE),
  RoleController.delete
);

export default router;
