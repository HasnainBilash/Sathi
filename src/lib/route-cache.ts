/**
 * Tiny per-instance response cache for read-only API routes.
 *
 * The cache lives on globalThis so dev module reloads keep warm entries. It is
 * not a shared/CDN cache: responses are personalized (viewer, visibility, or
 * filtered feed), so callers must send `Cache-Control: private, no-store` and
 * include any authorization-relevant value in the key.
 */

type CacheEntry = { data: unknown; expires: number };

const globalForCache = globalThis as unknown as { sathiRouteCache?: Map<string, CacheEntry> };
const routeCache = globalForCache.sathiRouteCache ?? new Map<string, CacheEntry>();
globalForCache.sathiRouteCache = routeCache;

const MAX_ENTRIES = 100;

export function getCached<T>(key: string): T | undefined {
  const entry = routeCache.get(key);
  if (!entry) return undefined;
  if (entry.expires <= Date.now()) {
    routeCache.delete(key);
    return undefined;
  }
  return entry.data as T;
}

export function setCached<T>(key: string, ttlMs: number, data: T): void {
  if (routeCache.size >= MAX_ENTRIES) {
    const oldest = routeCache.keys().next().value;
    if (oldest) routeCache.delete(oldest);
  }
  routeCache.set(key, { data, expires: Date.now() + ttlMs });
}

export function invalidateCache(prefix: string): void {
  for (const key of routeCache.keys()) {
    if (key.startsWith(prefix)) routeCache.delete(key);
  }
}