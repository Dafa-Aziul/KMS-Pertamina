import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AiController } from '@/controllers/ai.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { requirePermission } from '@/middlewares/permission.middleware';
import { requireResourceAccess } from '@/middlewares/resource.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router();

// AI Chat Rate Limiter (Max 15 requests per minute per user/IP)
const aiChatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.userId || req.ip || 'anonymous',
  message: {
    success: false,
    message: 'Batas pertanyaan AI tercapai (maksimal 15 pertanyaan per menit). Silakan tunggu sebentar.',
    error: 'AI_RATE_LIMIT_EXCEEDED'
  }
});

router.use(authGuard);

// POST /api/v1/ai/chat (SSE Streaming Hybrid RAG Assistant)
router.post('/chat', aiChatLimiter, AiController.chatStream);

// POST /api/v1/ai/reindex (Enqueue all active PUBLISHED versions)
router.post(
  '/reindex',
  requirePermission(PERMISSIONS.APPLICATION_UPDATE),
  AiController.reindexAll
);

// POST /api/v1/ai/reindex/:appId (Enqueue a specific application's active PUBLISHED version)
router.post(
  '/reindex/:appId',
  requireResourceAccess('application'),
  requirePermission(PERMISSIONS.APPLICATION_UPDATE),
  AiController.reindexApplication
);

export default router;
