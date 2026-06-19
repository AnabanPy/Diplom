import { useEffect, useRef, useState } from "react";

interface RefreshableState<T> {
  data: T | undefined;
  /** true only on the very first load (show skeleton) */
  loading: boolean;
  /** true when reloading with existing data visible */
  refreshing: boolean;
  error: Error | null;
}

interface RefreshableOptions {
  /** false — не грузить, пока вкладка не активна (экономия при предмонтировании) */
  enabled?: boolean;
}

export function useRefreshableData<T>(
  loader: () => Promise<T>,
  deps: readonly unknown[],
  options?: RefreshableOptions,
): RefreshableState<T> {
  const enabled = options?.enabled ?? true;
  const hasLoadedRef = useRef(false);
  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    let active = true;

    if (hasLoadedRef.current) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    void (async () => {
      try {
        const result = await loader();
        if (!active) return;
        setData(result);
        setError(null);
        hasLoadedRef.current = true;
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled]);

  return { data, loading, refreshing, error };
}
