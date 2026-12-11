import { useEffect, useId, useState, type CSSProperties } from "react";
import {
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FlaskConical,
  Star,
  Trophy,
  Users,
  X
} from "lucide-react";
import type { ProfileCopy } from "../i18n";
import type { ProfileAchievement } from "../types";

interface AchievementsSectionProps {
  achievements: ProfileAchievement[];
  copy: ProfileCopy;
  xpSummary?: {
    totalXp: number;
    dailyXp: number;
    dailyLimit: number;
  };
}

function renderAchievementIcon(key: ProfileAchievement["iconKey"], unlocked: boolean) {
  const cls = `w-5 h-5 ${unlocked ? "text-[#B88337] dark:text-[#E5C793]" : "text-[var(--text-secondary)]"}`;
  switch (key) {
    case "certificate":
      return <Award className={cls} aria-hidden="true" />;
    case "star":
      return <Star className={`${cls} ${unlocked ? "fill-[#D4AE74]/40" : ""}`} aria-hidden="true" />;
    case "posts":
      return <FileCheck2 className={cls} aria-hidden="true" />;
    case "research":
      return <FlaskConical className={cls} aria-hidden="true" />;
    case "community":
      return <Users className={cls} aria-hidden="true" />;
    default:
      return <BookOpen className={cls} aria-hidden="true" />;
  }
}

export function AchievementsSection({ achievements, copy, xpSummary }: AchievementsSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [barsReady, setBarsReady] = useState(false);
  const modalTitleId = useId();
  const topFour = achievements.slice(0, 4);

  useEffect(() => {
    if (!modalOpen) {
      setBarsReady(false);
      return;
    }
    const raf = requestAnimationFrame(() => setBarsReady(true));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    };
  }, [modalOpen]);

  return (
    <>
      <section aria-labelledby="achievements-heading" className="profile-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="achievements-heading"
              className="text-[15.5px] sm:text-[17px] font-extrabold text-[var(--text-primary)] inline-flex items-center gap-2"
            >
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#C99A5B]" aria-hidden="true" />
              <span>{copy.achievementsTitle}</span>
            </h2>
            {xpSummary && (
              <span
                title={`${copy.xpTotalLabel}: ${xpSummary.totalXp} · ${copy.dailyXpProgressLabel}: ${xpSummary.dailyXp}/${xpSummary.dailyLimit}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)]"
              >
                <span>{xpSummary.totalXp} XP</span>
                <span aria-hidden="true" className="opacity-45">
                  ·
                </span>
                <span>
                  {xpSummary.dailyXp}/{xpSummary.dailyLimit}
                </span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[32px] px-2 rounded-lg text-[12.5px] font-bold text-[#2563EB] dark:text-[#E5C793] hover:bg-[var(--bg-surface)] inline-flex items-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{copy.viewAll}</span>
            {copy.dir === "rtl" ? (
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
          {topFour.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setModalOpen(true)}
              style={{ "--stagger-idx": idx } as CSSProperties}
              className={`stagger-card interactive-card interactive-btn p-2.5 rounded-2xl border text-center flex flex-col items-center justify-between gap-1.5 cursor-pointer ${
                item.unlocked
                  ? "bg-[var(--tag-bg)]/45 border-[#D4AE74]/70"
                  : "bg-[var(--bg-surface)]/70 border-[var(--border-card)]"
              }`}
            >
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                  item.unlocked
                    ? "bg-[var(--tag-bg)] border-[#D4AE74]/70"
                    : "bg-[var(--bg-card)] border-[var(--border-card)]"
                }`}
              >
                {renderAchievementIcon(item.iconKey, item.unlocked)}
              </span>

              <span className="text-[11.5px] sm:text-[12px] font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
                {item.title}
              </span>

              <span
                className={`text-[10.5px] font-extrabold tabular-nums px-2 py-0.5 rounded-full ${
                  item.unlocked
                    ? "bg-[#D4AE74]/25 text-[#7A5218] dark:text-[#F4E2C1]"
                    : "bg-[var(--bg-card)] text-[var(--text-secondary)]"
                }`}
              >
                {item.progressText}
              </span>
            </button>
          ))}
        </div>
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#050A2E]/65 backdrop-blur-sm p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
            dir={copy.dir}
            className="w-full sm:max-w-[540px] max-h-[84dvh] flex flex-col bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-card)] rounded-t-[24px] sm:rounded-[20px] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[var(--border-card)] flex items-center justify-between gap-3">
              <h2 id={modalTitleId} className="text-[16.5px] font-extrabold inline-flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#C99A5B]" aria-hidden="true" />
                <span>{copy.achievementsModalTitle}</span>
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={copy.close}
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3 overflow-y-auto">
              {achievements.map((item, idx) => (
                <div
                  key={item.id}
                  style={{ "--stagger-idx": idx } as CSSProperties}
                  className={`stagger-card p-3.5 rounded-2xl border space-y-2 ${
                    item.unlocked
                      ? "bg-[var(--tag-bg)]/35 border-[#D4AE74]/70"
                      : "bg-[var(--bg-surface)] border-[var(--border-card)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                          item.unlocked
                            ? "bg-[var(--tag-bg)] border-[#D4AE74]/75"
                            : "bg-[var(--bg-card)] border-[var(--border-card)]"
                        }`}
                      >
                        {renderAchievementIcon(item.iconKey, item.unlocked)}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full whitespace-nowrap shrink-0 ${
                        item.unlocked
                          ? "bg-[#D4AE74] text-[#050A2E]"
                          : "bg-[var(--bg-card)] border border-[var(--border-card)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {item.unlocked ? copy.unlockedBadge : item.progressText}
                    </span>
                  </div>

                  <div className="h-1.5 rounded-full bg-[var(--bg-card)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-700 ease-out"
                      style={{
                        width: barsReady ? `${Math.max(4, item.progressPercent)}%` : "0%",
                        background: item.unlocked
                          ? "linear-gradient(90deg, #C99A5B, #E5C793)"
                          : "#14226B"
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
