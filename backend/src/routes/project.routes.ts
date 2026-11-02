import { Router } from 'express';
import { ProjectController } from '@/controllers/project.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { requireResourceAccess } from '@/middlewares/resource.middleware';
import { uploadImage } from '@/middlewares/upload.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

router.use(authGuard);

router.get(
  '/',
  requirePermission(PERMISSIONS.PROJECT_VIEW),
  ProjectController.list
);

router.get(
  '/:projectId',
  requirePermission(PERMISSIONS.PROJECT_VIEW),
  requireResourceAccess('project'),
  ProjectController.getById
);

router.post(
  '/',
  requirePermission(PERMISSIONS.PROJECT_CREATE),
  ProjectController.create
);

router.put(
  '/:projectId',
  requirePermission(PERMISSIONS.PROJECT_UPDATE),
  requireResourceAccess('project'),
  ProjectController.update
);

router.delete(
  '/:projectId',
  requirePermission(PERMISSIONS.PROJECT_DELETE),
  requireResourceAccess('project'),
  ProjectController.delete
);

router.post(
  '/:projectId/users',
  requirePermission(PERMISSIONS.PROJECT_ASSIGN_USER),
  requireResourceAccess('project'),
  ProjectController.assignUsers
);

router.delete(
  '/:projectId/users/:userId',
  requirePermission(PERMISSIONS.PROJECT_ASSIGN_USER),
  requireResourceAccess('project'),
  ProjectController.removeUser
);

router.post(
  '/:projectId/upload-image',
  requirePermission(PERMISSIONS.PROJECT_UPDATE),
  requireResourceAccess('project'),
  uploadImage('project-image').single('image'),
  ProjectController.uploadBanner
);

export default router;
