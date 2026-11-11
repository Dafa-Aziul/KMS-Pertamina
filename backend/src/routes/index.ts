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
    interactive_docs: '/api-docs',
    endpoints: {
      auth: {
        login: 'POST /auth/login',
        logout: 'POST /auth/logout',
        me: 'GET /auth/me'
      },
      dashboard: {
        executive_summary: 'GET /dashboard/summary'
      },
      notifications: {
        sse_live_stream: 'GET /notifications/stream',
        list: 'GET /notifications?unread_only=true',
        mark_all_read: 'PATCH /notifications/read-all',
        mark_read: 'PATCH /notifications/:notificationId/read',
        delete: 'DELETE /notifications/:notificationId'
      },
      search: {
        omnibox_global: 'GET /search?q=keyword&limit=5'
      },
      ai_assistant: {
        chat_stream: 'POST /ai/chat',
        reindex_all: 'POST /ai/reindex',
        reindex_application: 'POST /ai/reindex/:appId'
      },
      functions: {
        list: 'GET /functions',
        get_by_id: 'GET /functions/:functionId',
        create: 'POST /functions',
        update: 'PUT /functions/:functionId',
        delete: 'DELETE /functions/:functionId'
      },
      projects: {
        list: 'GET /projects',
        get_by_id: 'GET /projects/:projectId',
        create: 'POST /projects',
        update: 'PUT /projects/:projectId',
        delete: 'DELETE /projects/:projectId',
        assign_users: 'POST /projects/:projectId/users',
        remove_user: 'DELETE /projects/:projectId/users/:userId',
        upload_image: 'POST /projects/:projectId/upload-image'
      },
      applications: {
        list: 'GET /applications',
        get_by_id: 'GET /applications/:appId',
        create: 'POST /applications',
        update: 'PUT /applications/:appId',
        delete: 'DELETE /applications/:appId',
        assign_users: 'POST /applications/:appId/users',
        remove_user: 'DELETE /applications/:appId/users/:userId',
        upload_icon: 'POST /applications/:appId/upload-icon',
        mindmap_active: 'GET /applications/:appId/mindmap',
        versions: {
          list: 'GET /applications/:appId/versions',
          get_by_id: 'GET /applications/:appId/versions/:versionId',
          add_version: 'POST /applications/:appId/versions',
          submit_for_review: 'POST /applications/:appId/versions/:versionId/submit',
          delete_draft: 'DELETE /applications/:appId/versions/:versionId',
          mindmap_version: 'GET /applications/:appId/versions/:versionId/mindmap',
          documentation_sections: {
            bulk_get_all: 'GET /applications/:appId/versions/:versionId/sections',
            s1_about: 'POST|PUT /applications/:appId/versions/:versionId/about',
            s2_information: 'POST|PUT /applications/:appId/versions/:versionId/information',
            s3_links: 'POST|PUT|DELETE /applications/:appId/versions/:versionId/links',
            s4_roles: 'POST|PUT|DELETE /applications/:appId/versions/:versionId/roles',
            s5_features: 'POST|PUT|DELETE /applications/:appId/versions/:versionId/features',
            s5_flows: 'POST|DELETE /applications/:appId/versions/:versionId/features/:featureId/flows',
            s5_screens: 'POST|DELETE /applications/:appId/versions/:versionId/features/:featureId/screens',
            s6_architecture: 'POST|PUT|DELETE /applications/:appId/versions/:versionId/architecture',
            s7_tech_stacks: 'POST|PUT|DELETE /applications/:appId/versions/:versionId/tech-stacks',
            s8_history: 'POST|PUT|DELETE /applications/:appId/versions/:versionId/history',
            s9_team: 'POST|PUT|DELETE /applications/:appId/versions/:versionId/team',
            s10_documents: 'GET|POST|DELETE /applications/:appId/versions/:versionId/documents',
            s10_download: 'GET /applications/:appId/versions/:versionId/documents/:docId/download'
          }
        }
      },
      approvals: {
        pending_inbox: 'GET /approvals/pending?mode=my_turn',
        list_logs: 'GET /approvals',
        process_action: 'POST /approvals/:versionId/action',
        verify_integrity: 'GET /approvals/:versionId/verify'
      },
      users: {
        options_dropdown: 'GET /users/options',
        list: 'GET /users',
        get_by_id: 'GET /users/:userId',
        create: 'POST /users',
        update: 'PUT /users/:userId',
        sync_projects: 'POST /users/:userId/projects',
        sync_applications: 'POST /users/:userId/applications',
        delete: 'DELETE /users/:userId'
      },
      roles: {
        permissions_catalog: 'GET /roles/permissions',
        list: 'GET /roles',
        get_by_id: 'GET /roles/:roleId',
        create: 'POST /roles',
        update: 'PUT /roles/:roleId',
        update_permissions: 'PUT /roles/:roleId/permissions',
        delete: 'DELETE /roles/:roleId'
      },
      health: 'GET /health',
      storage_public: 'GET /storage/public'
    }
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
