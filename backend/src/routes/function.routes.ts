import { Router } from 'express';
import { FunctionController } from '@/controllers/function.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { standardReadLimiter, standardWriteLimiter } from '@/middlewares/rate-limit.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

router.use(authGuard);

router.get(
  '/',
  standardReadLimiter,
  requirePermission(PERMISSIONS.FUNCTION_VIEW),
  FunctionController.list
);

router.get(
  '/:functionId',
  standardReadLimiter,
  requirePermission(PERMISSIONS.FUNCTION_VIEW),
  FunctionController.getById
);

router.post(
  '/',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.FUNCTION_CREATE),
  FunctionController.create
);

router.put(
  '/:functionId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.FUNCTION_UPDATE),
  FunctionController.update
);

router.delete(
  '/:functionId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.FUNCTION_DELETE),
  FunctionController.delete
);

export default router;
