import { Router } from 'express';
import { AuthController } from '@/controllers/auth.controller';
import { authGuard } from '@/middlewares/auth.middleware';

export const authRouter = Router();

authRouter.post('/login', AuthController.login);

authRouter.post('/logout', authGuard, AuthController.logout);

authRouter.get('/me', authGuard, AuthController.me);

authRouter.patch('/change-password', authGuard, AuthController.changePassword);

export default authRouter;
