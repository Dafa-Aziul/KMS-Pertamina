import { Request, Response, NextFunction } from 'express';
import { AiService } from '@/services/ai.service';
import { ApiResponse } from '@/utils/api-response';
import { aiChatSchema } from '@/validations/ai.validation';

export class AiController {
  static async chatStream(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = aiChatSchema.parse(req.body);

      // Set Server-Sent Events (SSE) headers & disable response buffering
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const abortController = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) {
          abortController.abort();
        }
      });

      const writeFrame = (payload: Record<string, unknown>) => {
        if (res.writableEnded) return;
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };

      await AiService.streamChatResponse(
        req.user!,
        validated,
        writeFrame,
        abortController.signal
      );

      if (!res.writableEnded) {
        res.end();
      }
    } catch (error) {
      if (!res.headersSent) {
        next(error);
      } else if (!res.writableEnded) {
        res.write(
          `data: ${JSON.stringify({
            type: 'error',
            message: 'Terjadi kesalahan saat memproses aliran respons AI.'
          })}\n\n`
        );
        res.end();
      }
    }
  }

  static async reindexAll(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AiService.reindexAllPublished();
      return ApiResponse.success(
        res,
        `Sinkronisasi AI berhasil dijadwalkan untuk ${result.enqueued_count} versi aplikasi berstatus PUBLISHED.`,
        result
      );
    } catch (error) {
      next(error);
    }
  }

  static async reindexApplication(req: Request, res: Response, next: NextFunction) {
    try {
      const { appId } = req.params;
      const result = await AiService.reindexApplication(appId);
      return ApiResponse.success(
        res,
        `Sinkronisasi pengetahuan AI untuk aplikasi '${result.application_name}' (v${result.version_number}) telah dijadwalkan.`,
        result
      );
    } catch (error) {
      next(error);
    }
  }
}

export default AiController;
