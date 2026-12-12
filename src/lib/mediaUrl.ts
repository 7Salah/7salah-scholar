/**
 * Safely resolves static public asset URLs across Vite dev ("/") and
 * GitHub Pages builds ("/7salah-scholar/") while keeping remote, blob, data,
 * and server API upload URLs intact.
 */
export function resolveAppAssetUrl(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^(https?:|blob:|data:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/api/")) return trimmed;

  const base = import.meta.env.BASE_URL || "/";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const clean = trimmed.replace(/^\/+/, "").replace(/^7salah-scholar\/+/i, "");
  return `${normalizedBase}${clean}`;
}
