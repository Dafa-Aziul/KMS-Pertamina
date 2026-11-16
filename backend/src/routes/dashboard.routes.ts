import { Router } from 'express';
import { DashboardController } from '@/controllers/dashboard.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { searchComputeLimiter } from '@/middlewares/rate-limit.middleware';

const router = Router();

router.use(authGuard);

router.get('/summary', searchComputeLimiter, DashboardController.getSummary);
router.get('/', searchComputeLimiter, DashboardController.getSummary);

export default router;
