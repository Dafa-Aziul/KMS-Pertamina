import { Router, Request, Response } from 'express';
import { ApiResponse } from '@/utils/api-response';
import { env } from '@/config/env';
import { authRouter } from '@/routes/auth.routes';
import dashboardRouter from '@/routes/dashboard.routes';
import notificationRouter from '@/routes/notification.routes';
import functionRouter from '@/routes/function.routes';
import projectRouter from '@/routes/project.routes';
import applicationRouter from '@/routes/application.routes';
import approvalRouter from '@/routes/approval.routes';
import searchRouter from '@/routes/search.routes';
import userRouter from '@/routes/user.routes';
import roleRouter from '@/routes/role.routes';
import aiRouter from '@/routes/ai.routes';

export const apiRouter = Router();

// Root API overview
apiRouter.get('/', (req: Request, res: Response) => {
  ApiResponse.success(res, 'Welcome to Enterprise Knowledge Management System (KMS) Backend API', {
    app_name: 'Enterprise Knowledge Management System (KMS)',
    version: '2.0.0-PROD',
    status: 'ONLINE',
    environment: env.NODE_ENV,
    health: 'ACTIVE',
    interactive_docs: '/api-docs'
  });
});

// Healthcheck
apiRouter.get('/health', (req: Request, res: Response) => {
  ApiResponse.success(res, 'KMS Backend Service Online', {
    status: 'ACTIVE',
    env: env.NODE_ENV
  });
});

// Module routes
apiRouter.use('/auth', authRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/notifications', notificationRouter);
apiRouter.use('/search', searchRouter);
apiRouter.use('/functions', functionRouter);
apiRouter.use('/projects', projectRouter);
apiRouter.use('/applications', applicationRouter);
apiRouter.use('/approvals', approvalRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/roles', roleRouter);
apiRouter.use('/ai', aiRouter);

export default apiRouter;
