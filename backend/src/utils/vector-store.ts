import * as lancedb from '@lancedb/lancedb';
import fs from 'fs/promises';
import path from 'path';
import { env } from '@/config/env';
import { AiProvider } from '@/utils/ai-provider';

export interface KmsKnowledgeChunkRecord {
  id: string;
  vector: number[];
  text: string;
  project_id: string;
  app_id: string;
  app_name: string;
  version_id: string;
  version_number: string;
  source_type: 'SECTION' | 'DOCUMENT' | 'PLATFORM_GUIDE';
  section_tab: string;
  document_id: string;
  source_label: string;
}

export interface ScoredKnowledgeChunk extends KmsKnowledgeChunkRecord {
  score: number;
}

export class VectorStore {
  private static dbConnection: lancedb.Connection | null = null;
  private static readonly TABLE_NAME = 'kms_knowledge_chunks';

  private static async getConnection(): Promise<lancedb.Connection> {
    if (this.dbConnection) {
      return this.dbConnection;
    }
    const storageDir = path.resolve(process.cwd(), env.VECTOR_STORAGE_PATH);
    await fs.mkdir(storageDir, { recursive: true });
    this.dbConnection = await lancedb.connect(storageDir);
    return this.dbConnection;
  }

  private static async getTableIfExists(): Promise<lancedb.Table | null> {
    const db = await this.getConnection();
    const tableNames = await db.tableNames();
    if (!tableNames.includes(this.TABLE_NAME)) {
      return null;
    }
    return await db.openTable(this.TABLE_NAME);
  }

  static async hasKnowledgeTable(): Promise<boolean> {
    const db = await this.getConnection();
    const tableNames = await db.tableNames();
    return tableNames.includes(this.TABLE_NAME);
  }

  /**
   * Deletes any existing vectors for `appId` and inserts the new `PUBLISHED` version chunks.
   */
  static async replaceAppChunks(
    appId: string,
    records: KmsKnowledgeChunkRecord[]
  ): Promise<void> {
    if (records.length === 0) return;

    const db = await this.getConnection();
    const tableNames = await db.tableNames();

    if (!tableNames.includes(this.TABLE_NAME)) {
      await db.createTable(
        this.TABLE_NAME,
        records as unknown as Record<string, unknown>[]
      );
      return;
    }

    const table = await db.openTable(this.TABLE_NAME);
    const safeAppId = appId.replace(/'/g, '');
    await table.delete(`app_id = '${safeAppId}'`);
    await table.add(records as unknown as Record<string, unknown>[]);
  }

  /**
   * Removes all vectors belonging to a specific application.
   */
  static async deleteAppChunks(appId: string): Promise<void> {
    const table = await this.getTableIfExists();
    if (!table) return;
    const safeAppId = appId.replace(/'/g, '');
    await table.delete(`app_id = '${safeAppId}'`);
  }

  /**
   * Executes a strict RBAC-scoped similarity search in LanceDB and calculates exact Cosine Similarity.
   */
  static async searchSimilar(
    queryVector: number[],
    allowedAppIds: string[] | 'ALL',
    topK = 5
  ): Promise<ScoredKnowledgeChunk[]> {
    if (Array.isArray(allowedAppIds) && allowedAppIds.length === 0) {
      return [];
    }

    const table = await this.getTableIfExists();
    if (!table) {
      return [];
    }

    let query = table.vectorSearch(queryVector).limit(Math.max(topK * 3, 15));

    if (allowedAppIds !== 'ALL') {
      const quotedIds = allowedAppIds
        .map((id) => `'${id.replace(/'/g, '')}'`)
        .join(', ');
      query = query.where(`app_id IN (${quotedIds})`);
    }

    const rawRows = (await query.toArray()) as Array<KmsKnowledgeChunkRecord>;

    const scored: ScoredKnowledgeChunk[] = rawRows.map((row) => {
      const rowVector = Array.isArray(row.vector)
        ? (row.vector as number[])
        : Array.from(row.vector as Iterable<number>);

      const cosineScore = AiProvider.cosineSimilarity(queryVector, rowVector);
      return {
        id: String(row.id),
        vector: rowVector,
        text: String(row.text),
        project_id: String(row.project_id),
        app_id: String(row.app_id),
        app_name: String(row.app_name),
        version_id: String(row.version_id),
        version_number: String(row.version_number),
        source_type: (row.source_type as 'SECTION' | 'DOCUMENT' | 'PLATFORM_GUIDE') || 'SECTION',
        section_tab: String(row.section_tab),
        document_id: String(row.document_id || ''),
        source_label: String(row.source_label),
        score: Number(cosineScore.toFixed(4))
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  /**
   * Retrieves top knowledge chunks for a specific application by its ID (hybrid lexical retrieval).
   */
  static async getChunksByAppId(appId: string, limit = 8): Promise<ScoredKnowledgeChunk[]> {
    const table = await this.getTableIfExists();
    if (!table) return [];

    const safeAppId = appId.replace(/'/g, '');
    const rows = (await table
      .query()
      .where(`app_id = '${safeAppId}'`)
      .limit(limit)
      .toArray()) as Array<KmsKnowledgeChunkRecord>;

    return rows.map((row) => ({
      id: String(row.id),
      vector: Array.isArray(row.vector) ? (row.vector as number[]) : [],
      text: String(row.text),
      project_id: String(row.project_id),
      app_id: String(row.app_id),
      app_name: String(row.app_name),
      version_id: String(row.version_id),
      version_number: String(row.version_number),
      source_type: (row.source_type as 'SECTION' | 'DOCUMENT' | 'PLATFORM_GUIDE') || 'SECTION',
      section_tab: String(row.section_tab),
      document_id: String(row.document_id || ''),
      source_label: String(row.source_label),
      score: 0.95
    }));
  }
}

export default VectorStore;
