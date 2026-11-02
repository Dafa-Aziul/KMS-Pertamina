import { Router } from 'express';
import { SearchController } from '@/controllers/search.controller';
import { authGuard } from '@/middlewares/auth.middleware';

const router = Router();

router.use(authGuard);

router.get('/', SearchController.search);

export default router;
