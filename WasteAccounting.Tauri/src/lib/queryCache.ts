interface CacheEntry<T> {
  data?: T;
  expiresAt: number;
  promise?: Promise<T>;
}

const store = new Map<string, CacheEntry<unknown>>();

const DEFAULT_TTL_MS = 12_000;

export function invalidateQueryCache(prefix?: string): void {
  if (!prefix) {
    store.clear();
    return;
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

export async function cachedQuery<T>(
  key: string,
  loader: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS,
): Promise<T> {
  const now = Date.now();
  const entry = store.get(key) as CacheEntry<T> | undefined;

  if (entry?.data !== undefined && entry.expiresAt > now) {
    return entry.data;
  }

  if (entry?.promise) {
    return entry.promise;
  }

  const promise = loader()
    .then((data) => {
      store.set(key, { data, expiresAt: Date.now() + ttlMs });
      return data;
    })
    .catch((error) => {
      store.delete(key);
      throw error;
    });

  store.set(key, { promise, expiresAt: 0 });
  return promise;
}
