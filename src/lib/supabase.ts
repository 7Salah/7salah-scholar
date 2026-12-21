import { createClient, type SupabaseClient } from "@supabase/supabase-js";

declare global {
  interface Window {
    SUPA?: {
      url?: string;
      key?: string;
      bad?: string;
    };
  }
}

export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

function decodeJwtPayloadRole(token: string): string {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return "";
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json =
      typeof atob === "function"
        ? atob(base64)
        : Buffer.from(base64, "base64").toString("utf8");
    const parsed = JSON.parse(json) as { role?: unknown };
    return typeof parsed.role === "string" ? parsed.role.toLowerCase() : "";
  } catch {
    return "";
  }
}

/**
 * Ensures ONLY a public/publishable Supabase key can ever be initialized in browser code.
 * Rejects service_role JWTs and sb_secret_ keys unconditionally.
 */
export function isSafePublishableSupabaseKey(rawKey: string): boolean {
  const key = rawKey.trim();
  if (!key) return false;
  if (/^sb_secret_/i.test(key) || /service_role/i.test(key)) {
    return false;
  }
  if (key.startsWith("sb_publishable_")) {
    return key.length >= 20;
  }
  if (key.startsWith("eyJ")) {
    const role = decodeJwtPayloadRole(key);
    if (role === "service_role" || role === "supabase_admin") {
      return false;
    }
    return key.split(".").length === 3;
  }
  return false;
}

export function normalizeSupabaseUrl(rawUrl: string): string {
  const cleaned = String(rawUrl || "").trim().replace(/^[\s"'`]+|[\s"'`,;/]+$/g, "");
  if (!cleaned) return "";
  const match = cleaned.match(/^(https:\/\/[a-z0-9-]+\.supabase\.(?:co|in))(?:\/.*)?$/i);
  return match ? match[1] : "";
}

export function resolveSupabasePublicConfig(): SupabasePublicConfig | null {
  // Primary config source: Vite env vars, read with direct member access so
  // Vite statically replaces them at dev/build time (optional chaining here
  // silently disables that replacement). window.SUPA below is a last-resort
  // fallback only, for legacy pages that define it before the bundle loads.
  let envUrl = "";
  let envKey = "";
  try {
    envUrl = String(import.meta.env.VITE_SUPABASE_URL || "");
    envKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || "");
  } catch {
    // Ignore outside Vite runtime
  }

  const winUrl = typeof window !== "undefined" ? String(window.SUPA?.url || "") : "";
  const winKey = typeof window !== "undefined" ? String(window.SUPA?.key || "") : "";

  const url = normalizeSupabaseUrl(envUrl) || normalizeSupabaseUrl(winUrl);
  const rawKey = (envKey.trim() || winKey.trim()).replace(/^[\s"'`]+|[\s"'`,;]+$/g, "");

  if (!url || !isSafePublishableSupabaseKey(rawKey)) {
    return null;
  }

  return { url, anonKey: rawKey };
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigSig = "";

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = resolveSupabasePublicConfig();
  if (!cfg) return null;

  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedConfigSig === sig) {
    return cachedClient;
  }

  cachedConfigSig = sig;
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "7s_supa_auth"
    },
    realtime: {
      params: {
        eventsPerSecond: 10
      }
    }
  });

  return cachedClient;
}
