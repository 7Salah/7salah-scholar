import React, { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { AlertCircle, BarChart3, Lock, Loader2, ShieldAlert } from "lucide-react";
import { fetchAdminMetricsApi } from "../api";
import { getStrings } from "../i18n";
import { AdminMetrics, BriefLanguage, PriceChoice } from "../types";

interface AdminDashboardProps {
  uiLang: BriefLanguage;
  user: User | null;
  authReady: boolean;
  onOpenAuth: () => void;
}

const DailyBarChart: React.FC<{
  title: string;
  points: Array<{ date: string; count: number }>;
}> = ({ title, points }) => {
  const maxVal = Math.max(1, ...points.map((p) => p.count));
  const total = points.reduce((acc, p) => acc + p.count, 0);

  return (
    <section className="research-card p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-[var(--text-primary)]">{title}</h2>
        <span className="text-xs font-bold tabular-nums text-[var(--gold-text)]">
          {total}
        </span>
      </div>

      <div className="h-36 flex items-end gap-1 pt-2 border-b border-[var(--border-card)] pb-2">
        {points.map((pt) => {
          const pct = Math.round((pt.count / maxVal) * 100);
          return (
            <div
              key={pt.date}
              title={`${pt.date}: ${pt.count}`}
              className="flex-1 min-w-[4px] h-full flex flex-col justify-end items-center gap-1"
            >
              <div
                className="w-full rounded-t bg-[var(--gold-dark)]/85 transition-all"
                style={{ height: `${pt.count > 0 ? Math.max(8, pct) : 2}%`, opacity: pt.count > 0 ? 1 : 0.2 }}
              />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[10px] tabular-nums text-[var(--text-secondary)]">
        <span>{points[0]?.date.slice(5) || ""}</span>
        <span>{points[points.length - 1]?.date.slice(5) || ""}</span>
      </div>
    </section>
  );
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  uiLang,
  user,
  authReady,
  onOpenAuth
}) => {
  const t = getStrings(uiLang);
  const [days, setDays] = useState<7 | 30>(7);
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState("");

  const loadMetrics = useCallback(async () => {
    if (!authReady) return;
    if (!user) {
      setMetrics(null);
      setAccessDenied(false);
      setError("");
      return;
    }

    setLoading(true);
    setError("");
    setAccessDenied(false);
    try {
      const data = await fetchAdminMetricsApi(days, uiLang);
      setMetrics(data);
    } catch (err: any) {
      if (err?.status === 403 || err?.code === "FORBIDDEN") {
        setAccessDenied(true);
      } else {
        setError(err?.message || t.genericError);
      }
      setMetrics(null);
    } finally {
      setLoading(false);
    }
  }, [authReady, user, days, uiLang, t.genericError]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  if (!user) {
    return (
      <section className="research-card max-w-lg mx-auto p-6 space-y-4 text-center">
        <Lock className="w-8 h-8 mx-auto text-[var(--gold-dark)]" />
        <h1 className="text-lg font-extrabold text-[var(--text-primary)]">{t.adminTitle}</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">{t.adminSignInRequired}</p>
        {!authReady && (
          <p className="text-[11px] text-[var(--text-secondary)] inline-flex items-center justify-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{uiLang === "ar" ? "جاري التحقق من الجلسة في الخلفية..." : "Checking session in background..."}</span>
          </p>
        )}
        <div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="min-h-[44px] px-5 py-2.5 rounded-xl btn-gold-gradient text-sm font-bold"
          >
            {t.signInBtn}
          </button>
        </div>
      </section>
    );
  }

  if (accessDenied) {
    return (
      <section
        role="alert"
        className="research-card max-w-lg mx-auto p-6 space-y-3 border-[var(--status-err)]/40 bg-[var(--status-err-bg)] text-center"
      >
        <ShieldAlert className="w-8 h-8 mx-auto text-[var(--status-err)]" />
        <h1 className="text-lg font-extrabold text-[var(--status-err)]">
          {t.adminAccessDeniedTitle}
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-primary)]">
          {t.adminAccessDeniedDesc}
        </p>
      </section>
    );
  }

  const priceLabels: Record<PriceChoice, string> = {
    nothing: t.priceNothing,
    under_2: t.priceUnder2,
    "2_to_5": t.price2to5,
    "5_to_10": t.price5to10,
    unanswered: uiLang === "ar" ? "بدون إجابة" : "No answer"
  };

  return (
    <div className="space-y-5">
      {/* Header & Date Filter */}
      <section className="research-card p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[var(--gold-dark)]" />
            <span>{t.adminTitle}</span>
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
            {t.adminSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] self-start sm:self-auto">
          {([7, 30] as const).map((win) => (
            <button
              key={win}
              type="button"
              onClick={() => setDays(win)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                days === win
                  ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-card)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {win === 7 ? t.adminFilter7d : t.adminFilter30d}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="research-card p-4 border-[var(--status-err)]/35 bg-[var(--status-err-bg)] text-xs font-semibold text-[var(--status-err)] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="research-card p-6 flex items-center justify-center gap-2 text-sm text-[var(--text-secondary)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>...</span>
        </div>
      )}

      {metrics && !loading && (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {[
              { label: t.adminTotalUsers, val: String(metrics.totalUsers) },
              { label: t.adminReturningUsers, val: String(metrics.returningUsers) },
              { label: t.adminAvgSearches, val: String(metrics.avgSearchesPerUser) },
              { label: t.adminSearchesWindow, val: String(metrics.totalSearchesInWindow) },
              {
                label: t.adminFeedbackRatio,
                val: `${metrics.helpfulCount} / ${metrics.notHelpfulCount}`
              },
              { label: t.adminWaitlistCount, val: String(metrics.waitlistCount) },
              { label: t.adminReportedLinks, val: String(metrics.reportedLinksCount) }
            ].map((kpi) => (
              <div key={kpi.label} className="research-card p-4 space-y-1">
                <p className="text-xs font-medium text-[var(--text-secondary)]">{kpi.label}</p>
                <p className="text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
                  {kpi.val}
                </p>
              </div>
            ))}
          </div>

          {/* Daily Charts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <DailyBarChart title={t.adminNewUsersChart} points={metrics.newUsersPerDay} />
            <DailyBarChart title={t.adminSearchesChart} points={metrics.searchesPerDay} />
          </div>

          {/* Waitlist Price Answers Breakdown */}
          <section className="research-card p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
              {t.adminPriceAnswersChart}
            </h2>
            <div className="space-y-2">
              {(["nothing", "under_2", "2_to_5", "5_to_10", "unanswered"] as PriceChoice[]).map(
                (choice) => {
                  const count = metrics.waitlistPriceBreakdown[choice] || 0;
                  const pct =
                    metrics.waitlistCount > 0
                      ? Math.round((count / metrics.waitlistCount) * 100)
                      : 0;
                  return (
                    <div key={choice} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {priceLabels[choice]}
                        </span>
                        <span className="tabular-nums text-[var(--text-secondary)]">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--gold-dark)] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </section>

          {/* Top 10 Topics Table */}
          <section className="research-card p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
              {t.adminTopTopicsTitle}
            </h2>
            {metrics.topTopics.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">{t.adminEmptyTable}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-card)] text-[var(--text-secondary)]">
                      <th className="py-2 px-2 text-start font-semibold">#</th>
                      <th className="py-2 px-2 text-start font-semibold">
                        {t.topicLabel}
                      </th>
                      <th className="py-2 px-2 text-end font-semibold">
                        {uiLang === "ar" ? "عدد البحث" : "Searches"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-card)]">
                    {metrics.topTopics.map((row, idx) => (
                      <tr key={`${row.topic}_${idx}`}>
                        <td className="py-2 px-2 tabular-nums text-[var(--text-secondary)]">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-2 font-medium text-[var(--text-primary)]">
                          {row.topic}
                        </td>
                        <td className="py-2 px-2 text-end font-bold tabular-nums text-[var(--gold-text)]">
                          {row.count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Recent Feedback & Link Reports */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="research-card p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
                {t.adminRecentFeedbackTitle}
              </h2>
              {metrics.recentFeedback.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">{t.adminEmptyTable}</p>
              ) : (
                <div className="divide-y divide-[var(--border-card)]">
                  {metrics.recentFeedback.map((fb) => (
                    <div key={fb.id} className="py-2.5 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-bold ${
                            fb.rating === "helpful"
                              ? "text-[var(--status-ok)]"
                              : "text-[var(--status-err)]"
                          }`}
                        >
                          {fb.rating === "helpful" ? t.helpfulBtn : t.notHelpfulBtn}
                        </span>
                        <span className="tabular-nums text-[var(--text-secondary)]">{fb.day}</span>
                      </div>
                      <p className="font-semibold text-[var(--text-primary)] truncate">
                        {fb.topic}
                      </p>
                      {fb.comment && (
                        <p className="text-[var(--text-secondary)]">{fb.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="research-card p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
                {t.adminRecentReportsTitle}
              </h2>
              {metrics.recentLinkReports.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">{t.adminEmptyTable}</p>
              ) : (
                <div className="divide-y divide-[var(--border-card)]">
                  {metrics.recentLinkReports.map((rpt) => (
                    <div key={rpt.id} className="py-2.5 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--status-warn)]">{rpt.reason}</span>
                        <span className="tabular-nums text-[var(--text-secondary)]">{rpt.day}</span>
                      </div>
                      <p className="font-semibold text-[var(--text-primary)] truncate">
                        {rpt.sourceTitle || rpt.sourceUrl}
                      </p>
                      <p className="text-[var(--text-secondary)] truncate" dir="ltr">
                        {rpt.sourceUrl}
                      </p>
                      {rpt.note && <p className="text-[var(--text-secondary)]">{rpt.note}</p>}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
