import React, { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  Award,
  BadgeCheck,
  Ban,
  BarChart3,
  Building2,
  Eye,
  GraduationCap,
  Lock,
  Loader2,
  Pin,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users
} from "lucide-react";
import { resolveAppAssetUrl } from "../../lib/mediaUrl";
import { getInfluentialVerifiedLabel, MAX_DAILY_XP } from "../../lib/scholarIntegrity";
import { formatApiDiagnostic, hasConfiguredApiBackend } from "../../lib/swrFetch";
import {
  createAdminInstitutionApi,
  deleteAdminPostApi,
  fetchAdminInstitutionsApi,
  fetchAdminMetricsApi,
  fetchAdminOverviewApi,
  patchAdminPostApi,
  patchAdminUserApi,
  updateAdminInstitutionApi
} from "../api";
import { getStrings } from "../i18n";
import {
  AdminInstitutionItem,
  AdminMetrics,
  AdminOverviewData,
  BriefLanguage,
  PriceChoice
} from "../types";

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
  const ar = uiLang === "ar";
  const [days, setDays] = useState<7 | 30>(7);
  const [adminView, setAdminView] = useState<"analytics" | "users" | "posts" | "universities">("analytics");
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [institutions, setInstitutions] = useState<AdminInstitutionItem[]>([]);
  const [instQuery, setInstQuery] = useState("");
  const [instLoading, setInstLoading] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [postFilter, setPostFilter] = useState<"all" | "moment" | "pinned">("all");
  const [newUnivOpen, setNewUnivOpen] = useState(false);
  const [newUnivForm, setNewUnivForm] = useState({
    nameAr: "",
    nameFr: "",
    shortName: "",
    institutionType: "university",
    wilayaCode: "31",
    officialWebsite: ""
  });
  const diagLang: "ar" | "en" | "fr" = ar
    ? "ar"
    : typeof document !== "undefined" && document.documentElement.lang === "fr"
      ? "fr"
      : "en";
  const [instNotice, setInstNotice] = useState("");
  const [instReadOnlyFallback, setInstReadOnlyFallback] = useState(false);
  const [loading, setLoading] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [brokenMedia, setBrokenMedia] = useState<Record<string, boolean>>({});

  const loadMetrics = useCallback(async () => {
    if (!authReady) return;
    if (!user) {
      setMetrics(null);
      setOverview(null);
      setAccessDenied(false);
      setError("");
      return;
    }

    if (!hasConfiguredApiBackend()) {
      setMetrics(null);
      setOverview(null);
      setAccessDenied(false);
      setError(formatApiDiagnostic({ code: "STATIC_NO_API_BASE" }, diagLang));
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    setAccessDenied(false);
    try {
      const [metricsRes, overviewRes] = await Promise.allSettled([
        fetchAdminMetricsApi(days, uiLang),
        fetchAdminOverviewApi(uiLang)
      ]);

      const metricsErr = metricsRes.status === "rejected" ? (metricsRes.reason as any) : null;
      const overviewErr = overviewRes.status === "rejected" ? (overviewRes.reason as any) : null;

      if (
        metricsErr?.status === 403 ||
        metricsErr?.code === "FORBIDDEN" ||
        overviewErr?.status === 403 ||
        overviewErr?.code === "FORBIDDEN"
      ) {
        setAccessDenied(true);
        setMetrics(null);
        setOverview(null);
        return;
      }

      if (metricsRes.status === "fulfilled") {
        setMetrics(metricsRes.value);
      } else {
        setMetrics(null);
      }

      if (overviewRes.status === "fulfilled") {
        setOverview(overviewRes.value);
      } else {
        setOverview(null);
      }

      const diagParts: string[] = [];
      if (metricsErr) {
        diagParts.push(
          `${ar ? "الإحصائيات" : "Analytics"}: ${formatApiDiagnostic(metricsErr, diagLang)}`
        );
      }
      if (overviewErr) {
        diagParts.push(
          `${ar ? "الإدارة" : "Overview"}: ${formatApiDiagnostic(overviewErr, diagLang)}`
        );
      }
      if (diagParts.length > 0) {
        setError(diagParts.join(" · "));
      }
    } finally {
      setLoading(false);
    }
  }, [authReady, user, days, uiLang, ar, diagLang]);

  const loadInstitutions = useCallback(async () => {
    if (!user || accessDenied) return;
    setInstLoading(true);
    setInstNotice("");
    setInstReadOnlyFallback(false);

    const loadStaticInstitutionsFallback = async (reasonMsg: string) => {
      try {
        const base = (import.meta as any)?.env?.BASE_URL || "/";
        const res = await fetch(`${base}data/algerian-institutions.json`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = (await res.json()) as Array<{
          slug?: string;
          nameAr: string;
          nameFr: string;
          shortName: string;
          institutionType: string;
          wilayaCode: string;
          wilayaAr?: string;
          wilayaFr?: string;
          region?: string;
          officialWebsite?: string;
        }>;
        const q = instQuery.trim().toLowerCase();
        const mapped: AdminInstitutionItem[] = (Array.isArray(raw) ? raw : [])
          .filter((item) => {
            if (!q) return true;
            return [item.nameAr, item.nameFr, item.shortName, item.wilayaAr, item.wilayaFr].some(
              (v) => String(v || "").toLowerCase().includes(q)
            );
          })
          .map((item, idx) => ({
            id: idx + 1,
            slug: item.slug || String(idx + 1),
            nameAr: item.nameAr,
            nameFr: item.nameFr,
            shortName: item.shortName,
            institutionType: item.institutionType,
            wilayaCode: item.wilayaCode,
            wilayaAr: item.wilayaAr || "",
            wilayaFr: item.wilayaFr || "",
            region: item.region || "national",
            officialWebsite: item.officialWebsite || "",
            isVerified: true,
            isFeatured: false
          }));
        setInstitutions(mapped);
        setInstReadOnlyFallback(true);
        setInstNotice(
          `${reasonMsg} · ${
            ar
              ? "يتم عرض الدليل المحلي للعرض فقط (التعديل يتطلب ربط الخادم وقاعدة البيانات)."
              : "Showing local directory in read-only mode (editing requires backend + DB)."
          }`
        );
      } catch {
        setInstitutions([]);
        setInstNotice(reasonMsg);
      }
    };

    if (!hasConfiguredApiBackend()) {
      await loadStaticInstitutionsFallback(
        formatApiDiagnostic({ code: "STATIC_NO_API_BASE" }, diagLang)
      );
      setInstLoading(false);
      return;
    }

    try {
      const list = await fetchAdminInstitutionsApi(uiLang, instQuery);
      setInstitutions(list);
    } catch (err: any) {
      await loadStaticInstitutionsFallback(formatApiDiagnostic(err, diagLang));
    } finally {
      setInstLoading(false);
    }
  }, [user, accessDenied, uiLang, instQuery, ar, diagLang]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    if (adminView === "universities") {
      void loadInstitutions();
    }
  }, [adminView, loadInstitutions]);

  const notify = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => setStatusNote(""), 2600);
  };

  const handleToggleUserFlag = async (
    userId: string,
    field: "verified" | "influentialVerified" | "isProfessor" | "isModerator" | "banned",
    currentVal: boolean
  ) => {
    setBusyActionId(userId);
    setError("");
    try {
      const updated = await patchAdminUserApi(userId, { [field]: !currentVal }, uiLang);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) => (u.id === userId ? { ...u, ...updated } : u))
            }
          : prev
      );
      notify(ar ? "تم تحديث صلاحيات المستخدم ✓" : "Scholar permissions updated ✓");
    } catch (err: any) {
      setError(formatApiDiagnostic(err, diagLang));
    } finally {
      setBusyActionId(null);
    }
  };

  const handleTogglePinPost = async (postId: string, currentPinned: boolean) => {
    setBusyActionId(postId);
    setError("");
    try {
      const updated = await patchAdminPostApi(postId, { pinned: !currentPinned }, uiLang);
      setOverview((prev) => {
        if (!prev) return prev;
        const nextPosts = prev.posts
          .map((p) => (p.id === postId ? { ...p, ...updated } : p))
          .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt);
        return { ...prev, posts: nextPosts };
      });
      notify(!currentPinned ? (ar ? "تم تثبيت المنشور 📌" : "Post pinned 📌") : ar ? "تم إلغاء التثبيت" : "Unpinned");
    } catch (err: any) {
      setError(formatApiDiagnostic(err, diagLang));
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeletePost = async (postId: string) => {
    setBusyActionId(postId);
    setError("");
    try {
      await deleteAdminPostApi(postId, uiLang);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              counts: { ...prev.counts, posts: Math.max(0, prev.counts.posts - 1) },
              posts: prev.posts.filter((p) => p.id !== postId)
            }
          : prev
      );
      notify(ar ? "تم حذف المنشور نهائياً ✓" : "Post deleted ✓");
    } catch (err: any) {
      setError(formatApiDiagnostic(err, diagLang));
    } finally {
      setBusyActionId(null);
    }
  };

  const handleToggleInstFlag = async (
    inst: AdminInstitutionItem,
    field: "isFeatured" | "isVerified"
  ) => {
    const actionKey = `inst_${inst.id}`;
    setBusyActionId(actionKey);
    setError("");
    try {
      const updated = await updateAdminInstitutionApi(
        inst.id,
        { [field]: !inst[field] },
        uiLang
      );
      setInstitutions((prev) => prev.map((row) => (row.id === inst.id ? updated : row)));
      notify(ar ? "تم تحديث بيانات الجامعة ✓" : "University updated ✓");
    } catch (err: any) {
      setError(formatApiDiagnostic(err, diagLang));
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCreateInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnivForm.nameAr.trim() || !newUnivForm.nameFr.trim() || !newUnivForm.shortName.trim()) {
      setError(ar ? "أدخل الاسم بالعربية والفرنسية والاختصار." : "Fill Arabic name, French name, and short name.");
      return;
    }
    setBusyActionId("create_univ");
    setError("");
    try {
      const created = await createAdminInstitutionApi(
        {
          nameAr: newUnivForm.nameAr.trim(),
          nameFr: newUnivForm.nameFr.trim(),
          shortName: newUnivForm.shortName.trim(),
          institutionType: newUnivForm.institutionType,
          wilayaCode: newUnivForm.wilayaCode.trim() || "31",
          officialWebsite: newUnivForm.officialWebsite.trim() || undefined
        },
        uiLang
      );
      setInstitutions((prev) => [created, ...prev]);
      setNewUnivForm({
        nameAr: "",
        nameFr: "",
        shortName: "",
        institutionType: "university",
        wilayaCode: "31",
        officialWebsite: ""
      });
      setNewUnivOpen(false);
      notify(ar ? "تمت إضافة الجامعة إلى الدليل ✓" : "University added ✓");
    } catch (err: any) {
      setError(formatApiDiagnostic(err, diagLang));
    } finally {
      setBusyActionId(null);
    }
  };

  if (!user) {
    return (
      <section className="research-card max-w-lg mx-auto p-6 space-y-4 text-center">
        <Lock className="w-8 h-8 mx-auto text-[var(--gold-dark)]" />
        <h1 className="text-lg font-extrabold text-[var(--text-primary)]">{t.adminTitle}</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">{t.adminSignInRequired}</p>
        {!authReady && (
          <p className="text-[11px] text-[var(--text-secondary)] inline-flex items-center justify-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{ar ? "جاري التحقق من الجلسة في الخلفية..." : "Checking session in background..."}</span>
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
    unanswered: ar ? "بدون إجابة" : "No answer"
  };

  const filteredUsers = (overview?.users || []).filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return [u.name, u.username, u.field, u.university].some((v) =>
      String(v || "").toLowerCase().includes(q)
    );
  });

  const filteredPosts = (overview?.posts || []).filter((p) => {
    if (postFilter === "moment") return p.kind === "moment";
    if (postFilter === "pinned") return Boolean(p.pinned);
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Header & Navigation */}
      <section className="research-card p-4 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[var(--gold-dark)]" />
              <span>{t.adminTitle}</span>
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
              {ar
                ? "إدارة المستخدمين (توثيق، مشرفون، حظر)، المنشورات واللحظات الجامعية، دليل الجامعات، وإحصائيات المنصة."
                : "Manage users (verify, moderators, suspend), posts & Campus Moments, universities directory, and platform analytics."}
            </p>
          </div>

          {adminView === "analytics" && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] self-start sm:self-auto">
              {([7, 30] as const).map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => setDays(win)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    days === win
                      ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-card)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {win === 7 ? t.adminFilter7d : t.adminFilter30d}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-card)]">
          {(
            [
              ["analytics", BarChart3, ar ? "الإحصائيات" : "Analytics"],
              ["users", Users, ar ? "إدارة المستخدمين" : "Users"],
              ["posts", Sparkles, ar ? "المنشورات واللحظات" : "Posts & Moments"],
              ["universities", Building2, ar ? "دليل الجامعات" : "Universities"]
            ] as const
          ).map(([key, Icon, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setAdminView(key)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                adminView === key
                  ? "bg-[#0E1546] text-[#F7EEDD] border border-[#D4AE74] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-[#D4AE74]" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      {statusNote && (
        <div role="status" className="research-card px-4 py-2.5 border-[var(--gold)] bg-[var(--tag-bg)] text-xs font-extrabold text-[var(--text-primary)]">
          {statusNote}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="research-card p-4 border-[var(--status-err)]/35 bg-[var(--status-err-bg)] text-xs font-semibold text-[var(--status-err)] flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadMetrics()}
            className="min-h-[32px] px-3 rounded-lg border border-[var(--status-err)]/40 bg-[var(--bg-card)] text-[var(--text-primary)] font-bold cursor-pointer shrink-0"
          >
            {t.retryBtn}
          </button>
        </div>
      )}

      {loading && (
        <div className="research-card p-6 flex items-center justify-center gap-2 text-sm text-[var(--text-secondary)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>...</span>
        </div>
      )}

      {adminView !== "analytics" && overview && !loading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: ar ? "الباحثون" : "Scholars", val: overview.counts.users },
            { label: ar ? "كل المنشورات" : "All Posts", val: overview.counts.posts },
            { label: ar ? "اللحظات الجامعية" : "Campus Moments", val: overview.counts.moments || 0 },
            { label: ar ? "غرف الدراسة" : "Study Rooms", val: overview.counts.rooms },
            { label: ar ? "المجموعات" : "Groups", val: overview.counts.groups },
            { label: ar ? "متصلون الآن" : "Online Now", val: overview.counts.online }
          ].map((stat) => (
            <div key={stat.label} className="research-card p-3.5 space-y-1">
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">{stat.label}</p>
              <p className="text-xl font-extrabold tabular-nums text-[var(--text-primary)]">{stat.val}</p>
            </div>
          ))}
        </div>
      )}

      {adminView === "users" && overview && !loading && (
        <section className="research-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--gold-dark)]" />
              <span>{ar ? "إدارة الحسابات والتوثيق والصلاحيات" : "User Verification, Moderators & Bans"}</span>
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={ar ? "ابحث بالاسم أو الجامعة أو المعرّف…" : "Search name, @handle, university…"}
                className="w-full min-h-[38px] ps-8 pe-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs text-[var(--text-primary)]"
              />
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">{t.adminEmptyTable}</p>
          ) : (
            <div className="divide-y divide-[var(--border-card)]">
              {filteredUsers.map((u) => (
                <div key={u.id} className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-extrabold text-[var(--text-primary)] truncate">{u.name}</span>
                      <span className="text-xs text-[var(--text-secondary)]" dir="ltr">@{u.username}</span>
                      {u.verified && <BadgeCheck className="w-4 h-4 text-blue-600 shrink-0" />}
                      {u.isInfluentialVerified && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#0E1546] text-[#F4D992] border border-[#D4AE74]">
                          <Award className="w-3 h-3 text-[#D4AE74]" />
                          <span>{getInfluentialVerifiedLabel(uiLang)}</span>
                        </span>
                      )}
                      {u.isModerator && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#0E1546] text-[#E5C793] border border-[#D4AE74]/60">
                          {ar ? "مشرف" : "Moderator"}
                        </span>
                      )}
                      {u.isProfessor && <GraduationCap className="w-4 h-4 text-[var(--gold-dark)] shrink-0" />}
                      {typeof u.xp === "number" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)]">
                          {u.xp} XP · {u.dailyXp ?? 0}/{u.dailyLimit ?? MAX_DAILY_XP}
                        </span>
                      )}
                      {u.banned && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-500/15 text-red-600 border border-red-500/35">
                          {ar ? "محظور" : "Banned"}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                      {[u.academicTitle, u.field, u.university].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busyActionId === u.id}
                      onClick={() => void handleToggleUserFlag(u.id, "verified", Boolean(u.verified))}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        u.verified
                          ? "border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                          : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      }`}
                    >
                      {u.verified ? (ar ? "موثّق ✓" : "Verified ✓") : ar ? "توثيق" : "Verify"}
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === u.id}
                      onClick={() =>
                        void handleToggleUserFlag(
                          u.id,
                          "influentialVerified",
                          Boolean(u.isInfluentialVerified)
                        )
                      }
                      className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                        u.isInfluentialVerified
                          ? "border-[#D4AE74] bg-[#0E1546] text-[#F4D992]"
                          : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      }`}
                    >
                      <Award className="w-3.5 h-3.5 text-[#D4AE74]" />
                      <span>
                        {u.isInfluentialVerified
                          ? ar
                            ? "مؤثر موثّق ✓"
                            : "Influential ✓"
                          : ar
                            ? "الطالب المؤثر"
                            : "Influential"}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === u.id}
                      onClick={() => void handleToggleUserFlag(u.id, "isModerator", Boolean(u.isModerator))}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        u.isModerator
                          ? "border-[#D4AE74] bg-[#0E1546] text-[#E5C793]"
                          : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      }`}
                    >
                      {u.isModerator ? (ar ? "مشرف ✓" : "Moderator ✓") : ar ? "تعيين مشرف" : "Set Mod"}
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === u.id}
                      onClick={() => void handleToggleUserFlag(u.id, "isProfessor", Boolean(u.isProfessor))}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        u.isProfessor
                          ? "border-[var(--gold)] bg-[var(--tag-bg)] text-[var(--gold-text)]"
                          : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      }`}
                    >
                      {u.isProfessor ? (ar ? "أستاذ ✓" : "Prof ✓") : ar ? "أستاذ" : "Professor"}
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === u.id}
                      onClick={() => void handleToggleUserFlag(u.id, "banned", Boolean(u.banned))}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                        u.banned
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-[var(--status-err)]/35 bg-[var(--status-err-bg)] text-[var(--status-err)]"
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>{u.banned ? (ar ? "فك الحظر" : "Unban") : ar ? "حظر" : "Ban"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {adminView === "posts" && overview && !loading && (
        <section className="research-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
              {ar ? "إدارة المنشورات واللحظات الجامعية" : "Posts & Campus Moments Moderation"}
            </h2>
            <div className="flex items-center gap-1.5">
              {(
                [
                  ["all", ar ? "الكل" : "All"],
                  ["moment", ar ? "اللحظات الجامعية" : "Campus Moments"],
                  ["pinned", ar ? "المثبّتة 📌" : "Pinned 📌"]
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPostFilter(k)}
                  className={`min-h-[32px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                    postFilter === k
                      ? "bg-[#0E1546] text-[#F7EEDD] border-[#D4AE74]"
                      : "bg-[var(--bg-surface)] border-[var(--border-card)] text-[var(--text-secondary)]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {filteredPosts.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">{t.adminEmptyTable}</p>
          ) : (
            <div className="divide-y divide-[var(--border-card)]">
              {filteredPosts.map((post) => (
                <div key={post.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <span className="font-bold text-[var(--text-primary)]">{post.authorName}</span>
                      <span dir="ltr">@{post.authorHandle}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-card)] text-[10px] font-bold">
                        {post.kind === "moment" ? (ar ? "✨ لحظة جامعية" : "✨ Moment") : post.kind}
                      </span>
                      {post.pinned && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--tag-bg)] border border-[#D4AE74]/60 text-[10px] font-extrabold text-[var(--gold-text)]">
                          📌 {ar ? "مثبّت" : "Pinned"}
                        </span>
                      )}
                      {typeof post.views === "number" && (
                        <span className="inline-flex items-center gap-1 text-[11px] tabular-nums">
                          <Eye className="w-3 h-3" /> {post.views}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">{post.title}</p>
                    {post.body && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{post.body}</p>
                    )}
                    {post.mediaUrl && !brokenMedia[post.id] && (
                      <div className="pt-1.5">
                        {post.mediaType === "video" ? (
                          <video
                            src={resolveAppAssetUrl(post.mediaUrl)}
                            controls
                            playsInline
                            preload="metadata"
                            onError={() =>
                              setBrokenMedia((prev) => ({ ...prev, [post.id]: true }))
                            }
                            className="max-h-44 rounded-xl border border-[var(--border-card)] bg-black"
                          />
                        ) : (
                          <img
                            src={resolveAppAssetUrl(post.mediaUrl)}
                            alt={post.title}
                            onError={() =>
                              setBrokenMedia((prev) => ({ ...prev, [post.id]: true }))
                            }
                            className="max-h-40 rounded-xl border border-[var(--border-card)] object-cover"
                          />
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busyActionId === post.id}
                      onClick={() => void handleTogglePinPost(post.id, Boolean(post.pinned))}
                      className={`min-h-[34px] px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                        post.pinned
                          ? "border-[#D4AE74] bg-[#0E1546] text-[#E5C793]"
                          : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                      <span>{post.pinned ? (ar ? "إلغاء التثبيت" : "Unpin") : ar ? "تثبيت" : "Pin"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === post.id}
                      onClick={() => void handleDeletePost(post.id)}
                      className="min-h-[34px] px-3 rounded-lg border border-[var(--status-err)]/35 bg-[var(--status-err-bg)] text-xs font-bold text-[var(--status-err)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{ar ? "حذف" : "Delete"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {adminView === "universities" && !loading && (
        <section className="research-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[var(--gold-dark)]" />
              <span>{ar ? "إدارة دليل الجامعات والمؤسسات" : "University Directory Management"}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="search"
                  value={instQuery}
                  onChange={(e) => setInstQuery(e.target.value)}
                  placeholder={ar ? "ابحث عن جامعة أو ولاية…" : "Filter institutions…"}
                  className="min-h-[36px] ps-8 pe-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs text-[var(--text-primary)]"
                />
              </div>
              <button
                type="button"
                disabled={instReadOnlyFallback}
                onClick={() => setNewUnivOpen((v) => !v)}
                className="btn-gold-gradient min-h-[36px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{ar ? "إضافة جامعة" : "Add University"}</span>
              </button>
            </div>
          </div>

          {instNotice && (
            <div className="rounded-xl border border-[var(--status-warn)]/40 bg-[var(--status-warn-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--status-warn)] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{instNotice}</span>
            </div>
          )}

          {newUnivOpen && !instReadOnlyFallback && (
            <form onSubmit={handleCreateInstitution} className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[#D4AE74]/55 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder={ar ? "اسم الجامعة بالعربية*" : "Arabic Name*"}
                value={newUnivForm.nameAr}
                onChange={(e) => setNewUnivForm((f) => ({ ...f, nameAr: e.target.value }))}
                className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] text-xs"
              />
              <input
                type="text"
                placeholder={ar ? "الاسم بالفرنسية*" : "French Name*"}
                value={newUnivForm.nameFr}
                onChange={(e) => setNewUnivForm((f) => ({ ...f, nameFr: e.target.value }))}
                className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] text-xs"
              />
              <input
                type="text"
                placeholder={ar ? "الاختصار (مثال: USTO)*" : "Short Name (e.g. USTO)*"}
                value={newUnivForm.shortName}
                onChange={(e) => setNewUnivForm((f) => ({ ...f, shortName: e.target.value }))}
                className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] text-xs"
              />
              <input
                type="text"
                placeholder={ar ? "رمز الولاية (مثال: 31)" : "Wilaya code (e.g. 31)"}
                value={newUnivForm.wilayaCode}
                onChange={(e) => setNewUnivForm((f) => ({ ...f, wilayaCode: e.target.value }))}
                className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] text-xs"
              />
              <input
                type="url"
                dir="ltr"
                placeholder={ar ? "الموقع الرسمي https://..." : "Official Website https://..."}
                value={newUnivForm.officialWebsite}
                onChange={(e) => setNewUnivForm((f) => ({ ...f, officialWebsite: e.target.value }))}
                className="sm:col-span-2 min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] text-xs"
              />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewUnivOpen(false)}
                  className="min-h-[34px] px-3 rounded-xl border border-[var(--border-card)] text-xs font-bold cursor-pointer"
                >
                  {ar ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={busyActionId === "create_univ"}
                  className="btn-gold-gradient min-h-[34px] px-4 rounded-xl text-xs font-extrabold cursor-pointer"
                >
                  {ar ? "حفظ وإضافة" : "Create"}
                </button>
              </div>
            </form>
          )}

          {instLoading ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{ar ? "جارٍ تحميل الجامعات…" : "Loading universities…"}</span>
            </div>
          ) : institutions.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              {ar ? "لا توجد مؤسسات مطابقة أو قاعدة بيانات الجامعات غير مهيأة حالياً." : "No matching institutions found."}
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-card)]">
              {institutions.slice(0, 50).map((inst) => (
                <div key={inst.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-extrabold text-[var(--text-primary)]">{ar ? inst.nameAr : inst.nameFr}</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-secondary)]">
                        {inst.shortName}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                      {ar ? inst.wilayaAr : inst.wilayaFr} · {inst.institutionType}
                      {inst.officialWebsite ? ` · ${inst.officialWebsite}` : ""}
                    </p>
                  </div>
                  {!instReadOnlyFallback && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busyActionId === `inst_${inst.id}`}
                        onClick={() => void handleToggleInstFlag(inst, "isVerified")}
                        className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          inst.isVerified
                            ? "border-blue-500/40 bg-blue-500/10 text-blue-600"
                            : "border-[var(--border-card)] bg-[var(--bg-surface)]"
                        }`}
                      >
                        {inst.isVerified ? (ar ? "موثّقة ✓" : "Verified ✓") : ar ? "توثيق" : "Verify"}
                      </button>
                      <button
                        type="button"
                        disabled={busyActionId === `inst_${inst.id}`}
                        onClick={() => void handleToggleInstFlag(inst, "isFeatured")}
                        className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          inst.isFeatured
                            ? "border-[#D4AE74] bg-[#0E1546] text-[#E5C793]"
                            : "border-[var(--border-card)] bg-[var(--bg-surface)]"
                        }`}
                      >
                        {inst.isFeatured ? (ar ? "بارزة ★" : "Featured ★") : ar ? "إبراز" : "Feature"}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {adminView === "analytics" && metrics && !loading && (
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
