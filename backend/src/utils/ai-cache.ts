import crypto from 'crypto';

export interface AiCitationItem {
  index: number;
  reference_type: 'SECTION' | 'DOCUMENT' | 'PLATFORM_GUIDE';
  project_id: string;
  application_id: string;
  application_name: string;
  version_id: string;
  version_number: string;
  section_tab: string;
  document_id: string | null;
  label: string;
  target_route?: string;
}

export interface CachedAiResponse {
  answer: string;
  citations: AiCitationItem[];
  topScore: number;
  appIdsInvolved: string[];
  expiresAt: number;
}

export class AiQueryCache {
  private static cache = new Map<string, CachedAiResponse>();
  private static readonly MAX_ENTRIES = 200;
  private static readonly TTL_MS = 15 * 60 * 1000; // 15 minutes

  static buildKey(query: string, allowedAppIds: string[] | 'ALL', roleCode = 'UNKNOWN'): string {
    const normalizedQuery = query
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const scopeSignature =
      allowedAppIds === 'ALL'
        ? `ROLE:${roleCode}|SCOPE:ALL`
        : `ROLE:${roleCode}|SCOPE:${[...allowedAppIds].sort().join(',')}`;

    return crypto
      .createHash('sha256')
      .update(`${normalizedQuery}||${scopeSignature}`)
      .digest('hex');
  }

  static get(key: string): CachedAiResponse | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    // Refresh LRU order
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry;
  }

  static set(
    key: string,
    payload: Omit<CachedAiResponse, 'expiresAt'>
  ): void {
    if (this.cache.size >= this.MAX_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, {
      ...payload,
      expiresAt: Date.now() + this.TTL_MS
    });
  }

  static invalidateByAppId(appId: string): void {
    for (const [key, value] of this.cache.entries()) {
      if (value.appIdsInvolved.includes(appId)) {
        this.cache.delete(key);
      }
    }
  }

  static clearAll(): void {
    this.cache.clear();
  }
}

export default AiQueryCache;
