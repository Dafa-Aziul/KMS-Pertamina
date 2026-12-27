import { GoogleGenAI, ThinkingLevel, type ThinkingConfig } from '@google/genai';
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
    if (!client) {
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
   * Streams chat completions from either OpenRouter, Google Gemini, or local fallback based on env.AI_PROVIDER.
   */
  static async *streamChat(
    systemInstruction: string,
    sandboxedPrompt: string,
    _fallbackSummary?: string,
    abortSignal?: AbortSignal
  ): AsyncGenerator<string, void, unknown> {
    if (env.AI_PROVIDER === 'openrouter') {
      yield* this.streamOpenRouterChat(systemInstruction, sandboxedPrompt, abortSignal);
      return;
    }

    if (env.AI_PROVIDER === 'local') {
      yield 'Layanan Asisten AI sedang berjalan dalam mode lokal atau kunci API belum dikonfigurasi.';
      return;
    }

    yield* this.streamGeminiChat(systemInstruction, sandboxedPrompt, abortSignal);
  }

  static buildGeminiThinkingConfig(model: string): ThinkingConfig | undefined {
    const lower = model.trim().toLowerCase();
    if (lower.startsWith('gemini-3')) {
      return {
        thinkingLevel: lower.includes('flash') ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW
      };
    }
    if (lower.startsWith('gemini-2.5-')) {
      return {
        thinkingBudget: lower.includes('pro') ? 128 : 0
      };
    }
    return undefined;
  }

  /**
   * Streams chat completions from Google Gemini with graceful fallback across Gemini models.
   */
  private static async *streamGeminiChat(
    systemInstruction: string,
    sandboxedPrompt: string,
    abortSignal?: AbortSignal
  ): AsyncGenerator<string, void, unknown> {
    const client = this.getClient();

    if (!client) {
      yield 'Layanan Asisten AI sedang berjalan dalam mode lokal atau kunci API (GEMINI_API_KEY) belum dikonfigurasi.';
      return;
    }

    const modelsToTry = [
      env.AI_CHAT_MODEL,
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-2.0-flash',
      'gemini-1.5-flash'
    ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

    let streamSucceeded = false;

    for (const model of modelsToTry) {
      if (abortSignal?.aborted) {
        return;
      }

      const thinkingConfig = this.buildGeminiThinkingConfig(model);
      try {
        const responseStream = await client.models.generateContentStream({
          model,
          contents: sandboxedPrompt,
          config: {
            systemInstruction,
            temperature: 0.1,
            ...(thinkingConfig ? { thinkingConfig } : {}),
            ...(abortSignal ? { abortSignal } : {})
          }
        });

        for await (const chunk of responseStream) {
          if (abortSignal?.aborted) {
            return;
          }
          if (chunk.text) {
            yield chunk.text;
          }
        }
        streamSucceeded = true;
        break;
      } catch (streamErr) {
        if (abortSignal?.aborted) {
          return;
        }
        console.warn(`[AiProvider] Gemini model '${model}' stream failed, attempting next fallback:`, streamErr);
      }
    }

    if (!streamSucceeded) {
      console.warn('[AiProvider] All Gemini chat models failed to stream response.');
      yield 'Maaf, layanan Asisten AI sedang mengalami kendala koneksi ke server kecerdasan buatan. Silakan periksa koneksi internet Anda atau coba beberapa saat lagi.';
    }
  }

  /**
   * Streams chat completions from OpenRouter (OpenAI-compatible Server-Sent Events protocol).
   */
  private static async *streamOpenRouterChat(
    systemInstruction: string,
    sandboxedPrompt: string,
    abortSignal?: AbortSignal
  ): AsyncGenerator<string, void, unknown> {
    const apiKey = env.OPENROUTER_API_KEY?.trim();
    if (!apiKey) {
      yield 'Kunci API OpenRouter (OPENROUTER_API_KEY) belum dikonfigurasi di file .env.';
      return;
    }

    const defaultModel = env.AI_CHAT_MODEL || 'google/gemini-2.5-flash';
    const primaryModel = defaultModel.includes('/')
      ? defaultModel
      : defaultModel.startsWith('gemini')
        ? `google/${defaultModel}`
        : defaultModel;

    const fallbackModels = [
      primaryModel,
      'google/gemini-2.5-flash',
      'deepseek/deepseek-chat',
      'openai/gpt-4o-mini'
    ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

    try {
      const response = await fetch(`${env.OPENROUTER_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': env.CLIENT_URL || 'http://localhost:3000',
          'X-Title': 'Enterprise Knowledge Management System (KMS)',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          models: fallbackModels,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: sandboxedPrompt }
          ],
          temperature: 0.1,
          stream: true
        }),
        signal: abortSignal
      });

      if (!response.ok) {
        let errorMsg = '';
        try {
          const errData = (await response.json()) as any;
          errorMsg = errData?.error?.message || response.statusText;
        } catch {
          errorMsg = await response.text();
        }

        console.error(`[AiProvider] OpenRouter HTTP ${response.status} error:`, errorMsg);

        const openRouterErrorMap: Record<number, string> = {
          401: 'Kunci API OpenRouter (OPENROUTER_API_KEY) tidak valid. Silakan periksa kembali API Key Anda di dashboard OpenRouter.',
          402: 'Saldo kredit OpenRouter Anda telah habis. Silakan lakukan top-up saldo (Credits) di dashboard OpenRouter.'
        };
        yield openRouterErrorMap[response.status] ??
          'Maaf, layanan Asisten AI via OpenRouter sedang mengalami kendala. Silakan coba beberapa saat lagi.';
        return;
      }

      if (!response.body) {
        yield 'Maaf, tidak ada respon data yang diterima dari server AI.';
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        if (abortSignal?.aborted) {
          await reader.cancel();
          break;
        }

        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith(':')) continue;

          if (trimmed === 'data: [DONE]') {
            return;
          }

          if (trimmed.startsWith('data: ')) {
            try {
              const jsonStr = trimmed.slice(6);
              const parsed = JSON.parse(jsonStr);
              const textChunk = parsed?.choices?.[0]?.delta?.content;
              if (textChunk) {
                yield textChunk;
              }
            } catch {
              // Ignore incomplete or non-JSON chunk in SSE stream
            }
          }
        }
      }

      if (buffer.trim().startsWith('data: ') && buffer.trim() !== 'data: [DONE]') {
        try {
          const parsed = JSON.parse(buffer.trim().slice(6));
          const textChunk = parsed?.choices?.[0]?.delta?.content;
          if (textChunk) {
            yield textChunk;
          }
        } catch {}
      }
    } catch (err: any) {
      if (abortSignal?.aborted) return;
      console.error('[AiProvider] OpenRouter fetch stream failed:', err);
      yield 'Maaf, layanan Asisten AI via OpenRouter sedang mengalami gangguan koneksi. Silakan periksa jaringan Anda atau coba beberapa saat lagi.';
    }
  }
}

export default AiProvider;
