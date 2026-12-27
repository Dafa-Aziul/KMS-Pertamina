import express, { Application, Request, Response } from 'express';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from '@/config/env';
import { swaggerSpec } from '@/config/swagger';
import { errorHandler } from '@/middlewares/error.middleware';
import { apiRouter } from '@/routes';
import { ApiResponse } from '@/utils/api-response';

const app: Application = express();

app.set('trust proxy', 1);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false
  })
);

// CORS with HttpOnly cookie credentials
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

// HTTP request logger
if (env.NODE_ENV !== 'test') {
  app.use(
    morgan((tokens, req, res) => {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

      const rawIp = req.ip || req.socket?.remoteAddress || '-';
      const clientIp =
        rawIp === '::1' || rawIp === '::ffff:127.0.0.1'
          ? '127.0.0.1'
          : rawIp.replace(/^::ffff:/, '');

      const userLabel = req.user ? `${req.user.email} (${req.user.roleCode})` : 'Guest';
      const method = tokens.method(req, res) || '-';
      const url = tokens.url(req, res) || '-';
      const status = tokens.status(req, res) || '-';
      const responseTime = tokens['response-time'](req, res) || '0.0';
      const contentLength = tokens.res(req, res, 'content-length');
      const sizeLabel = contentLength ? `${contentLength}b` : '0b';
      const apiMessage = res.locals?.apiMessage as string | undefined;
      const errorCode = res.locals?.errorCode as string | undefined;
      const logDetail = res.locals?.logDetail as string | undefined;
      const codeTag = errorCode ? `[${errorCode}${logDetail ? `:${logDetail}` : ''}] ` : '';
      const messageSuffix = apiMessage ? ` | ${codeTag}"${apiMessage}"` : '';

      return `[${timestamp}] [${clientIp}] [${userLabel}] ${method} ${url} ${status} - ${responseTime} ms - ${sizeLabel}${messageSuffix}`;
    })
  );
}

const standardJsonParser = express.json({ limit: '10mb' });
app.use((req, res, next) => {
  if (/\/documents\/auto-generate\/?$/i.test(req.path)) {
    return next();
  }
  return standardJsonParser(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(
  compression({
    filter: (req, res) => {
      const contentType = res.getHeader('Content-Type');
      if (typeof contentType === 'string' && contentType.includes('text/event-stream')) {
        return false;
      }
      if (req.path.endsWith('/ai/chat') || req.path.endsWith('/notifications/stream')) {
        return false;
      }
      return compression.filter(req, res);
    }
  })
);

// Static public media storage
app.use(
  '/storage/public',
  express.static(path.join(process.cwd(), 'storage', 'public'), {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    }
  })
);

// Swagger OpenAPI documentation (non-production only)
if (env.NODE_ENV !== 'production') {
  app.get('/api-docs.json', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });
  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: 'KMS Enterprise API Docs',
      swaggerOptions: {
        persistAuthorization: true,
        withCredentials: true,
        docExpansion: 'list',
        filter: true
      }
    })
  );
}

// API routes
app.use('/api/v1', apiRouter);
app.use('/', apiRouter);

// 404 handler
app.use((req: Request, res: Response) => {
  ApiResponse.error(res, `Route '${req.method} ${req.originalUrl}' not found.`, 'NOT_FOUND', 404);
});

// Global error handler
app.use(errorHandler);

export default app;
