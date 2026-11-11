import { prisma } from '@/config/database';
import { VERSION_STATUS } from '@/constants/status';
import { AiIngestionHelper } from '@/helpers/ai-ingestion.helper';

export class AiIngestionQueue {
  private static queue: string[] = [];
  private static pendingSet = new Set<string>();
  private static isProcessing = false;

  private static sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Enqueues a published version ID for sequential background indexing with job deduplication.
   */
  static enqueueVersion(versionId: string): boolean {
    if (!versionId || this.pendingSet.has(versionId)) {
      return false;
    }

    this.pendingSet.add(versionId);
    this.queue.push(versionId);
    void this.processQueue();
    return true;
  }

  /**
   * Finds all active PUBLISHED versions across the system (or for a specific app) and enqueues them.
   */
  static async enqueuePublishedVersions(applicationId?: string): Promise<{
    enqueued_count: number;
    version_ids: string[];
    queue_length: number;
  }> {
    const where: Record<string, unknown> = {
      status: VERSION_STATUS.PUBLISHED,
      is_active: true
    };
    if (applicationId) {
      where.application_id = applicationId;
    }

    const publishedVersions = await prisma.application_versions.findMany({
      where,
      select: { id: true }
    });

    const enqueuedIds: string[] = [];
    for (const v of publishedVersions) {
      if (this.enqueueVersion(v.id)) {
        enqueuedIds.push(v.id);
      }
    }

    return {
      enqueued_count: enqueuedIds.length,
      version_ids: enqueuedIds,
      queue_length: this.queue.length
    };
  }

  private static async processQueue(): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      while (this.queue.length > 0) {
        const versionId = this.queue.shift()!;
        let attempt = 0;
        const maxAttempts = 2;

        while (attempt < maxAttempts) {
          attempt++;
          try {
            const result = await AiIngestionHelper.indexPublishedVersion(versionId);
            console.log(
              `[AiIngestionQueue] Indexed version ${versionId} (app: ${result.app_id}, chunks: ${result.chunks_indexed})`
            );
            break;
          } catch (err) {
            console.warn(
              `[AiIngestionQueue] Attempt ${attempt}/${maxAttempts} failed for version ${versionId}:`,
              err
            );
            if (attempt < maxAttempts) {
              await this.sleep(2000);
            }
          }
        }

        this.pendingSet.delete(versionId);

        if (this.queue.length > 0) {
          await this.sleep(500);
        }
      }
    } finally {
      this.isProcessing = false;
    }
  }

  static getStatus(): { is_processing: boolean; pending_jobs: number } {
    return {
      is_processing: this.isProcessing,
      pending_jobs: this.queue.length
    };
  }
}

export default AiIngestionQueue;
