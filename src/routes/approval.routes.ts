import { Router } from 'express';
import { ApprovalController } from '@/controllers/approval.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

router.use(authGuard);

router.get(
  '/',
  requirePermission(PERMISSIONS.APPROVAL_VIEW_LOGS),
  ApprovalController.listLogs
);

router.get(
  '/pending',
  ApprovalController.listPending
);

router.post(
  '/:versionId/action',
  ApprovalController.processAction
);

router.get(
  '/:versionId/verify',
  requirePermission(PERMISSIONS.APPROVAL_VERIFY_INTEGRITY),
  ApprovalController.verifyIntegrity
);

export default router;
