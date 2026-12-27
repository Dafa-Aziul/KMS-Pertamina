import { Request, Response, NextFunction, Router } from 'express';
import { AiController } from '@/controllers/ai.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { requireResourceAccess } from '@/middlewares/resource.middleware';
import { aiChatLimiter, aiReindexLimiter } from '@/middlewares/rate-limit.middleware';
import { PERMISSIONS } from '@/constants/permissions';
import { SYSTEM_ROLES } from '@/constants/status';
import { ApiResponse } from '@/utils/api-response';

const router = Router();

const requireSuperAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user || req.user.roleCode !== SYSTEM_ROLES.SUPER_ADMIN) {
    ApiResponse.error(
      res,
      'Akses ditolak. Hanya Super Admin yang dapat menjalankan reindex AI global.',
      'FORBIDDEN',
      403
    );
    return;
  }
  next();
};

router.use(authGuard);

// POST /api/v1/ai/chat (SSE Streaming Hybrid RAG Assistant)
router.post('/chat', aiChatLimiter, AiController.chatStream);

// POST /api/v1/ai/reindex (Enqueue all active PUBLISHED versions)
router.post(
  '/reindex',
  aiReindexLimiter,
  requireSuperAdmin,
  AiController.reindexAll
);

// POST /api/v1/ai/reindex/:appId (Enqueue a specific application's active PUBLISHED version)
router.post(
  '/reindex/:appId',
  aiReindexLimiter,
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.APPLICATION_UPDATE),
  AiController.reindexApplication
);

export default router;
