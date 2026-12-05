import { BriefLanguage } from "./types";

export function formatViewCount(count: number | undefined, lang: BriefLanguage): string {
  const n = typeof count === "number" && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  if (lang === "ar") {
    if (n >= 1_000_000_000) {
      const val = (n / 1_000_000_000).toFixed(n >= 10_000_000_000 ? 0 : 1).replace(/\.0$/, "");
      return `${val} مليار مشاهدة`;
    }
    if (n >= 1_000_000) {
      const val = (n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, "");
      return `${val} مليون مشاهدة`;
    }
    if (n >= 1_000) {
      const val = (n / 1_000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, "");
      return `${val} ألف مشاهدة`;
    }
    return `${n} مشاهدة`;
  }

  try {
    const compact = new Intl.NumberFormat("en", {
      notation: "compact",
      maximumFractionDigits: 1
    }).format(n);
    return n === 1 ? "1 view" : `${compact} views`;
  } catch {
    return `${n} views`;
  }
}

export function formatRelativeAge(
  publishedAt: string | undefined,
  lang: BriefLanguage,
  nowMs: number = Date.now()
): string {
  if (!publishedAt) return "";
  const ts = Date.parse(publishedAt);
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));

  const units: { unit: Intl.RelativeTimeFormatUnit; seconds: number }[] = [
    { unit: "year", seconds: 365 * 24 * 3600 },
    { unit: "month", seconds: 30 * 24 * 3600 },
    { unit: "week", seconds: 7 * 24 * 3600 },
    { unit: "day", seconds: 24 * 3600 },
    { unit: "hour", seconds: 3600 },
    { unit: "minute", seconds: 60 }
  ];

  for (const u of units) {
    const count = Math.floor(diffSec / u.seconds);
    if (count >= 1) {
      try {
        const rtf = new Intl.RelativeTimeFormat(lang === "ar" ? "ar" : "en", {
          numeric: "always"
        });
        return rtf.format(-count, u.unit);
      } catch {
        return lang === "ar" ? `منذ ${count}` : `${count} ${u.unit}(s) ago`;
      }
    }
  }
  return lang === "ar" ? "الآن" : "just now";
}

export function extractYouTubeVideoId(url: string, explicitId?: string): string {
  if (explicitId && /^[A-Za-z0-9_-]{6,20}$/.test(explicitId)) {
    return explicitId;
  }
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      const seg = parsed.pathname.replace(/^\/+/, "").split("/")[0];
      if (/^[A-Za-z0-9_-]{6,20}$/.test(seg)) return seg;
    }
    const v = parsed.searchParams.get("v") || "";
    if (/^[A-Za-z0-9_-]{6,20}$/.test(v)) return v;
  } catch {
    // ignore invalid URL
  }
  return "";
}
