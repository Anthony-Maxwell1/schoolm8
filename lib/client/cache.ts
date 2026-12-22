import { LRUCache } from "lru-cache";

type CacheEntry<T> = {
    value: T;
    updatedAt: number;
};

const memoryCache = new LRUCache<string, CacheEntry<unknown>>({
    max: 250,
    ttl: 1000 * 60 * 10, // 10 minutes
});

/**
 * Read a cached value synchronously from memory or localStorage (stale-while-revalidate).
 */
export function readClientCache<T>(key: string): T | null {
    const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
    if (mem) return mem.value;

    if (typeof window === "undefined") return null;
    try {
        const raw = window.localStorage.getItem(`sm8:cache:${key}`);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as CacheEntry<T>;
        if (!parsed || typeof parsed !== "object" || !("value" in parsed)) return null;
        memoryCache.set(key, parsed);
        return parsed.value;
    } catch {
        return null;
    }
}

/**
 * Write a value to the in-memory LRU cache and persist to localStorage when requested.
 */
export function writeClientCache<T>(key: string, value: T, persist = true): void {
    const entry: CacheEntry<T> = { value, updatedAt: Date.now() };
    memoryCache.set(key, entry);

    if (!persist || typeof window === "undefined") return;
    try {
        window.localStorage.setItem(`sm8:cache:${key}`, JSON.stringify(entry));
    } catch {
        // Ignore quota errors
    }
}

/**
 * Fetch with immediate stale cache emission followed by background refresh.
 */
export async function fetchWithRevalidate<T>(
    key: string,
    fetcher: () => Promise<T>,
    onData: (data: T, fromCache: boolean) => void,
    persist = true,
): Promise<T> {
    const cached = readClientCache<T>(key);
    if (cached !== null) {
        onData(cached, true);
    }

    const fresh = await fetcher();
    writeClientCache(key, fresh, persist);
    onData(fresh, false);
    return fresh;
}

