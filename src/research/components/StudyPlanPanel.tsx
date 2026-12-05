import React, { useState } from "react";
import { CheckSquare, Clock, ExternalLink, ListChecks, Square } from "lucide-react";
import { getStrings } from "../i18n";
import { AcademicSource, BriefLanguage, StudyPlan } from "../types";

interface StudyPlanPanelProps {
  uiLang: BriefLanguage;
  plan: StudyPlan;
  sources: AcademicSource[];
}

export const StudyPlanPanel: React.FC<StudyPlanPanelProps> = ({
  uiLang,
  plan,
  sources
}) => {
  const t = getStrings(uiLang);
  const [completed, setCompleted] = useState<Record<number, boolean>>({});
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const toggleStep = (stepNumber: number) => {
    setCompleted((prev) => ({ ...prev, [stepNumber]: !prev[stepNumber] }));
  };

  return (
    <section className="research-card p-4 sm:p-6 space-y-4">
      <div className="space-y-1">
        <h3 className="text-base sm:text-lg font-extrabold text-[var(--text-primary)] flex items-center gap-2">
          <ListChecks className="w-5 h-5 text-[var(--gold-dark)]" />
          <span>{t.studyPlanTitle}</span>
        </h3>
        {plan.overview && (
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            {plan.overview}
          </p>
        )}
      </div>

      <div className="space-y-3">
        {plan.steps.map((step) => {
          const isDone = Boolean(completed[step.stepNumber]);
          return (
            <div
              key={step.stepNumber}
              className={`rounded-xl border p-3.5 transition-colors ${
                isDone
                  ? "border-[var(--status-ok)]/40 bg-[var(--status-ok-bg)]"
                  : "border-[var(--border-card)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleStep(step.stepNumber)}
                  className="mt-0.5 text-[var(--gold-dark)] shrink-0"
                  aria-label={step.title}
                >
                  {isDone ? (
                    <CheckSquare className="w-5 h-5 text-[var(--status-ok)]" />
                  ) : (
                    <Square className="w-5 h-5" />
                  )}
                </button>

                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4
                      className={`text-sm font-bold ${
                        isDone
                          ? "line-through text-[var(--text-secondary)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {step.stepNumber}. {step.title}
                    </h4>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                      <Clock className="w-3.5 h-3.5" />
                      {step.estimatedMinutes} {t.minutesUnit}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                    {step.goal}
                  </p>

                  {step.readingFocus && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      <span className="font-semibold">{t.readingFocusLabel} </span>
                      {step.readingFocus}
                    </p>
                  )}

                  {step.sourceIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {step.sourceIds.map((id) => {
                        const src = sourceMap.get(id);
                        if (!src) return null;
                        return (
                          <a
                            key={id}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--gold-text)] hover:border-[var(--gold)]"
                          >
                            <span>[{id}] {src.site}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
