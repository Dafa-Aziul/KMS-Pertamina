import fs from 'fs/promises';
import path from 'path';
import { env } from '@/config/env';

export type AiAuditStatus =
  | 'ANSWERED'
  | 'KNOWLEDGE_GAP'
  | 'BLOCKED_OOT'
  | 'NO_ACCESS'
  | 'ERROR';

export interface AiAuditLogEntry {
  ts: string;
  user_id: string;
  query: string;
  status: AiAuditStatus;
  top_score: number;
  citations_count: number;
  cached: boolean;
  latency_ms: number;
  error_message?: string;
}

export class AiAuditLogger {
  private static dirEnsured = false;

  private static async ensureLogDir(filePath: string): Promise<void> {
    if (this.dirEnsured) return;
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    this.dirEnsured = true;
  }

  static log(entry: Omit<AiAuditLogEntry, 'ts'>): void {
    const filePath = path.resolve(process.cwd(), env.AI_AUDIT_LOG_PATH);
    const fullEntry: AiAuditLogEntry = {
      ts: new Date().toISOString(),
      ...entry
    };

    void (async () => {
      try {
        await this.ensureLogDir(filePath);
        await fs.appendFile(filePath, `${JSON.stringify(fullEntry)}\n`, 'utf-8');
      } catch (err) {
        console.warn('[AiAuditLogger] Failed to write audit log:', err);
      }
    })();
  }
}

export default AiAuditLogger;
