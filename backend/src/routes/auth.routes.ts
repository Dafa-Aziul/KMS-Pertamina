import { Router } from 'express';
import { AuthController } from '@/controllers/auth.controller';
import { authGuard } from '@/middlewares/auth.middleware';
import {
  loginAttemptLimiter,
  loginIpSafetyLimiter,
  passwordChangeLimiter,
  standardReadLimiter,
  standardWriteLimiter
} from '@/middlewares/rate-limit.middleware';

export const authRouter = Router();

authRouter.post('/login', loginIpSafetyLimiter, loginAttemptLimiter, AuthController.login);

authRouter.post('/logout', authGuard, standardWriteLimiter, AuthController.logout);

authRouter.get('/me', authGuard, standardReadLimiter, AuthController.me);

authRouter.patch('/change-password', authGuard, passwordChangeLimiter, AuthController.changePassword);

authRouter.patch('/tour-progress', authGuard, standardWriteLimiter, AuthController.updateTourProgress);

export default authRouter;
