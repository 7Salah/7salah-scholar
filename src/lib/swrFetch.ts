import { useCallback, useEffect, useRef, useState } from "react";

const MEMORY_CACHE = new Map<string, { data: unknown; updatedAt: number }>();
const STORAGE_PREFIX = "7s_swr_";
export const DEFAULT_FETCH_TIMEOUT_MS = 8000;

export const API_BASE = (() => {
  try {
    const raw = import.meta.env.VITE_API_BASE || "";
    return String(raw).trim().replace(/\/+$/, "");
  } catch {
    return "";
  }
})();

export const REELS_ENABLED = (() => {
  try {
    const raw = import.meta.env.VITE_REELS_ENABLED || "";
    return String(raw).trim().toLowerCase() === "true";
  } catch {
    return false;
  }
})();

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  return API_BASE && path.startsWith("/") ? `${API_BASE}${path}` : path;
}

export function isStaticHostingEnv(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname || "";
  return (
    window.location.protocol === "file:" ||
    /\.github\.io$/i.test(host) ||
    /\.pages\.dev$/i.test(host) ||
    /\.netlify\.app$/i.test(host) ||
    /\.workers\.dev$/i.test(host) ||
    /\.vercel\.app$/i.test(host)
  );
}

export function hasConfiguredApiBackend(): boolean {
  return Boolean(API_BASE) || !isStaticHostingEnv();
}

export class ApiHttpError extends Error {
  status?: number;
  code?: string;
  isHtmlFallback?: boolean;

  constructor(
    message: string,
    status?: number,
    code?: string,
    isHtmlFallback = false
  ) {
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
    this.code = code;
    this.isHtmlFallback = isHtmlFallback;
  }
}

export function formatApiDiagnostic(
  err: unknown,
  lang: "ar" | "en" | "fr" = "ar",
  fallbackMessage?: string
): string {
  const anyErr = err as {
    message?: string;
    status?: number;
    code?: string;
    isHtmlFallback?: boolean;
  } | null;
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof anyErr?.message === "string"
        ? anyErr.message
        : "";
  const status = typeof anyErr?.status === "number" ? anyErr.status : undefined;
  const code = typeof anyErr?.code === "string" ? anyErr.code : undefined;

  const looksLikeMissingStaticApi =
    !API_BASE &&
    isStaticHostingEnv() &&
    (Boolean(anyErr?.isHtmlFallback) ||
      code === "STATIC_NO_API_BASE" ||
      code === "STATIC_HTML_RESPONSE" ||
      code === "INVALID_JSON_RESPONSE" ||
      status === 404 ||
      status === 405 ||
      /Unexpected HTML response|HTTP 404|HTTP 405/i.test(rawMessage));

  if (looksLikeMissingStaticApi) {
    const tag = status ? `HTTP ${status}` : "STATIC_NO_API_BASE";
    if (lang === "ar") {
      return `هذه النسخة الساكنة غير مرتبطة بعنوان خادم خلفي (VITE_API_BASE غير مضبوط، ${tag}).`;
    }
    if (lang === "fr") {
      return `Ce déploiement statique n'est pas relié à un serveur API (VITE_API_BASE manquant, ${tag}).`;
    }
    return `Static deployment has no backend API URL configured (VITE_API_BASE unset, ${tag}).`;
  }

  if (/Request timed out|TIMEOUT/i.test(rawMessage) || status === 408 || code === "TIMEOUT") {
    if (lang === "ar") {
      return status ? `انتهت مهلة الاتصال بالخادم (HTTP ${status}).` : "انتهت مهلة الاتصال بالخادم.";
    }
    if (lang === "fr") {
      return status ? `Délai de connexion au serveur dépassé (HTTP ${status}).` : "Délai de connexion au serveur dépassé.";
    }
    return status ? `Server request timed out (HTTP ${status}).` : "Server request timed out.";
  }

  if (status && rawMessage && !rawMessage.includes(String(status))) {
    return `${rawMessage} (HTTP ${status}${code ? ` · ${code}` : ""})`;
  }
  if (rawMessage) {
    return code && !rawMessage.includes(code) ? `${rawMessage} (${code})` : rawMessage;
  }
  return (
    fallbackMessage ||
    (lang === "ar"
      ? "تعذّر الاتصال بالخادم."
      : lang === "fr"
        ? "Impossible de joindre le serveur."
        : "Could not reach the server.")
  );
}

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
  const target =
    typeof input === "string" && input.startsWith("/api/")
      ? resolveApiUrl(input)
      : input;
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
      reject(new ApiHttpError("Request timed out", 408, "TIMEOUT"));
    }, timeoutMs);
  });

  try {
    return await Promise.race([
      fetch(target, { ...init, signal: controller.signal }),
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
      throw new ApiHttpError(
        res.ok ? "Unexpected HTML response" : `HTTP ${res.status}`,
        res.status,
        "STATIC_HTML_RESPONSE",
        true
      );
    }
    try {
      parsed = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      throw new ApiHttpError(
        res.ok ? "Invalid JSON response" : `HTTP ${res.status}`,
        res.status,
        "INVALID_JSON_RESPONSE"
      );
    }
  }
  if (!res.ok) {
    const msg =
      (parsed && (parsed.error || parsed.message)) || `HTTP ${res.status}`;
    const code =
      typeof parsed?.code === "string" ? parsed.code : `HTTP_${res.status}`;
    throw new ApiHttpError(String(msg), res.status, code);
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
        raceTimer = window.setTimeout(
          () => reject(new ApiHttpError("Request timed out", 408, "TIMEOUT")),
          timeoutMs
        );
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
