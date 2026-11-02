import { Router } from 'express';
import { DashboardController } from '@/controllers/dashboard.controller';
import { authGuard } from '@/middlewares/auth.middleware';

const router = Router();

router.use(authGuard);

router.get('/summary', DashboardController.getSummary);
router.get('/', DashboardController.getSummary);

export default router;
