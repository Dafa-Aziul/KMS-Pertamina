import app from '@/app';
import { env } from '@/config/env';
import { prisma } from '@/config/database';
import { PermissionCache } from '@/utils/permission-cache';
import { AiService } from '@/services/ai.service';
import { SseManager } from '@/utils/sse-manager';

async function bootstrap() {
  try {
    await prisma.$connect();
    console.log('[Database] Connected to MySQL');

    await PermissionCache.initialize();

    const server = app.listen(env.PORT, () => {
      console.log(
        `[Server] Running on http://localhost:${env.PORT} (${env.NODE_ENV}) | Docs: http://localhost:${env.PORT}/api-docs`
      );
      void AiService.warmupVectorStore();
    });

    const shutdown = async (signal: string) => {
      console.log(`[Server] Received ${signal}, shutting down...`);
      SseManager.closeAll();
      server.close(async () => {
        await prisma.$disconnect();
        console.log('[Server] Closed');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('[Server] Failed to start:', error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

bootstrap();
