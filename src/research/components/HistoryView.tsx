import React, { useState } from "react";
import { BookOpenCheck, History, Trash2 } from "lucide-react";
import { getStrings, levelLabel, timeWindowLabel } from "../i18n";
import { BriefLanguage, HistoryEntry } from "../types";

interface HistoryViewProps {
  uiLang: BriefLanguage;
  history: HistoryEntry[];
  onOpenEntry: (entry: HistoryEntry) => void;
  onDeleteEntry: (briefId: string) => void;
  onClearAll: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  uiLang,
  history,
  onOpenEntry,
  onDeleteEntry,
  onClearAll
}) => {
  const t = getStrings(uiLang);
  const [filter, setFilter] = useState("");

  const safeHistory = (Array.isArray(history) ? history : []).filter((h) => Boolean(h?.brief?.id));
  const normalizedFilter = filter.trim().toLowerCase();
  const visible = normalizedFilter
    ? safeHistory.filter(
        (h) =>
          (h.brief.topic || "").toLowerCase().includes(normalizedFilter) ||
          (h.brief.summary || "").toLowerCase().includes(normalizedFilter)
      )
    : safeHistory;

  return (
    <section className="research-card p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <History className="w-5 h-5 text-[var(--gold-dark)]" />
            <span>{t.historyTitle}</span>
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
            {t.historySubtitle}
          </p>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--gold)]/25 bg-[var(--gold)]/10 px-2.5 py-1 text-[11px] font-bold text-[var(--gold-text)]">
            <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{visible.length} / {safeHistory.length}</span>
          </div>
        </div>

        {safeHistory.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[var(--status-err)]/35 bg-[var(--status-err-bg)] text-xs font-bold text-[var(--status-err)] inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.historyClearAll}</span>
          </button>
        )}
      </div>

      {safeHistory.length > 0 && (
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t.historyFilterPlaceholder}
          aria-label={t.historyFilterPlaceholder}
          className="w-full min-h-[46px] rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-4 py-2.5 text-[16px] sm:text-sm text-[var(--text-primary)] shadow-sm transition-[border-color,box-shadow] focus:border-[var(--gold)] focus:outline-none focus:ring-4 focus:ring-[var(--gold)]/10"
        />
      )}

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-card)] p-6 text-center text-sm text-[var(--text-secondary)]">
          {t.historyEmpty}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((entry) => {
            const b = entry.brief;
            return (
              <div
                key={b.id}
                className="group rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--gold)]/45 hover:shadow-md"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                    <span className="font-bold text-[var(--gold-text)]">
                      {levelLabel(b.level, uiLang)}
                    </span>
                    <span>·</span>
                    <span>{timeWindowLabel(b.timeWindow, uiLang)}</span>
                    <span>·</span>
                    <span className="tabular-nums">
                      {new Date(b.createdAt).toLocaleDateString(
                        uiLang === "ar" ? "ar-EG" : "en-US"
                      )}
                    </span>
                    <span>·</span>
                    <span className="tabular-nums">
                      {(b.sources || []).length} {t.sourcesPanelTitle}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] truncate transition-colors group-hover:text-[var(--gold-text)]">
                    {b.topic}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                    {b.summary}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenEntry(entry)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg btn-gold-gradient text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <BookOpenCheck className="w-3.5 h-3.5" />
                    <span>{t.historyOpenBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(b.id)}
                    aria-label={t.historyDeleteBtn}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--status-err)] hover:border-[var(--status-err)]/50 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t.historyDeleteBtn}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
