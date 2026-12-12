import { useCallback, useEffect, useRef, useState } from "react";

const MEMORY_CACHE = new Map<string, { data: unknown; updatedAt: number }>();
const STORAGE_PREFIX = "7s_swr_";
export const DEFAULT_FETCH_TIMEOUT_MS = 8000;

export function readSwrCache<T>(key: string): T | null {
  const mem = MEMORY_CACHE.get(key);
  if (mem) return mem.data as T;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data?: T; updatedAt?: number };
    if (parsed && "data" in parsed && parsed.data !== undefined) {
      MEMORY_CACHE.set(key, {
        data: parsed.data,
        updatedAt: Number(parsed.updatedAt) || Date.now()
      });
      return parsed.data;
    }
  } catch {
    // Ignore malformed cache entries
  }
  return null;
}

export function writeSwrCache<T>(key: string, data: T): void {
  const entry = { data, updatedAt: Date.now() };
  MEMORY_CACHE.set(key, entry);
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(entry);
    if (serialized.length <= 450_000) {
      window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, serialized);
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init?.signal;
  if (externalSignal?.aborted) {
    controller.abort();
  } else if (externalSignal) {
    externalSignal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  let timer: number | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      controller.abort();
      reject(new Error("Request timed out"));
    }, timeoutMs);
  });

  try {
    return await Promise.race([
      fetch(input, { ...init, signal: controller.signal }),
      timeoutPromise
    ]);
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

export async function fetchJsonWithTimeout<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS
): Promise<T> {
  const res = await fetchWithTimeout(input, init, timeoutMs);
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    const trimmed = text.trim();
    if (trimmed.startsWith("<")) {
      throw new Error(res.ok ? "Unexpected HTML response" : `HTTP ${res.status}`);
    }
    try {
      parsed = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      throw new Error(res.ok ? "Invalid JSON response" : `HTTP ${res.status}`);
    }
  }
  if (!res.ok) {
    const msg =
      (parsed && (parsed.error || parsed.message)) || `HTTP ${res.status}`;
    throw new Error(String(msg));
  }
  return parsed as T;
}

export interface UseSwrResult<T> {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  staleError: string | null;
  retry: () => void;
  setData: (next: T | ((prev: T | null) => T)) => void;
}

export function useSwrResource<T>(
  cacheKey: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  options?: { enabled?: boolean; timeoutMs?: number }
): UseSwrResult<T> {
  const enabled = options?.enabled ?? true;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;

  const [data, setDataState] = useState<T | null>(() => readSwrCache<T>(cacheKey));
  const [loading, setLoading] = useState<boolean>(() => enabled && readSwrCache<T>(cacheKey) === null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [staleError, setStaleError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const setData = useCallback(
    (next: T | ((prev: T | null) => T)) => {
      setDataState((prev) => {
        const resolved = typeof next === "function" ? (next as (p: T | null) => T)(prev) : next;
        writeSwrCache(cacheKey, resolved);
        return resolved;
      });
    },
    [cacheKey]
  );

  useEffect(() => {
    const cached = readSwrCache<T>(cacheKey);
    if (cached !== null) {
      setDataState(cached);
      setLoading(false);
    }
    if (!enabled) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      controller.abort();
    }, timeoutMs);
    let raceTimer: number | undefined;

    if (cached !== null) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    setStaleError(null);

    Promise.race([
      fetcherRef.current(controller.signal),
      new Promise<never>((_, reject) => {
        raceTimer = window.setTimeout(() => reject(new Error("Request timed out")), timeoutMs);
      })
    ])
      .then((fresh) => {
        if (cancelled) return;
        writeSwrCache(cacheKey, fresh);
        setDataState(fresh);
        setError(null);
        setStaleError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          err instanceof Error && err.message
            ? err.message
            : "Failed to load data";
        if (cached === null) {
          setError(msg);
        } else {
          setStaleError(msg);
        }
      })
      .finally(() => {
        window.clearTimeout(timer);
        if (raceTimer !== undefined) window.clearTimeout(raceTimer);
        if (cancelled) return;
        setLoading(false);
        setRefreshing(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (raceTimer !== undefined) window.clearTimeout(raceTimer);
      controller.abort();
    };
  }, [cacheKey, enabled, timeoutMs, reloadTick]);

  const retry = useCallback(() => {
    setReloadTick((n) => n + 1);
  }, []);

  return { data, loading, refreshing, error, staleError, retry, setData };
}
