import { Router } from 'express';
import { AiController } from '@/controllers/ai.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { requireResourceAccess } from '@/middlewares/resource.middleware';
import { aiChatLimiter, aiReindexLimiter } from '@/middlewares/rate-limit.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

router.use(authGuard);

// POST /api/v1/ai/chat (SSE Streaming Hybrid RAG Assistant)
router.post('/chat', aiChatLimiter, AiController.chatStream);

// POST /api/v1/ai/reindex (Enqueue all active PUBLISHED versions)
router.post(
  '/reindex',
  aiReindexLimiter,
  requirePermission(PERMISSIONS.APPLICATION_UPDATE),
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
