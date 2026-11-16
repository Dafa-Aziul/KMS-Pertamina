import { Router } from 'express';
import { ApprovalController } from '@/controllers/approval.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import {
  searchComputeLimiter,
  standardReadLimiter,
  uploadHeavyLimiter
} from '@/middlewares/rate-limit.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

router.use(authGuard);

router.get(
  '/',
  standardReadLimiter,
  requirePermission(PERMISSIONS.APPROVAL_VIEW_LOGS),
  ApprovalController.listLogs
);

router.get(
  '/pending',
  standardReadLimiter,
  ApprovalController.listPending
);

router.post(
  '/:versionId/action',
  uploadHeavyLimiter,
  ApprovalController.processAction
);

router.get(
  '/:versionId/verify',
  searchComputeLimiter,
  requirePermission(PERMISSIONS.APPROVAL_VERIFY_INTEGRITY),
  ApprovalController.verifyIntegrity
);

export default router;
