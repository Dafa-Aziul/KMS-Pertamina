import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { ApplicationController } from '@/controllers/application.controller';
import { MindmapController } from '@/controllers/mindmap.controller';
import documentationRouter from '@/routes/documentation.routes';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { requireResourceAccess } from '@/middlewares/resource.middleware';
import { uploadImage } from '@/middlewares/upload.middleware';
import {
  searchComputeLimiter,
  standardReadLimiter,
  standardWriteLimiter,
  uploadHeavyLimiter
} from '@/middlewares/rate-limit.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

// Pre-generate appId before icon upload on create
const prepareAppIdForUpload = (req: Request, res: Response, next: NextFunction) => {
  if (!req.params.appId) {
    req.params.appId = crypto.randomUUID();
  }
  next();
};

router.use(authGuard);

// Application CRUD & membership

router.get(
  '/',
  standardReadLimiter,
  requirePermission(PERMISSIONS.APPLICATION_VIEW),
  ApplicationController.list
);

router.post(
  '/',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.APPLICATION_CREATE),
  prepareAppIdForUpload,
  uploadImage('app-icon').single('icon'),
  ApplicationController.create
);

router.get(
  '/:appId',
  standardReadLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.APPLICATION_VIEW),
  ApplicationController.getById
);

router.put(
  '/:appId',
  uploadHeavyLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.APPLICATION_UPDATE),
  uploadImage('app-icon').single('icon'),
  ApplicationController.update
);

router.delete(
  '/:appId',
  standardWriteLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.APPLICATION_DELETE),
  ApplicationController.delete
);

router.post(
  '/:appId/users',
  standardWriteLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.APPLICATION_ASSIGN_USER),
  ApplicationController.assignUsers
);

router.delete(
  '/:appId/users/:userId',
  standardWriteLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.APPLICATION_ASSIGN_USER),
  ApplicationController.removeUser
);

router.get(
  '/:appId/mindmap',
  searchComputeLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.APPLICATION_VIEW),
  MindmapController.getMindmap
);

// Version lifecycle

router.get(
  '/:appId/versions',
  standardReadLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.VERSION_VIEW),
  ApplicationController.listVersions
);

router.get(
  '/:appId/versions/compare',
  standardReadLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.VERSION_VIEW),
  ApplicationController.compareVersions
);

router.get(
  '/:appId/versions/:versionId',
  standardReadLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.VERSION_VIEW),
  ApplicationController.getVersionById
);

router.post(
  '/:appId/versions',
  uploadHeavyLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.VERSION_CREATE),
  ApplicationController.addVersion
);

router.post(
  '/:appId/versions/:versionId/submit',
  uploadHeavyLimiter,
  requireResourceAccess('application'),
  ApplicationController.submitVersion
);

router.delete(
  '/:appId/versions/:versionId',
  standardWriteLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.VERSION_DELETE),
  ApplicationController.deleteVersion
);

// Documentation sections
router.use('/:appId/versions/:versionId', documentationRouter);

export default router;
