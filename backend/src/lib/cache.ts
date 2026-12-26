import type { PrismaClient } from "@prisma/client";

interface CacheEntry<T = unknown> {
  value: T;
  freshUntil: number;
}

const DEFAULT_TTL_MS = 3 * 60 * 1000; // 3 minutes fresh, then stale-while-revalidate

export class StoreCache {
  private store = new Map<string, CacheEntry>();
  private inflight = new Map<string, Promise<unknown>>();

  async getOrLoad<T>(
    key: string,
    loader: () => Promise<T>,
    ttlMs: number = DEFAULT_TTL_MS
  ): Promise<T> {
    const now = Date.now();
    const hit = this.store.get(key);

    if (hit && hit.freshUntil > now) {
      return hit.value as T;
    }

    // Stale-while-revalidate: serve existing value immediately while refreshing in background
    if (hit) {
      if (!this.inflight.has(key)) {
        void this.refreshInBackground(key, loader, ttlMs).catch(() => {});
      }
      return hit.value as T;
    }

    return this.refreshInBackground(key, loader, ttlMs);
  }

  private refreshInBackground<T>(
    key: string,
    loader: () => Promise<T>,
    ttlMs: number
  ): Promise<T> {
    const existing = this.inflight.get(key);
    if (existing) {
      return existing as Promise<T>;
    }

    const promise = loader()
      .then((value) => {
        this.store.set(key, { value, freshUntil: Date.now() + ttlMs });
        this.inflight.delete(key);
        return value;
      })
      .catch((err) => {
        this.inflight.delete(key);
        throw err;
      });

    this.inflight.set(key, promise);
    return promise;
  }

  invalidatePrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
    for (const key of this.inflight.keys()) {
      if (key.startsWith(prefix)) {
        this.inflight.delete(key);
      }
    }
  }
}

const cacheByDb = new WeakMap<object, StoreCache>();

export function getStoreCache(db: PrismaClient): StoreCache {
  let cache = cacheByDb.get(db);
  if (!cache) {
    cache = new StoreCache();
    cacheByDb.set(db, cache);
  }
  return cache;
}
