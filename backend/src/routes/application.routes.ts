import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { ApplicationController } from '@/controllers/application.controller';
import { MindmapController } from '@/controllers/mindmap.controller';
import documentationRouter from '@/routes/documentation.routes';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { requireResourceAccess } from '@/middlewares/resource.middleware';
import { uploadImage } from '@/middlewares/upload.middleware';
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
  requirePermission(PERMISSIONS.APPLICATION_VIEW),
  ApplicationController.list
);

router.post(
  '/',
  requirePermission(PERMISSIONS.APPLICATION_CREATE),
  prepareAppIdForUpload,
  uploadImage('app-icon').single('icon'),
  ApplicationController.create
);

router.get(
  '/:appId',
  requirePermission(PERMISSIONS.APPLICATION_VIEW),
  requireResourceAccess('application'),
  ApplicationController.getById
);

router.put(
  '/:appId',
  requirePermission(PERMISSIONS.APPLICATION_UPDATE),
  requireResourceAccess('application'),
  ApplicationController.update
);

router.delete(
  '/:appId',
  requirePermission(PERMISSIONS.APPLICATION_DELETE),
  requireResourceAccess('application'),
  ApplicationController.delete
);

router.post(
  '/:appId/users',
  requirePermission(PERMISSIONS.APPLICATION_ASSIGN_USER),
  requireResourceAccess('application'),
  ApplicationController.assignUsers
);

router.delete(
  '/:appId/users/:userId',
  requirePermission(PERMISSIONS.APPLICATION_ASSIGN_USER),
  requireResourceAccess('application'),
  ApplicationController.removeUser
);

router.post(
  '/:appId/upload-icon',
  requirePermission(PERMISSIONS.APPLICATION_UPDATE),
  requireResourceAccess('application'),
  uploadImage('app-icon').single('icon'),
  ApplicationController.uploadIcon
);

router.get(
  '/:appId/mindmap',
  requirePermission(PERMISSIONS.APPLICATION_VIEW),
  requireResourceAccess('application'),
  MindmapController.getMindmap
);

// Version lifecycle

router.get(
  '/:appId/versions',
  requirePermission(PERMISSIONS.VERSION_VIEW),
  requireResourceAccess('application'),
  ApplicationController.listVersions
);

router.get(
  '/:appId/versions/:versionId',
  requirePermission(PERMISSIONS.VERSION_VIEW),
  requireResourceAccess('application'),
  ApplicationController.getVersionById
);

router.post(
  '/:appId/versions',
  requirePermission(PERMISSIONS.VERSION_CREATE),
  requireResourceAccess('application'),
  ApplicationController.addVersion
);

router.post(
  '/:appId/versions/:versionId/submit',
  requirePermission(PERMISSIONS.VERSION_SUBMIT),
  requireResourceAccess('application'),
  ApplicationController.submitVersion
);

router.delete(
  '/:appId/versions/:versionId',
  requirePermission(PERMISSIONS.VERSION_DELETE),
  requireResourceAccess('application'),
  ApplicationController.deleteVersion
);

// Documentation sections
router.use('/:appId/versions/:versionId', documentationRouter);

export default router;
