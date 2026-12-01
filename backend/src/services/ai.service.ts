import { prisma } from '@/config/database';
import { VERSION_STATUS } from '@/constants/status';
import { UserSession } from '@/middlewares/auth.middleware';
import { AppError } from '@/utils/app-error';
import { AiProvider } from '@/utils/ai-provider';
import { VectorStore } from '@/utils/vector-store';
import { AiQueryCache, AiCitationItem } from '@/utils/ai-cache';
import { AiAuditLogger } from '@/utils/ai-audit-logger';
import { AiIngestionQueue } from '@/utils/ai-queue';
import { AiIngestionHelper } from '@/helpers/ai-ingestion.helper';
import { AiRagHelper, KMS_SYSTEM_PROMPT } from '@/helpers/ai-rag.helper';
import { AiChatInput } from '@/validations/ai.validation';

export type SseFrameWriter = (payload: Record<string, unknown>) => void;

export class AiService {
  private static isBootstrapping = false;
  private static platformGuidesBootstrapped = false;
  private static warmupPromise: Promise<void> | null = null;

  /**
   * Triggers non-blocking background indexing of platform guides and active PUBLISHED versions.
   */
  static warmupVectorStore(): Promise<void> {
    if (this.warmupPromise) return this.warmupPromise;

    this.warmupPromise = (async () => {
      if (!this.platformGuidesBootstrapped) {
        this.platformGuidesBootstrapped = true;
        try {
          await AiIngestionHelper.indexPlatformGuides();
        } catch (err) {
          console.warn('[AiService] Failed to index platform guides:', err);
        }
      }
      await this.ensureVectorStoreBootstrapped();
    })();

    return this.warmupPromise;
  }

  /**
   * Ensures LanceDB is hydrated with active PUBLISHED versions and platform guides if brand new.
   */
  private static async ensureVectorStoreBootstrapped(): Promise<void> {
    if (this.isBootstrapping) return;
    this.isBootstrapping = true;

    try {
      const exists = await VectorStore.hasKnowledgeTable();
      if (!exists) {
        await AiIngestionHelper.indexPlatformGuides();
      }

      const publishedVersions = await prisma.application_versions.findMany({
        where: { status: VERSION_STATUS.PUBLISHED, is_active: true },
        select: { id: true, application_id: true }
      });

      for (const v of publishedVersions) {
        try {
          if (exists) {
            const existingChunks = await VectorStore.getChunksByAppId(v.application_id, 1);
            if (existingChunks.length > 0) continue;
          }
          await AiIngestionHelper.indexPublishedVersion(v.id);
        } catch (indexErr) {
          console.warn(`[AiService] Failed to bootstrap published version ${v.id}:`, indexErr);
        }
      }
    } catch (err) {
      console.warn('[AiService] Initial vector store bootstrap warning:', err);
    } finally {
      this.isBootstrapping = false;
    }
  }

  /**
   * Executes the full RAG pipeline and writes SSE frames (`sources`, `chunk`, `done`, `error`).
   */
  static async streamChatResponse(
    user: UserSession,
    input: AiChatInput,
    writeFrame: SseFrameWriter,
    abortSignal?: AbortSignal
  ): Promise<void> {
    const startTime = Date.now();
    const userMessage = input.message.trim();
    const history = input.history || [];

    // 0. Handle simple conversational pleasantries (greetings, thanks, identity)
    const conversationalReply = AiRagHelper.detectSimpleConversation(userMessage);
    if (conversationalReply) {
      writeFrame({ type: 'sources', citations: [] });
      writeFrame({ type: 'chunk', text: conversationalReply });
      writeFrame({ type: 'done', used_indices: [], cached: false });

      AiAuditLogger.log({
        user_id: user.userId,
        query: userMessage,
        status: 'ANSWERED',
        top_score: 1.0,
        citations_count: 0,
        cached: false,
        latency_ms: Date.now() - startTime
      });
      return;
    }

    // 0a. Check if the user query is asking about a specific accessible application
    const initialMatchedApp = await AiRagHelper.findMatchingAccessibleApp(userMessage, user);

    // 0b. Handle direct inquiries about accessible / assigned applications (only if NOT asking about a specific app)
    if (!initialMatchedApp && AiRagHelper.isUserApplicationsInquiry(userMessage)) {
      const appContext = await AiRagHelper.getUserApplicationContext(user);
      const appListReply = AiRagHelper.buildUserApplicationsResponse(appContext, user);

      writeFrame({ type: 'sources', citations: [] });
      writeFrame({ type: 'chunk', text: appListReply });
      writeFrame({ type: 'done', used_indices: [], cached: false });

      AiAuditLogger.log({
        user_id: user.userId,
        query: userMessage,
        status: 'ANSWERED',
        top_score: 1.0,
        citations_count: 0,
        cached: false,
        latency_ms: Date.now() - startTime
      });
      return;
    }

    // Ensure background warmup has been kicked off without blocking the chat stream
    void this.warmupVectorStore();

    try {
      // 1. Resolve RBAC-scoped application IDs
      const allowedAppIds = await AiRagHelper.resolveAllowedApplicationIds(user);

      // 2. Rewrite short follow-up queries using last conversation turn
      const enrichedQuery = AiRagHelper.rewriteFollowUpQuery(userMessage, history);
      const isRbacInquiry = AiRagHelper.isRbacOrPermissionInquiry(enrichedQuery);

      // 4. Check RBAC-scoped LRU cache (bypassed for live RBAC queries so DB role changes reflect immediately)
      const cacheKey = AiQueryCache.buildKey(enrichedQuery, allowedAppIds, user.roleCode);
      const cachedHit = isRbacInquiry ? null : AiQueryCache.get(cacheKey);

      if (cachedHit) {
        writeFrame({ type: 'sources', citations: cachedHit.citations });
        writeFrame({ type: 'chunk', text: cachedHit.answer });
        const usedIndices = AiRagHelper.extractUsedCitationIndices(
          cachedHit.answer,
          cachedHit.citations
        );
        writeFrame({ type: 'done', used_indices: usedIndices, cached: true });

        AiAuditLogger.log({
          user_id: user.userId,
          query: userMessage,
          status: 'ANSWERED',
          top_score: cachedHit.topScore,
          citations_count: cachedHit.citations.length,
          cached: true,
          latency_ms: Date.now() - startTime
        });
        return;
      }

      // 5. Generate query embedding & search LanceDB with RBAC filter
      const queryVector = await AiProvider.embedQuery(enrichedQuery);
      const rawCandidates = await VectorStore.searchSimilar(
        queryVector,
        allowedAppIds,
        5
      );

      // Hybrid Retrieval: If user mentions a specific accessible application by name, inject its top chunks directly
      const matchedApp =
        initialMatchedApp || (await AiRagHelper.findMatchingAccessibleApp(enrichedQuery, user));

      const candidateMap = new Map<string, typeof rawCandidates[0]>();

      if (matchedApp) {
        // App-specific mode: prioritize documentation of the target application (up to 10 chunks)
        const appChunks = await VectorStore.getChunksByAppId(matchedApp.id, 10);
        for (const ac of appChunks) {
          candidateMap.set(ac.id, ac);
        }
      } else {
        // Platform guide mode: merge high-precision matched platform guides only when not querying a specific app
        const platformGuideChunks = AiRagHelper.findRelevantPlatformGuides(
          enrichedQuery,
          user.roleCode
        );
        for (const guideChunk of platformGuideChunks) {
          candidateMap.set(guideChunk.id, guideChunk);
        }
      }

      // Dynamic Live RBAC Context: Inject latest database roles & permissions when asking about authorization
      if (isRbacInquiry) {
        const liveRbacChunk = await AiRagHelper.getLiveRbacContext(user);
        if (liveRbacChunk) {
          candidateMap.set(liveRbacChunk.id, liveRbacChunk);
        }
      }

      for (const rawChunk of rawCandidates) {
        if (!candidateMap.has(rawChunk.id)) {
          candidateMap.set(rawChunk.id, rawChunk);
        }
      }

      const mergedCandidates = Array.from(candidateMap.values());
      mergedCandidates.sort((a, b) => b.score - a.score);

      const topScore = mergedCandidates.length > 0 ? mergedCandidates[0].score : 0;
      const threshold = AiRagHelper.getSimilarityThreshold();
      const relevantChunks = mergedCandidates.filter((c) => c.score >= threshold);

      // 6. Layer 1 Guardrail: Similarity Score Gate
      if (relevantChunks.length === 0) {
        const appContext = await AiRagHelper.getUserApplicationContext(user);
        const fallbackMsg = await AiRagHelper.buildFallbackNoMatchResponse(
          appContext,
          user,
          userMessage
        );
        writeFrame({ type: 'sources', citations: [] });
        writeFrame({ type: 'chunk', text: fallbackMsg });
        writeFrame({ type: 'done', used_indices: [] });

        AiAuditLogger.log({
          user_id: user.userId,
          query: userMessage,
          status: topScore >= 0.3 ? 'KNOWLEDGE_GAP' : 'BLOCKED_OOT',
          top_score: topScore,
          citations_count: 0,
          cached: false,
          latency_ms: Date.now() - startTime
        });
        return;
      }

      // 7. Deduplicate sources & assign [1], [2] indices
      const {
        citations,
        formattedContext,
        fallbackSummary,
        appIdsInvolved
      } = AiRagHelper.deduplicateAndIndexSources(relevantChunks, user.roleCode);

      // Emit citations immediately so Frontend can render source pills right away
      writeFrame({ type: 'sources', citations });

      // 8. Layer 2 & 3 Guardrails: Build XML-sandboxed prompt & stream LLM response
      const sandboxedPrompt = AiRagHelper.buildSandboxedPrompt(
        formattedContext,
        history,
        userMessage,
        user
      );

      let accumulatedAnswer = '';
      const tokenStream = AiProvider.streamChat(
        KMS_SYSTEM_PROMPT,
        sandboxedPrompt,
        fallbackSummary,
        abortSignal
      );

      for await (const textChunk of tokenStream) {
        if (abortSignal?.aborted) {
          break;
        }
        accumulatedAnswer += textChunk;
        writeFrame({ type: 'chunk', text: textChunk });
      }

      if (!abortSignal?.aborted && accumulatedAnswer.trim().length > 0) {
        const usedIndices = AiRagHelper.extractUsedCitationIndices(
          accumulatedAnswer,
          citations
        );
        const filteredCitations: AiCitationItem[] = citations.filter((c) =>
          usedIndices.includes(c.index)
        );

        const isProviderError =
          /kendala koneksi|mengalami kendala|gangguan koneksi|tidak valid|telah habis|belum dikonfigurasi|tidak ada respon data/i.test(
            accumulatedAnswer
          );
        if (!isRbacInquiry && !isProviderError) {
          AiQueryCache.set(cacheKey, {
            answer: accumulatedAnswer,
            citations: filteredCitations.length > 0 ? filteredCitations : citations,
            topScore,
            appIdsInvolved
          });
        }

        writeFrame({
          type: 'done',
          used_indices: usedIndices,
          cached: false
        });

        AiAuditLogger.log({
          user_id: user.userId,
          query: userMessage,
          status: 'ANSWERED',
          top_score: topScore,
          citations_count: citations.length,
          cached: false,
          latency_ms: Date.now() - startTime
        });
      }
    } catch (err: any) {
      console.error('[AiService] Error during chat streaming:', err);
      writeFrame({
        type: 'error',
        message:
          'Layanan AI sedang sibuk atau mengalami gangguan koneksi. Silakan coba beberapa saat lagi.'
      });

      AiAuditLogger.log({
        user_id: user.userId,
        query: userMessage,
        status: 'ERROR',
        top_score: 0,
        citations_count: 0,
        cached: false,
        latency_ms: Date.now() - startTime,
        error_message: err?.message || 'Unknown error'
      });
    }
  }

  /**
   * Enqueues all active PUBLISHED versions across the system for vector indexing,
   * and synchronizes official platform guides into LanceDB.
   */
  static async reindexAllPublished() {
    await AiIngestionHelper.indexPlatformGuides();
    const queueResult = await AiIngestionQueue.enqueuePublishedVersions();
    return {
      ...queueResult,
      platform_guides_reindexed: true,
      queue_status: AiIngestionQueue.getStatus()
    };
  }

  /**
   * Enqueues a specific application's active PUBLISHED version for vector indexing.
   */
  static async reindexApplication(appId: string) {
    const app = await prisma.applications.findUnique({
      where: { id: appId },
      select: { id: true, application_name: true }
    });

    if (!app) {
      throw AppError.notFound('APPLICATION_NOT_FOUND', 'Aplikasi tidak ditemukan.');
    }

    const activePublished = await prisma.application_versions.findFirst({
      where: {
        application_id: appId,
        status: VERSION_STATUS.PUBLISHED,
        is_active: true
      },
      select: { id: true, version_number: true }
    });

    if (!activePublished) {
      throw AppError.unprocessable(
        'NO_PUBLISHED_VERSION',
        `Aplikasi '${app.application_name}' belum memiliki versi berstatus PUBLISHED yang aktif untuk di-index ke AI.`
      );
    }

    const enqueued = AiIngestionQueue.enqueueVersion(activePublished.id);

    return {
      application_id: app.id,
      application_name: app.application_name,
      version_id: activePublished.id,
      version_number: activePublished.version_number,
      enqueued,
      queue_status: AiIngestionQueue.getStatus()
    };
  }
}

export default AiService;
