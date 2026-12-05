import {
  communityCategoryLabel,
  credibilityDisplay,
  getStrings,
  levelLabel,
  realityVerdictDisplay,
  strengthDisplay,
  timeWindowLabel
} from "./i18n";
import { BriefLanguage, HistoryEntry, ResearchBrief } from "./types";

const HISTORY_STORAGE_KEY = "7salah_research_history_v1";
const MAX_HISTORY_ENTRIES = 30;

export function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function trimQuoteWords(quote: string, maxWords = 14): { text: string; truncated: boolean } {
  const clean = String(quote || "").replace(/^["'«»“”]+|["'«»“”]+$/g, "").trim();
  if (!clean) return { text: "", truncated: false };
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return { text: clean, truncated: false };
  return { text: words.slice(0, maxWords).join(" "), truncated: true };
}

export function clampSummaryLines(summary: string, maxLines = 5): string {
  const lines = String(summary || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length <= maxLines) return lines.join("\n");
  return lines.slice(0, maxLines).join("\n");
}

/**
 * Defensive quality verification before rendering any brief:
 * - Removes any academic finding with zero valid HTTP(S) source links
 * - Enforces <15-word quotes on community items
 * - Ensures summary stays within 5 lines max
 */
export function validateBriefQuality(brief: ResearchBrief): ResearchBrief {
  let removedUnlinked = brief.qualityReport?.removedUnlinkedFindingsCount ?? 0;
  let truncatedQuotes = brief.qualityReport?.truncatedQuotesCount ?? 0;

  const themes = (brief.themes || [])
    .map((th) => {
      const validFindings = (th.findings || []).filter((f) => {
        const validSources = (f.sources || []).filter((s) => isValidHttpUrl(s.url));
        if (validSources.length === 0) {
          removedUnlinked++;
          return false;
        }
        return true;
      });
      if (!validFindings.length) return null;
      return { ...th, findings: validFindings };
    })
    .filter((th): th is NonNullable<typeof th> => Boolean(th));

  const communityThemes = (brief.community?.themes || [])
    .map((ct) => {
      const items = (ct.items || [])
        .filter((item) => isValidHttpUrl(item.url))
        .map((item) => {
          const checked = trimQuoteWords(item.quote, 14);
          if (checked.truncated) truncatedQuotes++;
          return { ...item, quote: checked.text };
        });
      if (!items.length) return null;
      return { ...ct, items };
    })
    .filter((ct): ct is NonNullable<typeof ct> => Boolean(ct));

  const sources = (brief.sources || []).filter((s) => isValidHttpUrl(s.url));

  return {
    ...brief,
    summary: clampSummaryLines(brief.summary, 5),
    themes,
    sources,
    community: {
      ...brief.community,
      themes: communityThemes
    },
    qualityReport: {
      removedUnlinkedFindingsCount: removedUnlinked,
      truncatedQuotesCount: truncatedQuotes
    }
  };
}

export function briefToPlainText(brief: ResearchBrief, langOverride?: BriefLanguage): string {
  const lang = langOverride || brief.language;
  const t = getStrings(lang);
  const lines: string[] = [];

  lines.push(`7Salah — ${brief.topic}`);
  lines.push(
    `${t.timeWindowLabel}: ${timeWindowLabel(brief.timeWindow, lang)} | ${t.levelLabel}: ${levelLabel(
      brief.level,
      lang
    )}`
  );
  if (brief.resolvedTopicNote) {
    lines.push(`${t.resolvedTopicPrefix} ${brief.resolvedTopicNote}`);
  }
  lines.push("");

  lines.push(`## ${t.shortSummaryTitle}`);
  lines.push(brief.summary);
  lines.push("");

  lines.push(`## ${t.keyFindingsTitle}`);
  for (const th of brief.themes) {
    lines.push(`### ${th.themeTitle}`);
    for (const f of th.findings) {
      lines.push(`- [${strengthDisplay(f.strength, lang)}] ${f.claim}`);
      if (f.explanation) lines.push(`  ${f.explanation}`);
      const links = f.sources.map((s) => `${s.site}: ${s.url}`).join(" | ");
      if (links) lines.push(`  ${links}`);
    }
    lines.push("");
  }

  if (brief.contradictions.length) {
    lines.push(`## ${t.contradictionsTitle}`);
    brief.contradictions.forEach((c) => lines.push(`- ${c}`));
    lines.push("");
  }

  if (brief.notFoundAndLimits.length) {
    lines.push(`## ${t.notFoundTitle}`);
    brief.notFoundAndLimits.forEach((n) => lines.push(`- ${n}`));
    lines.push("");
  }

  if (brief.researchGaps.length) {
    lines.push(`## ${t.researchGapsTitle}`);
    brief.researchGaps.forEach((g) => lines.push(`- ${g}`));
    lines.push("");
  }

  if (brief.suggestedKeywords.length) {
    lines.push(`## ${t.suggestedKeywordsTitle}`);
    lines.push(brief.suggestedKeywords.join(" · "));
    lines.push("");
  }

  lines.push(`## ${t.sourcesPanelTitle}`);
  brief.sources.forEach((s) => {
    const tag = credibilityDisplay(s.credibility, s.isPreprint, lang);
    const meta = [
      s.site,
      s.authors && s.authors.length ? s.authors.slice(0, 3).join(", ") : "",
      s.date || "",
      typeof s.citationCount === "number" && s.citationCount > 0 ? `${s.citationCount} ${t.citationsLabel}` : "",
      s.doi ? `DOI: ${s.doi}` : ""
    ]
      .filter(Boolean)
      .join(" · ");
    lines.push(`[${s.id}] ${s.title} (${meta}) [${tag}] — ${s.url}`);
  });
  lines.push("");

  if (brief.community.enabled && brief.community.themes.length) {
    lines.push(`## ${t.communitySectionTitle} — ${t.communityWarningBanner}`);
    for (const ct of brief.community.themes) {
      lines.push(`### ${communityCategoryLabel(ct.category, lang)}`);
      for (const item of ct.items) {
        lines.push(
          `- [${t.explainerVideoBadge}] ${item.videoTitle || item.summary}${
            item.channelName ? ` (${t.channelPrefix} ${item.channelName})` : ""
          } — ${item.url}`
        );
      }
    }
    if (brief.community.realityCheck.length) {
      lines.push(`### ${t.realityCheckTitle}`);
      for (const rc of brief.community.realityCheck) {
        lines.push(`- [${realityVerdictDisplay(rc.verdict, lang)}] ${rc.communityPoint}: ${rc.note}`);
      }
    }
    lines.push(t.communityBottomNote);
    lines.push("");
  }

  lines.push(t.footerDisclaimer);
  return lines.join("\n");
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e) => e && e.brief && typeof e.brief.id === "string");
  } catch {
    return [];
  }
}

function persistHistory(entries: HistoryEntry[]): HistoryEntry[] {
  const trimmed = entries.slice(0, MAX_HISTORY_ENTRIES);
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return trimmed;
}

export function saveEntryToHistory(entry: HistoryEntry): HistoryEntry[] {
  const current = loadHistory();
  const filtered = current.filter((item) => item.brief.id !== entry.brief.id);
  return persistHistory([entry, ...filtered]);
}

export function deleteHistoryEntry(briefId: string): HistoryEntry[] {
  const current = loadHistory();
  return persistHistory(current.filter((item) => item.brief.id !== briefId));
}

export function clearAllHistory(): HistoryEntry[] {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // ignore
  }
  return [];
}
