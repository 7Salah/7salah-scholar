import React, { useState } from "react";
import { Columns2, ExternalLink, Loader2, Search } from "lucide-react";
import { fetchResearchBrief } from "../api";
import { getStrings, levelLabel, strengthDisplay, timeWindowLabel } from "../i18n";
import {
  ALL_PLATFORMS,
  BriefLanguage,
  HistoryEntry,
  QuotaStatus,
  ResearchBrief
} from "../types";

interface CompareViewProps {
  uiLang: BriefLanguage;
  history: HistoryEntry[];
  onSaveToHistory: (brief: ResearchBrief) => void;
  onQuotaUpdate?: (quota: QuotaStatus) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  uiLang,
  history,
  onSaveToHistory,
  onQuotaUpdate
}) => {
  const t = getStrings(uiLang);
  const [topicA, setTopicA] = useState("");
  const [topicB, setTopicB] = useState("");
  const [briefA, setBriefA] = useState<ResearchBrief | null>(null);
  const [briefB, setBriefB] = useState<ResearchBrief | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRunCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    const a = topicA.trim();
    const b = topicB.trim();
    if (a.length < 2 || b.length < 2 || loading) return;

    setLoading(true);
    setError("");
    try {
      const [resA, resB] = await Promise.all([
        fetchResearchBrief(
          {
            topic: a,
            timeWindow: "any",
            level: "student",
            includeCommunity: false,
            platforms: [...ALL_PLATFORMS],
            lang: "auto"
          },
          uiLang
        ),
        fetchResearchBrief(
          {
            topic: b,
            timeWindow: "any",
            level: "student",
            includeCommunity: false,
            platforms: [...ALL_PLATFORMS],
            lang: "auto"
          },
          uiLang
        )
      ]);
      const latestQuota = resB?.quota || resA?.quota;
      if (latestQuota && onQuotaUpdate) {
        onQuotaUpdate(latestQuota);
      }
      if (!resA?.brief || !resB?.brief) {
        setError(t.genericError);
        return;
      }
      setBriefA(resA.brief);
      setBriefB(resB.brief);
      onSaveToHistory(resA.brief);
      onSaveToHistory(resB.brief);
    } catch (err: any) {
      if (err?.quota && onQuotaUpdate) {
        onQuotaUpdate(err.quota);
      }
      setError(
        err?.code === "DAILY_LIMIT_REACHED"
          ? t.dailyLimitReachedMsg
          : err?.message || t.genericError
      );
    } finally {
      setLoading(false);
    }
  };

  const renderColumn = (slotLabel: string, brief: ResearchBrief) => {
    const topFindings = brief.themes.flatMap((th) => th.findings).slice(0, 6);
    return (
      <article className="research-card p-4 sm:p-5 space-y-4">
        <div className="space-y-1.5 border-b border-[var(--border-card)] pb-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <span className="font-extrabold text-[var(--gold-text)]">{slotLabel}</span>
            <span>
              {timeWindowLabel(brief.timeWindow, uiLang)} ·{" "}
              {levelLabel(brief.level, uiLang)}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-[var(--text-primary)] leading-snug">
            {brief.topic}
          </h3>
        </div>

        <div className="space-y-1.5">
          <h4 className="text-xs font-bold uppercase text-[var(--gold-text)]">
            {t.shortSummaryTitle}
          </h4>
          <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
            {brief.summary}
          </p>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase text-[var(--gold-text)]">
            {t.keyFindingsTitle}
          </h4>
          {topFindings.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">{t.noFindingsText}</p>
          ) : (
            <div className="space-y-2">
              {topFindings.map((f, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] p-2.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p className="text-xs font-bold text-[var(--text-primary)]">
                      {f.claim}
                    </p>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--tag-bg)] text-[var(--tag-text)] border border-[var(--tag-border)]">
                      {strengthDisplay(f.strength, uiLang)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {f.sources.slice(0, 2).map((s) => (
                      <a
                        key={s.id}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--gold-text)] hover:underline"
                      >
                        <span>[{s.id}] {s.site}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <h4 className="text-xs font-bold uppercase text-[var(--gold-text)]">
            {t.contradictionsTitle}
          </h4>
          {brief.contradictions.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">{t.noContradictionsText}</p>
          ) : (
            <ul className="space-y-1 text-xs text-[var(--text-secondary)] list-disc ps-4">
              {brief.contradictions.slice(0, 3).map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-1.5">
          <h4 className="text-xs font-bold uppercase text-[var(--gold-text)]">
            {t.researchGapsTitle}
          </h4>
          {brief.researchGaps.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">{t.noGapsText}</p>
          ) : (
            <ul className="space-y-1 text-xs text-[var(--text-secondary)] list-disc ps-4">
              {brief.researchGaps.slice(0, 3).map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="pt-2 border-t border-[var(--border-card)] text-xs text-[var(--text-secondary)] tabular-nums">
          {t.sourcesPanelTitle}: {brief.sources.length}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4">
      <section className="research-card p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <Columns2 className="w-5 h-5 text-[var(--gold-dark)]" />
            <span>{t.compareTitle}</span>
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
            {t.compareSubtitle}
          </p>
        </div>

        <form onSubmit={handleRunCompare} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                {t.compareTopicALabel}
              </label>
              <input
                type="text"
                value={topicA}
                onChange={(e) => setTopicA(e.target.value)}
                placeholder={t.compareTopicAPlaceholder}
                disabled={loading}
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3.5 py-2 text-[16px] sm:text-sm text-[var(--text-primary)] focus:border-[var(--gold)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                {t.compareTopicBLabel}
              </label>
              <input
                type="text"
                value={topicB}
                onChange={(e) => setTopicB(e.target.value)}
                placeholder={t.compareTopicBPlaceholder}
                disabled={loading}
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3.5 py-2 text-[16px] sm:text-sm text-[var(--text-primary)] focus:border-[var(--gold)] focus:outline-none"
              />
            </div>
          </div>

          {history.length >= 2 && (
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                {t.compareOrPickSaved}
              </span>
              <div className="flex flex-wrap gap-2">
                {history.filter((entry) => Boolean(entry?.brief?.id)).slice(0, 6).map((entry) => (
                  <button
                    key={entry.brief.id}
                    type="button"
                    onClick={() => {
                      if (!briefA || (briefA && briefB)) {
                        setBriefA(entry.brief);
                        setTopicA(entry.brief.topic || "");
                        if (briefA && briefB) setBriefB(null);
                      } else {
                        setBriefB(entry.brief);
                        setTopicB(entry.brief.topic || "");
                      }
                    }}
                    className="text-xs px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--gold)] truncate max-w-[230px]"
                  >
                    {entry.brief.topic}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[var(--status-err)]/35 bg-[var(--status-err-bg)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--status-err)] font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || topicA.trim().length < 2 || topicB.trim().length < 2}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl btn-gold-gradient font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>{loading ? t.compareRunningBtn : t.compareRunBtn}</span>
          </button>
        </form>
      </section>

      {briefA && briefB ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {renderColumn(t.compareTopicALabel, briefA)}
          {renderColumn(t.compareTopicBLabel, briefB)}
        </div>
      ) : (
        <div className="research-card p-5 text-center text-xs sm:text-sm text-[var(--text-secondary)]">
          {t.compareEmptyHint}
        </div>
      )}
    </div>
  );
};
