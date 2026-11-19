import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import { env } from '@/config/env';

export const EMBEDDING_DIMENSION = 768;

export class AiProvider {
  private static geminiClient: GoogleGenAI | null = null;

  private static getClient(): GoogleGenAI | null {
    if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY.trim() === '') {
      return null;
    }
    if (!this.geminiClient) {
      this.geminiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY.trim() });
    }
    return this.geminiClient;
  }

  /**
   * Normalizes any vector to unit length (||v|| = 1) so L2 distance and Cosine Similarity are strictly monotonic.
   */
  static normalizeVector(vec: number[]): number[] {
    let normSq = 0;
    for (let i = 0; i < vec.length; i++) {
      normSq += vec[i] * vec[i];
    }
    const norm = Math.sqrt(normSq);
    if (norm === 0) return vec;
    return vec.map((v) => v / norm);
  }

  /**
   * Computes exact Cosine Similarity between two unit-normalized (or arbitrary) vectors in [-1, 1].
   */
  static cosineSimilarity(vecA: number[], vecB: number[]): number {
    const len = Math.min(vecA.length, vecB.length);
    if (len === 0) return 0;

    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < len; i++) {
      dot += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
  }

  /**
   * Local deterministic n-gram feature hashing embedding fallback when GEMINI_API_KEY is not configured.
   */
  private static buildLocalFallbackEmbedding(text: string): number[] {
    const vec = new Array<number>(EMBEDDING_DIMENSION).fill(0);
    const tokens = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2);

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const biGram = i < tokens.length - 1 ? `${token}_${tokens[i + 1]}` : null;

      const features = biGram ? [token, biGram] : [token];
      for (const feat of features) {
        const hash = crypto.createHash('md5').update(feat).digest();
        const idx = hash.readUInt16LE(0) % EMBEDDING_DIMENSION;
        const sign = (hash[2] & 1) === 0 ? 1 : -1;
        vec[idx] += sign * 1.0;
      }
    }

    return this.normalizeVector(vec);
  }

  /**
   * Generates a 768-dimensional embedding vector for a single search query.
   */
  static async embedQuery(text: string): Promise<number[]> {
    const [vector] = await this.embedBatch([text]);
    return vector;
  }

  /**
   * Generates 768-dimensional embedding vectors in batches of up to 50 texts per request.
   */
  static async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];

    const client = this.getClient();
    if (!client || env.AI_PROVIDER === 'local') {
      return texts.map((t) => this.buildLocalFallbackEmbedding(t));
    }

    const BATCH_SIZE = 50;
    const allVectors: number[][] = [];

    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts.slice(i, i + BATCH_SIZE);
      try {
        const response = await client.models.embedContent({
          model: env.AI_EMBEDDING_MODEL,
          contents: batch,
          config: {
            outputDimensionality: EMBEDDING_DIMENSION
          }
        });

        const embeddings = response.embeddings || [];
        for (let j = 0; j < batch.length; j++) {
          const rawValues = embeddings[j]?.values;
          if (rawValues && rawValues.length > 0) {
            allVectors.push(this.normalizeVector(rawValues));
          } else {
            allVectors.push(this.buildLocalFallbackEmbedding(batch[j]));
          }
        }
      } catch (err) {
        console.warn('[AiProvider] Gemini embedContent failed, falling back to local vector:', err);
        for (const item of batch) {
          allVectors.push(this.buildLocalFallbackEmbedding(item));
        }
      }
    }

    return allVectors;
  }

  /**
   * Streams LLM response tokens using deterministic temperature (0.1).
   */
  /**
   * Streams chat completions from Gemini with graceful fallback across models.
   * If all models fail (e.g. network disconnect, invalid key, or quota limit),
   * yields a user-friendly error message — NEVER leaks raw prompts or internal context chunks.
   */
  static async *streamChat(
    systemInstruction: string,
    sandboxedPrompt: string,
    _fallbackSummary?: string,
    abortSignal?: AbortSignal
  ): AsyncGenerator<string, void, unknown> {
    const client = this.getClient();

    if (!client || env.AI_PROVIDER === 'local') {
      yield 'Layanan Asisten AI sedang berjalan dalam mode lokal atau kunci API belum dikonfigurasi.';
      return;
    }

    const modelsToTry = [
      env.AI_CHAT_MODEL,
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-2.0-flash',
      'gemini-1.5-flash'
    ].filter((m, idx, arr) => arr.indexOf(m) === idx);

    let streamSucceeded = false;

    for (const model of modelsToTry) {
      try {
        const responseStream = await client.models.generateContentStream({
          model,
          contents: sandboxedPrompt,
          config: {
            systemInstruction,
            temperature: 0.1,
            thinkingConfig: {
              thinkingBudget: 0
            }
          }
        });

        for await (const chunk of responseStream) {
          if (abortSignal?.aborted) {
            break;
          }
          if (chunk.text) {
            yield chunk.text;
          }
        }
        streamSucceeded = true;
        break;
      } catch (streamErr) {
        console.warn(`[AiProvider] Model '${model}' stream failed, attempting next fallback:`, streamErr);
      }
    }

    if (!streamSucceeded) {
      console.warn('[AiProvider] All chat models failed to stream response.');
      yield 'Maaf, layanan Asisten AI sedang mengalami kendala koneksi ke server kecerdasan buatan. Silakan periksa koneksi internet Anda atau coba beberapa saat lagi.';
    }
  }
}

export default AiProvider;
