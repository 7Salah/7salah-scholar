import { API_BASE, resolveApiUrl } from "./swrFetch";

/**
 * Safely resolves static public asset URLs across Vite dev ("/"),
 * GitHub Pages builds ("/7salah-scholar/"), and external API upload origins (VITE_API_BASE)
 * while keeping remote, blob, and data URLs intact.
 */
export function resolveAppAssetUrl(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^(https?:|blob:|data:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/api/")) return resolveApiUrl(trimmed);
  if (/^\/(?:7salah-scholar\/)?uploads\//i.test(trimmed)) {
    const cleanUploadPath = trimmed.replace(/^\/7salah-scholar/i, "");
    if (API_BASE) {
      return `${API_BASE}${cleanUploadPath}`;
    }
  }

  const base = import.meta.env.BASE_URL || "/";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const clean = trimmed.replace(/^\/+/, "").replace(/^7salah-scholar\/+/i, "");
  return `${normalizedBase}${clean}`;
}
