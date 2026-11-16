import { Router } from 'express';
import { SearchController } from '@/controllers/search.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import { searchComputeLimiter } from '@/middlewares/rate-limit.middleware';

const router = Router();

router.use(authGuard);

router.get('/', searchComputeLimiter, SearchController.search);

export default router;
