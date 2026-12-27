import { env } from '@/config/env';

export function getSidecarBaseUrl(): string {
  return env.AUTO_DOC_SERVICE_URL.replace(/\/+$/, '');
}

export class SidecarJobStore<T extends { createdAt?: number }> {
  private readonly store = new Map<string, T>();

  constructor(
    private readonly ttlMs = 60 * 60 * 1000,
    private readonly maxEntries = 100,
    private readonly onEvict?: (id: string, meta: T) => void
  ) {}

  prune(): void {
    const cutoff = Date.now() - this.ttlMs;
    for (const [id, meta] of this.store.entries()) {
      if ((meta.createdAt ?? 0) < cutoff) {
        this.onEvict?.(id, meta);
        this.store.delete(id);
      }
    }
  }

  get(id: string): T | undefined {
    return this.store.get(id);
  }

  set(id: string, meta: T): void {
    this.prune();
    while (this.store.size >= this.maxEntries) {
      const oldest = this.store.entries().next().value;
      if (!oldest) break;
      const [oldestId, oldestMeta] = oldest;
      this.onEvict?.(oldestId, oldestMeta);
      this.store.delete(oldestId);
    }
    this.store.set(id, { ...meta, createdAt: meta.createdAt ?? Date.now() });
  }

  delete(id: string): void {
    this.store.delete(id);
  }

  entries(): IterableIterator<[string, T]> {
    return this.store.entries();
  }

  get size(): number {
    return this.store.size;
  }
}
