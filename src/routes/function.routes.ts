import { Router } from 'express';
import { FunctionController } from '@/controllers/function.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

router.use(authGuard);

router.get(
  '/',
  requirePermission(PERMISSIONS.FUNCTION_VIEW),
  FunctionController.list
);

router.get(
  '/:functionId',
  requirePermission(PERMISSIONS.FUNCTION_VIEW),
  FunctionController.getById
);

router.post(
  '/',
  requirePermission(PERMISSIONS.FUNCTION_CREATE),
  FunctionController.create
);

router.put(
  '/:functionId',
  requirePermission(PERMISSIONS.FUNCTION_UPDATE),
  FunctionController.update
);

router.delete(
  '/:functionId',
  requirePermission(PERMISSIONS.FUNCTION_DELETE),
  FunctionController.delete
);

export default router;
