import { useSyncExternalStore } from "react";
import type { BriefLanguage } from "../research/types";

export type AppLanguage = "ar" | "en" | "fr";

export const LANGUAGE_STORAGE_KEY = "7s_lang";

function readInitialLanguage(): AppLanguage {
  if (typeof window === "undefined") return "ar";
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === "ar" || saved === "en" || saved === "fr") {
      return saved;
    }
  } catch {
    // Ignore storage read failures
  }
  // Arabic RTL is the platform default; never override with navigator.language auto-detection
  return "ar";
}

let currentLanguage: AppLanguage = readInitialLanguage();
const listeners = new Set<() => void>();

export function syncHtmlLanguage(lang: AppLanguage): void {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.lang = lang;
  html.dir = lang === "ar" ? "rtl" : "ltr";
  html.setAttribute("translate", "no");
}

// Synchronize immediately on module initialization
syncHtmlLanguage(currentLanguage);

export function getAppLanguage(): AppLanguage {
  return currentLanguage;
}

export function setAppLanguage(next: AppLanguage): void {
  if (next !== "ar" && next !== "en" && next !== "fr") return;
  currentLanguage = next;
  syncHtmlLanguage(next);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota errors
    }
  }
  listeners.forEach((listener) => listener());
}

export function subscribeAppLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAppLanguage(): readonly [AppLanguage, (next: AppLanguage) => void] {
  const lang = useSyncExternalStore(
    subscribeAppLanguage,
    getAppLanguage,
    () => "ar" as AppLanguage
  );
  return [lang, setAppLanguage] as const;
}

export function toBriefLanguage(lang: AppLanguage): BriefLanguage {
  return lang === "en" ? "en" : "ar";
}
