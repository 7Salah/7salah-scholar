import React, { useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  BookMarked,
  Check,
  Compass,
  Copy,
  ExternalLink,
  FileSearch,
  Flag,
  HelpCircle,
  ListChecks,
  Loader2,
  Share2,
  ShieldCheck,
  Tag
} from "lucide-react";
import { submitLinkReportApi } from "../api";
import { saveLinkReportToFirestore } from "../firestoreService";
import {
  credibilityDisplay,
  getStrings,
  levelLabel,
  strengthDisplay,
  timeWindowLabel
} from "../i18n";
import { briefToPlainText } from "../quality";
import {
  BriefLanguage,
  ExplanationLevel,
  LevelVariant,
  LinkReportReason,
  ResearchBrief,
  StrengthLabel
} from "../types";

interface AcademicBriefViewProps {
  uiLang: BriefLanguage;
  brief: ResearchBrief;
  user: User | null;
  activeLevel: ExplanationLevel;
  levelCache: Partial<Record<ExplanationLevel, LevelVariant>>;
  switchingLevel: boolean;
  onSwitchLevel: (level: ExplanationLevel) => void;
  onKeywordSearch: (keyword: string) => void;
  onGenerateStudyPlan: () => void;
  generatingStudyPlan: boolean;
  hasStudyPlan: boolean;
  onNotify?: (message: string) => void;
}

const LEVELS: ExplanationLevel[] = ["simple", "student", "researcher"];

function strengthBadgeStyle(strength: StrengthLabel): string {
  switch (strength) {
    case "Strong":
      return "bg-[var(--status-ok-bg)] text-[var(--status-ok)] border-[var(--status-ok)]/30";
    case "Moderate":
      return "bg-[var(--tag-bg)] text-[var(--tag-text)] border-[var(--tag-border)]";
    case "Single source – verify":
      return "bg-[var(--status-warn-bg)] text-[var(--status-warn)] border-[var(--status-warn)]/30";
    default:
      return "bg-[var(--status-neutral-bg)] text-[var(--text-secondary)] border-[var(--border-card)]";
  }
}

export const AcademicBriefView: React.FC<AcademicBriefViewProps> = ({
  uiLang,
  brief,
  user,
  activeLevel,
  levelCache,
  switchingLevel,
  onSwitchLevel,
  onKeywordSearch,
  onGenerateStudyPlan,
  generatingStudyPlan,
  hasStudyPlan,
  onNotify
}) => {
  const t = getStrings(uiLang);
  const [copied, setCopied] = useState(false);
  const [reportingSourceId, setReportingSourceId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<LinkReportReason>("broken");
  const [reportNote, setReportNote] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportedSourceIds, setReportedSourceIds] = useState<Record<string, boolean>>({});
  const [reportError, setReportError] = useState("");

  const variant = levelCache[activeLevel];
  const displaySummary = variant?.summary || brief.summary;
  const displayThemes = variant?.themes || brief.themes;
  const displayContradictions = variant?.contradictions || brief.contradictions;
  const displayLimits = variant?.notFoundAndLimits || brief.notFoundAndLimits;
  const displayGaps = variant?.researchGaps || brief.researchGaps;

  const effectiveBriefForExport: ResearchBrief = {
    ...brief,
    level: activeLevel,
    summary: displaySummary,
    themes: displayThemes,
    contradictions: displayContradictions,
    notFoundAndLimits: displayLimits,
    researchGaps: displayGaps
  };

  const handleCopy = async () => {
    const text = briefToPlainText(effectiveBriefForExport, uiLang);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify?.(t.copiedBriefBtn);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback textarea copy
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      onNotify?.(t.copiedBriefBtn);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShare = async () => {
    const text = briefToPlainText(effectiveBriefForExport, uiLang);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `7Salah — ${brief.topic}`,
          text
        });
        return;
      } catch {
        // user cancelled or unsupported -> fallback to copy
      }
    }
    await handleCopy();
  };

  const handleSubmitSourceReport = async (srcId: string, srcTitle: string, srcUrl: string) => {
    setSubmittingReport(true);
    setReportError("");
    try {
      await submitLinkReportApi(
        {
          topic: brief.topic,
          sourceTitle: srcTitle,
          sourceUrl: srcUrl,
          reason: reportReason,
          note: reportNote.trim(),
          language: brief.language
        },
        uiLang
      );
      if (user?.uid) {
        await saveLinkReportToFirestore(user.uid, {
          topic: brief.topic,
          sourceTitle: srcTitle,
          sourceUrl: srcUrl,
          reason: reportReason,
          note: reportNote.trim(),
          language: brief.language
        }).catch(() => {});
      }
      setReportedSourceIds((prev) => ({ ...prev, [srcId]: true }));
      setReportingSourceId(null);
      setReportNote("");
      onNotify?.(t.linkReportedLabel);
    } catch (err: any) {
      setReportError(err?.message || t.genericError);
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Actions */}
      <article className="research-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-card)] font-semibold">
                {timeWindowLabel(brief.timeWindow, uiLang)}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)] font-semibold">
                {levelLabel(activeLevel, uiLang)}
              </span>
              <span className="tabular-nums">
                {new Date(brief.createdAt).toLocaleDateString(
                  uiLang === "ar" ? "ar-EG" : "en-US"
                )}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] leading-snug">
              {brief.topic}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="interactive-btn min-h-[40px] px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--gold)] inline-flex items-center gap-1.5"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[var(--status-ok)]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? t.copiedBriefBtn : t.copyBriefBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="interactive-btn min-h-[40px] px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--gold)] inline-flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t.shareBriefBtn}</span>
            </button>

            <button
              type="button"
              disabled={generatingStudyPlan}
              onClick={onGenerateStudyPlan}
              className="interactive-btn min-h-[40px] px-3.5 py-1.5 rounded-lg btn-gold-gradient text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>
                {generatingStudyPlan
                  ? t.generatingPlanBtn
                  : hasStudyPlan
                  ? t.studyPlanTitle
                  : t.studyPlanBtn}
              </span>
            </button>
          </div>
        </div>

        {/* Calm Fallback Notice (when server lacks GEMINI_API_KEY or AI synthesis is bypassed) */}
        {brief.fallbackNotice && (
          <div
            role="status"
            className="rounded-xl border border-[var(--gold)]/45 bg-[var(--tag-bg)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] flex items-start gap-2"
          >
            <Compass className="w-4 h-4 shrink-0 mt-0.5 text-[var(--gold-dark)]" />
            <span className="leading-relaxed">{brief.fallbackNotice}</span>
          </div>
        )}

        {/* Disambiguation note & translated query info */}
        {brief.resolvedTopicNote && (
          <div className="rounded-xl border border-[var(--gold)]/45 bg-[var(--tag-bg)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--tag-text)] flex items-start gap-2">
            <Compass className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">{t.resolvedTopicPrefix} </span>
              <span>{brief.resolvedTopicNote}</span>
            </div>
          </div>
        )}

        {brief.englishQueryUsed && brief.englishQueryUsed !== brief.topic && (
          <div className="text-xs text-[var(--text-secondary)]">
            <span className="font-semibold">{t.englishQueryPrefix} </span>
            <span dir="ltr" className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-card)]">
              {brief.englishQueryUsed}
            </span>
          </div>
        )}

        {/* Explanation level switcher (rewrites from SAME saved sources without a new search) */}
        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {t.switchLevelLabel}
            </span>
            {switchingLevel && (
              <span className="text-xs font-semibold text-[var(--gold-text)]">
                {t.switchingLevelText}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {LEVELS.map((lvl) => {
              const active = activeLevel === lvl;
              const isCached = Boolean(levelCache[lvl]) || brief.level === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={switchingLevel}
                  onClick={() => onSwitchLevel(lvl)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 ${
                    active
                      ? "border-[var(--gold)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs"
                      : "border-[var(--border-card)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{levelLabel(lvl, uiLang)}</span>
                  {isCached && !active && (
                    <span className="text-[10px] opacity-75">({t.levelCachedHint})</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Short Summary (5 lines max) */}
        <div className="pt-1">
          <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--gold-text)] mb-2 flex items-center gap-1.5">
            <BookMarked className="w-4 h-4" />
            <span>{t.shortSummaryTitle}</span>
          </h3>
          <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] p-3.5 text-sm sm:text-base leading-relaxed text-[var(--text-primary)] whitespace-pre-line">
            {displaySummary}
          </div>
        </div>

        {/* Direct Scholarly & Video Search Shortcuts when in fallback mode or zero sources */}
        {(brief.fallbackMode || brief.sources.length === 0) && (
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[var(--text-secondary)]">
              {uiLang === "ar"
                ? "بحث مباشر في المصادر الأكاديمية:"
                : typeof document !== "undefined" && document.documentElement.lang === "fr"
                  ? "Recherche directe dans les bases académiques :"
                  : "Direct academic search:"}
            </span>
            {[
              {
                label: "Google Scholar",
                url: `https://scholar.google.com/scholar?q=${encodeURIComponent(
                  (brief.englishQueryUsed || brief.topic).trim()
                )}`
              },
              {
                label: "OpenAlex",
                url: `https://openalex.org/works?search=${encodeURIComponent(
                  (brief.englishQueryUsed || brief.topic).trim()
                )}`
              },
              {
                label: "Semantic Scholar",
                url: `https://www.semanticscholar.org/search?q=${encodeURIComponent(
                  (brief.englishQueryUsed || brief.topic).trim()
                )}`
              },
              {
                label: "arXiv",
                url: `https://arxiv.org/search/?query=${encodeURIComponent(
                  (brief.englishQueryUsed || brief.topic).trim()
                )}&searchtype=all`
              },
              ...(!brief.community?.enabled
                ? [
                    {
                      label: "YouTube",
                      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(
                        brief.topic.trim()
                      )}`
                    }
                  ]
                : [])
            ].map((entry) => (
              <a
                key={entry.label}
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] hover:border-[var(--gold)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors"
              >
                <span>{entry.label}</span>
                <ExternalLink className="w-3 h-3 text-[var(--gold-dark)]" />
              </a>
            ))}
          </div>
        )}
      </article>

      {/* Key Findings Grouped by Theme */}
      <section className="research-card p-4 sm:p-6 space-y-4">
        <h3 className="text-base sm:text-lg font-extrabold text-[var(--text-primary)] flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[var(--gold-dark)]" />
          <span>{t.keyFindingsTitle}</span>
        </h3>

        {displayThemes.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">{t.noFindingsText}</p>
        ) : (
          <div className="space-y-5">
            {displayThemes.map((theme, idx) => (
              <div key={`${theme.themeTitle}_${idx}`} className="space-y-3">
                <h4 className="text-sm sm:text-base font-bold text-[var(--text-primary)] border-b border-[var(--border-card)] pb-1.5">
                  {theme.themeTitle}
                </h4>

                <div className="space-y-3">
                  {theme.findings.map((finding, fIdx) => (
                    <div
                      key={`${finding.claim.slice(0, 24)}_${fIdx}`}
                      style={{ "--stagger-idx": fIdx } as React.CSSProperties}
                      className="stagger-card interactive-card rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm sm:text-[15px] font-bold text-[var(--text-primary)] leading-snug flex-1">
                          {finding.claim}
                        </p>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-md border shrink-0 ${strengthBadgeStyle(
                            finding.strength
                          )}`}
                        >
                          {strengthDisplay(finding.strength, uiLang)}
                        </span>
                      </div>

                      {finding.explanation && (
                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                          {finding.explanation}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {finding.sources.map((src) => (
                          <a
                            key={`${src.id}_${src.url}`}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--gold)] transition-colors max-w-full"
                          >
                            <span className="text-[var(--gold-text)] font-bold shrink-0">
                              [{src.id}]
                            </span>
                            <span className="truncate max-w-[190px] sm:max-w-[260px]">
                              {src.site}
                            </span>
                            {src.isPreprint && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--status-warn-bg)] text-[var(--status-warn)] shrink-0">
                                {t.preprintTag}
                              </span>
                            )}
                            <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Contradictions, Not Found / Limits, Research Gaps */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <section className="research-card p-4 space-y-2.5">
          <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-[var(--status-warn)] shrink-0" />
            <span>{t.contradictionsTitle}</span>
          </h3>
          {displayContradictions.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {t.noContradictionsText}
            </p>
          ) : (
            <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed list-disc ps-4">
              {displayContradictions.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          )}
        </section>

        <section className="research-card p-4 space-y-2.5">
          <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-[var(--gold-dark)] shrink-0" />
            <span>{t.notFoundTitle}</span>
          </h3>
          {displayLimits.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {t.noLimitsText}
            </p>
          ) : (
            <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed list-disc ps-4">
              {displayLimits.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          )}
        </section>

        <section className="research-card p-4 space-y-2.5">
          <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
            <FileSearch className="w-4 h-4 text-[var(--status-ok)] shrink-0" />
            <span>{t.researchGapsTitle}</span>
          </h3>
          {displayGaps.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {t.noGapsText}
            </p>
          ) : (
            <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed list-disc ps-4">
              {displayGaps.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Suggested Keywords */}
      {brief.suggestedKeywords.length > 0 && (
        <section className="research-card p-4 sm:p-5 space-y-2.5">
          <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
            <Tag className="w-4 h-4 text-[var(--gold-dark)]" />
            <span>{t.suggestedKeywordsTitle}</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            {brief.suggestedKeywords.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => onKeywordSearch(kw)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--gold)] transition-colors"
              >
                {kw}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Sources Panel */}
      <section className="research-card p-4 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-[var(--text-primary)]">
            {t.sourcesPanelTitle}
          </h3>
          <span className="text-xs font-bold tabular-nums px-2.5 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-secondary)]">
            {brief.sources.length}
          </span>
        </div>

        {brief.sources.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">{t.noSourcesText}</p>
        ) : (
          <div className="divide-y divide-[var(--border-card)]">
            {brief.sources.map((src) => {
              const isReported = Boolean(reportedSourceIds[src.id]);
              const isReporting = reportingSourceId === src.id;
              return (
                <div key={src.id} className="py-3 first:pt-1 last:pb-1 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[var(--gold-text)] tabular-nums">
                          [{src.id}]
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                            src.isPreprint || src.credibility === "preprint"
                              ? "bg-[var(--status-warn-bg)] text-[var(--status-warn)] border-[var(--status-warn)]/30"
                              : src.credibility === "peer_reviewed"
                              ? "bg-[var(--status-ok-bg)] text-[var(--status-ok)] border-[var(--status-ok)]/30"
                              : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-card)]"
                          }`}
                        >
                          {credibilityDisplay(src.credibility, src.isPreprint, uiLang)}
                        </span>
                        <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                          {src.date || t.unknownDate}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug break-words">
                        {src.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <span>{src.site}</span>
                        {src.authors && src.authors.length > 0 && (
                          <span>· {src.authors.slice(0, 3).join(", ")}</span>
                        )}
                        {typeof src.citationCount === "number" && src.citationCount > 0 && (
                          <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                            · {src.citationCount} {t.citationsLabel}
                          </span>
                        )}
                        {src.doi && (
                          <span dir="ltr" className="text-[11px] opacity-85">
                            · DOI: {src.doi}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--gold)] inline-flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <span>{t.openSource}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>

                      {isReported ? (
                        <span className="min-h-[38px] px-2.5 py-1.5 text-xs font-semibold text-[var(--status-ok)] inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>{t.linkReportedLabel}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setReportingSourceId(isReporting ? null : src.id);
                            setReportReason("broken");
                            setReportNote("");
                            setReportError("");
                          }}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--gold)] inline-flex items-center gap-1"
                        >
                          <Flag className="w-3 h-3" />
                          <span>{t.reportLinkBtn}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isReporting && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSubmitSourceReport(src.id, src.title, src.url);
                      }}
                      className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: "broken", label: t.reportReasonBroken },
                            { id: "wrong_source", label: t.reportReasonWrong },
                            { id: "other", label: t.reportReasonOther }
                          ] as Array<{ id: LinkReportReason; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setReportReason(opt.id)}
                            className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                              reportReason === opt.id
                                ? "border-[var(--gold)] bg-[var(--tag-bg)] text-[var(--tag-text)]"
                                : "border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          maxLength={240}
                          value={reportNote}
                          onChange={(e) => setReportNote(e.target.value)}
                          placeholder={t.reportNotePlaceholder}
                          className="flex-1 min-h-[38px] rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--gold)] focus:outline-none"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="submit"
                            disabled={submittingReport}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg btn-gold-gradient text-xs font-bold inline-flex items-center gap-1"
                          >
                            {submittingReport && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>{t.submitReportBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setReportingSourceId(null)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-secondary)]"
                          >
                            {t.cancelBtn}
                          </button>
                        </div>
                      </div>
                      {reportError && (
                        <p className="text-xs font-medium text-[var(--status-err)]">
                          {reportError}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
