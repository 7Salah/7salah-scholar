import React from "react";
import { Check, Search, SlidersHorizontal, Sparkles, Clock, BookOpen } from "lucide-react";
import { getStrings, levelLabel, SAMPLE_TOPICS, timeWindowLabel } from "../i18n";
import {
  ALL_PLATFORMS,
  BriefLanguage,
  ExplanationLevel,
  QuotaStatus,
  TimeWindow
} from "../types";

interface SearchFormProps {
  uiLang: BriefLanguage;
  topic: string;
  onTopicChange: (val: string) => void;
  timeWindow: TimeWindow;
  onTimeWindowChange: (val: TimeWindow) => void;
  level: ExplanationLevel;
  onLevelChange: (val: ExplanationLevel) => void;
  includeCommunity: boolean;
  onIncludeCommunityChange: (val: boolean) => void;
  selectedPlatforms: string[];
  onPlatformsChange: (next: string[]) => void;
  loading: boolean;
  quota: QuotaStatus | null;
  userName?: string | null;
  onOpenAuth: () => void;
  onSubmit: () => void;
}

const TIME_WINDOWS: TimeWindow[] = ["7d", "30d", "90d", "any"];
const LEVELS: ExplanationLevel[] = ["simple", "student", "researcher"];

export const SearchForm: React.FC<SearchFormProps> = ({
  uiLang,
  topic,
  onTopicChange,
  timeWindow,
  onTimeWindowChange,
  level,
  onLevelChange,
  includeCommunity,
  onIncludeCommunityChange,
  selectedPlatforms,
  onPlatformsChange,
  loading,
  quota,
  userName,
  onOpenAuth,
  onSubmit
}) => {
  const t = getStrings(uiLang);
  const samples = SAMPLE_TOPICS[uiLang];
  const firstName = userName ? userName.trim().split(/\s+/)[0] : "";

  const togglePlatform = (platform: string) => {
    if (selectedPlatforms.includes(platform)) {
      if (selectedPlatforms.length === 1) return;
      onPlatformsChange(selectedPlatforms.filter((p) => p !== platform));
    } else {
      onPlatformsChange([...selectedPlatforms, platform]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (topic.trim().length >= 2 && !loading) {
        onSubmit();
      }
    }
  };

  return (
    <section className="research-card search-workspace relative overflow-hidden p-4 sm:p-6 space-y-1">
      <div className="mb-4">
        {firstName && (
          <div className="mb-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--tag-bg)] border border-[var(--tag-border)] text-xs font-bold text-[var(--gold-text)]">
            <Sparkles className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            <span>
              {uiLang === "ar"
                ? `أهلاً بك يا ${firstName} — جلستك الأكاديمية نشطة`
                : `Welcome back, ${firstName} — your research workspace is ready`}
            </span>
          </div>
        )}
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
          {t.heroTitle}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {t.heroSubtitle}
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="space-y-4"
      >
        <div>
          <label
            htmlFor="research-topic-input"
            className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
          >
            {t.topicLabel}
          </label>
          <div className="relative">
            <textarea
              id="research-topic-input"
              rows={2}
              value={topic}
              onChange={(e) => onTopicChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t.topicPlaceholder}
              disabled={loading}
              className="w-full min-h-[104px] rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-4 py-3.5 text-[16px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--gold)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/20 resize-y transition-shadow"
            />
          </div>

          <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1 shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
              {t.sampleTopicsLabel}
            </span>
            <div className="horizontal-rail gap-2 pb-1">
              {samples.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  disabled={loading}
                  onClick={() => onTopicChange(sample)}
                  className="interactive-btn shrink-0 snap-start whitespace-nowrap text-xs text-start px-3.5 py-2 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--gold)] transition-colors"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {/* Time Window */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] mb-2">
              <Clock className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
              <span>{t.timeWindowLabel}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {TIME_WINDOWS.map((win) => {
                const active = timeWindow === win;
                return (
                  <button
                    key={win}
                    type="button"
                    disabled={loading}
                    onClick={() => onTimeWindowChange(win)}
                    className={`interactive-btn min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                      active
                        ? "border-[var(--gold)] bg-[var(--tag-bg)] text-[var(--tag-text)] shadow-xs"
                        : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {timeWindowLabel(win, uiLang)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Explanation Level */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] mb-2">
              <BookOpen className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
              <span>{t.levelLabel}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {LEVELS.map((lvl) => {
                const active = level === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    disabled={loading}
                    onClick={() => onLevelChange(lvl)}
                    className={`interactive-btn min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                      active
                        ? "border-[var(--gold)] bg-[var(--tag-bg)] text-[var(--tag-text)] shadow-xs"
                        : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {levelLabel(lvl, uiLang)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Community Perspectives Toggle + Platforms */}
        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <label
              htmlFor="include-community-toggle"
              className="flex-1 cursor-pointer select-none"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <SlidersHorizontal className="w-4 h-4 text-[var(--gold-dark)] shrink-0" />
                <span>{t.includeCommunityLabel}</span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t.includeCommunityHint}
              </p>
            </label>

            <input
              id="include-community-toggle"
              type="checkbox"
              checked={includeCommunity}
              disabled={loading}
              onChange={(e) => onIncludeCommunityChange(e.target.checked)}
              className="mt-1 h-5 w-5 accent-[var(--gold-dark)] cursor-pointer shrink-0"
            />
          </div>

          {includeCommunity && (
            <div className="pt-2.5 border-t border-[var(--border-card)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {t.platformsLabel}:
                </span>
                {selectedPlatforms.length < ALL_PLATFORMS.length && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => onPlatformsChange([...ALL_PLATFORMS])}
                    className="text-[11px] font-bold text-[var(--gold-text)] hover:underline cursor-pointer"
                  >
                    {t.selectAllPlatforms}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_PLATFORMS.map((platform) => {
                  const active = selectedPlatforms.includes(platform);
                  return (
                    <button
                      key={platform}
                      type="button"
                      disabled={loading}
                      aria-pressed={active}
                      onClick={() => togglePlatform(platform)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--gold)] bg-[var(--tag-bg)] text-[var(--tag-text)] shadow-xs"
                          : "border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {active && <Check className="w-3 h-3 text-[var(--gold-dark)] shrink-0" />}
                      <span>{platform === "YouTube" ? t.youtubeActiveLabel : platform}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || topic.trim().length < 2}
          className="w-full min-h-[48px] px-5 py-3 rounded-xl btn-gold-gradient font-bold text-base inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          <Search className="w-4 h-4" />
          <span>{loading ? t.researchingBtn : t.researchBtn}</span>
        </button>
        <p role="status" aria-live="polite" className="sr-only">
          {loading ? t.researchingBtn : ""}
        </p>

        {quota && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--text-secondary)]"
          >
            <span className="tabular-nums font-medium">
              {(quota.isGuest ? t.quotaGuestSummary : t.quotaSignedInSummary)
                .replace("{remaining}", String(quota.remainingToday))
                .replace("{limit}", String(quota.dailyLimit))}
            </span>
            {quota.isGuest && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="font-bold text-[var(--gold-text)] hover:underline"
              >
                {t.quotaUpgradeHint}
              </button>
            )}
          </div>
        )}
      </form>
    </section>
  );
};
