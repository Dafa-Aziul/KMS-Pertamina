import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { ProjectController } from '@/controllers/project.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { requireResourceAccess } from '@/middlewares/resource.middleware';
import { uploadImage } from '@/middlewares/upload.middleware';
import {
  standardReadLimiter,
  standardWriteLimiter,
  uploadHeavyLimiter
} from '@/middlewares/rate-limit.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

// Pre-generate projectId sebelum upload gambar sampul pada saat pembuatan proyek (POST /projects)
const prepareProjectIdForUpload = (req: Request, res: Response, next: NextFunction) => {
  if (!req.params.projectId) {
    req.params.projectId = crypto.randomUUID();
  }
  next();
};

router.use(authGuard);

router.get(
  '/',
  standardReadLimiter,
  requirePermission(PERMISSIONS.PROJECT_VIEW),
  ProjectController.list
);

router.get(
  '/:projectId',
  standardReadLimiter,
  requirePermission(PERMISSIONS.PROJECT_VIEW),
  requireResourceAccess('project'),
  ProjectController.getById
);

router.post(
  '/',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.PROJECT_CREATE),
  prepareProjectIdForUpload,
  uploadImage('project-image').single('image'),
  ProjectController.create
);

router.put(
  '/:projectId',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.PROJECT_UPDATE),
  requireResourceAccess('project'),
  uploadImage('project-image').single('image'),
  ProjectController.update
);

router.delete(
  '/:projectId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.PROJECT_DELETE),
  requireResourceAccess('project'),
  ProjectController.delete
);

export default router;
