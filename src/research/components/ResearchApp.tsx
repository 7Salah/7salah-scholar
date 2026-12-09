import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  Columns2,
  GraduationCap,
  History,
  Home,
  Loader2,
  LogIn,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  UserCircle2,
  Users
} from "lucide-react";
import type { Language as ProfileLanguage } from "../../profile/types";
import {
  completeEmailLinkSignIn,
  getPendingEmailForLink,
  initFirebaseAuthBackground,
  isEmailLinkCallbackInUrl,
  ScholarAuth
} from "../../lib/firebase";
import {
  askFollowUpQuestion,
  fetchQuotaStatus,
  fetchResearchBrief,
  generateStudyPlan,
  rewriteBriefLevel,
  syncAccountSession
} from "../api";
import { getStrings } from "../i18n";
import {
  clearAllHistory,
  deleteHistoryEntry,
  loadHistory,
  saveEntryToHistory
} from "../quality";
import {
  ALL_PLATFORMS,
  BriefLanguage,
  ExplanationLevel,
  FollowUpMessage,
  HistoryEntry,
  LevelVariant,
  QuotaStatus,
  ResearchBrief,
  StudyPlan,
  TimeWindow
} from "../types";
import { SearchForm } from "./SearchForm";

const AcademicBriefView = lazy(() =>
  import("./AcademicBriefView").then((m) => ({ default: m.AcademicBriefView }))
);
const AdminDashboard = lazy(() =>
  import("./AdminDashboard").then((m) => ({ default: m.AdminDashboard }))
);
const AuthModal = lazy(() =>
  import("./AuthModal").then((m) => ({ default: m.AuthModal }))
);
const BriefFeedbackBar = lazy(() =>
  import("./BriefFeedbackBar").then((m) => ({ default: m.BriefFeedbackBar }))
);
const CommunitySection = lazy(() =>
  import("./CommunitySection").then((m) => ({ default: m.CommunitySection }))
);
const CompareView = lazy(() =>
  import("./CompareView").then((m) => ({ default: m.CompareView }))
);
const FollowUpChat = lazy(() =>
  import("./FollowUpChat").then((m) => ({ default: m.FollowUpChat }))
);
const HistoryView = lazy(() =>
  import("./HistoryView").then((m) => ({ default: m.HistoryView }))
);
const LegalPage = lazy(() =>
  import("./LegalPage").then((m) => ({ default: m.LegalPage }))
);
const PremiumWaitlistPage = lazy(() =>
  import("./PremiumWaitlistPage").then((m) => ({ default: m.PremiumWaitlistPage }))
);
const ProfilePage = lazy(() =>
  import("../../profile/ProfilePage").then((m) => ({ default: m.ProfilePage }))
);
const SettingsModal = lazy(() =>
  import("./SettingsModal").then((m) => ({ default: m.SettingsModal }))
);
const StudyPlanPanel = lazy(() =>
  import("./StudyPlanPanel").then((m) => ({ default: m.StudyPlanPanel }))
);

type ActiveTab =
  | "research"
  | "compare"
  | "history"
  | "profile"
  | "premium"
  | "terms"
  | "privacy"
  | "admin";

const DEFAULT_GUEST_QUOTA: QuotaStatus = {
  isGuest: true,
  dailyLimit: 2,
  usedToday: 0,
  remainingToday: 2,
  resetAtUtc: ""
};

function activeBasePrefix(): string {
  if (typeof window !== "undefined") {
    const p = window.location.pathname;
    if (p === "/7salah-scholar" || p.startsWith("/7salah-scholar/")) {
      return "/7salah-scholar";
    }
  }
  return "";
}

function stripBasePrefix(pathname: string): string {
  let p = pathname || "/";
  if (p === "/7salah-scholar" || p.startsWith("/7salah-scholar/")) {
    p = p.slice("/7salah-scholar".length) || "/";
  }
  return p.replace(/\/+$/, "") || "/";
}

function tabFromPathname(pathname: string): ActiveTab {
  const clean = stripBasePrefix(pathname);
  if (clean === "/admin") return "admin";
  if (clean === "/profile" || clean.startsWith("/profile/")) return "profile";
  if (clean === "/compare") return "compare";
  if (clean === "/history") return "history";
  if (clean === "/premium") return "premium";
  if (clean === "/terms") return "terms";
  if (clean === "/privacy") return "privacy";
  return "research";
}

function tabFromLocation(): ActiveTab {
  if (typeof window === "undefined") return "research";
  const params = new URLSearchParams(window.location.search);
  const qTab = params.get("tab")?.trim().toLowerCase();
  if (
    qTab === "admin" ||
    qTab === "profile" ||
    qTab === "compare" ||
    qTab === "history" ||
    qTab === "premium" ||
    qTab === "terms" ||
    qTab === "privacy" ||
    qTab === "research"
  ) {
    return qTab;
  }
  return tabFromPathname(window.location.pathname);
}

function profileHandleFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const queryHandle = params.get("u")?.trim();
  if (queryHandle) return queryHandle;
  const clean = stripBasePrefix(window.location.pathname);
  if (clean.startsWith("/profile/")) {
    const seg = decodeURIComponent(clean.slice("/profile/".length)).trim();
    return seg || null;
  }
  return null;
}

function pathForTab(tab: ActiveTab, handle?: string | null): string {
  const prefix = activeBasePrefix();
  switch (tab) {
    case "admin":
      return `${prefix}/admin`;
    case "profile":
      return handle ? `${prefix}/profile?u=${encodeURIComponent(handle)}` : `${prefix}/profile`;
    case "compare":
      return `${prefix}/compare`;
    case "history":
      return `${prefix}/history`;
    case "premium":
      return `${prefix}/premium`;
    case "terms":
      return `${prefix}/terms`;
    case "privacy":
      return `${prefix}/privacy`;
    default:
      return `${prefix}/research`;
  }
}

const LazySectionFallback: React.FC = () => (
  <div className="research-card p-5 sm:p-6 space-y-4">
    <div className="flex items-center gap-3">
      <div className="skeleton-box w-10 h-10 rounded-full shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="skeleton-box h-4 w-2/5" />
        <div className="skeleton-box h-3 w-1/3" />
      </div>
    </div>
    <div className="skeleton-box h-20 w-full" />
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="skeleton-box h-24 w-full" />
      <div className="skeleton-box h-24 w-full" />
    </div>
  </div>
);

export const ResearchApp: React.FC = () => {
  const [uiLang, setUiLang] = useState<BriefLanguage>(() => {
    try {
      const saved = localStorage.getItem("7s_lang");
      if (saved === "en") return "en";
    } catch {}
    return "ar";
  });
  const [profileLang, setProfileLang] = useState<ProfileLanguage>(() => {
    try {
      const saved = localStorage.getItem("7s_lang");
      if (saved === "en" || saved === "fr" || saved === "ar") return saved;
    } catch {}
    return "ar";
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("7s_theme");
      if (saved === "dark") return true;
      if (saved === "light") return false;
      return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)")?.matches;
    } catch {
      return false;
    }
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => tabFromLocation());
  const fullPlatformHref = activeBasePrefix()
    ? `${activeBasePrefix()}/legacy-platform.html`
    : "/";
  const [profileHandle, setProfileHandle] = useState<string | null>(() =>
    profileHandleFromLocation()
  );

  // Immediate guest-first state; background auth updates UI silently when ready
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingEmailLinkPrompt, setPendingEmailLinkPrompt] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [welcomeBanner, setWelcomeBanner] = useState<string | null>(null);
  const [researchToast, setResearchToast] = useState<string | null>(null);
  const [quota, setQuota] = useState<QuotaStatus | null>(DEFAULT_GUEST_QUOTA);

  const showResearchToast = useCallback((msg: string) => {
    setResearchToast(msg);
  }, []);

  useEffect(() => {
    if (!researchToast) return;
    const id = window.setTimeout(() => setResearchToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [researchToast]);

  // Search form state
  const [topic, setTopic] = useState("");
  const [timeWindow, setTimeWindow] = useState<TimeWindow>("any");
  const [level, setLevel] = useState<ExplanationLevel>("student");
  const [includeCommunity, setIncludeCommunity] = useState<boolean>(true);
  const [platforms] = useState<string[]>([...ALL_PLATFORMS]);

  // Active brief & tools state
  const [loadingBrief, setLoadingBrief] = useState(false);
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);
  const [briefError, setBriefError] = useState("");
  const [briefRateLimited, setBriefRateLimited] = useState(false);
  const [briefDailyLimitHit, setBriefDailyLimitHit] = useState(false);

  const [currentBrief, setCurrentBrief] = useState<ResearchBrief | null>(null);
  const [activeLevel, setActiveLevel] = useState<ExplanationLevel>("student");
  const [levelCache, setLevelCache] = useState<Partial<Record<ExplanationLevel, LevelVariant>>>(
    {}
  );
  const [switchingLevel, setSwitchingLevel] = useState(false);

  const [followUps, setFollowUps] = useState<FollowUpMessage[]>([]);
  const [askingFollowUp, setAskingFollowUp] = useState(false);

  const [studyPlan, setStudyPlan] = useState<StudyPlan | null>(null);
  const [generatingStudyPlan, setGeneratingStudyPlan] = useState(false);

  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const resultsAnchorRef = useRef<HTMLDivElement | null>(null);
  const startupLoggedRef = useRef(false);

  const t = getStrings(uiLang);

  const navigateTab = useCallback((nextTab: ActiveTab, nextProfileHandle: string | null = null) => {
    setActiveTab(nextTab);
    if (nextTab === "profile") {
      setProfileHandle(nextProfileHandle);
    }
    if (typeof window !== "undefined") {
      const targetPath = pathForTab(nextTab, nextTab === "profile" ? nextProfileHandle : null);
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetPath) {
        window.history.pushState({}, "", targetPath);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    if (!startupLoggedRef.current) {
      startupLoggedRef.current = true;
      console.info("[7Salah Startup] 3/6 Main UI rendered immediately in guest mode.");
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      setActiveTab(tabFromLocation());
      setProfileHandle(profileHandleFromLocation());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const activeDocLang = activeTab === "profile" ? profileLang : uiLang;
    document.documentElement.lang = activeDocLang;
    document.documentElement.dir = activeDocLang === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem("7s_lang", activeDocLang);
    } catch {}
  }, [uiLang, profileLang, activeTab]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    document.documentElement.setAttribute("data-theme", darkMode ? "dark" : "light");
    try {
      localStorage.setItem("7s_theme", darkMode ? "dark" : "light");
    } catch {}
  }, [darkMode]);

  const refreshQuota = useCallback(
    async (signedInUser: User | null) => {
      try {
        if (signedInUser) {
          const res = await syncAccountSession(uiLang);
          setQuota(res.quota);
          setIsAdmin(Boolean(res.isAdmin));
        } else {
          setIsAdmin(false);
          const res = await fetchQuotaStatus(uiLang);
          setQuota(res.quota);
        }
        console.info("[7Salah Startup] 6/6 Quota sync complete.");
      } catch (err) {
        if (!signedInUser) setIsAdmin(false);
        console.warn("[7Salah Startup] 6/6 Quota sync fell back to guest defaults:", err);
      }
    },
    [uiLang]
  );

  // Load Firebase Auth and quota completely in the background after initial guest render
  useEffect(() => {
    let active = true;
    const authSafetyTimer = window.setTimeout(() => {
      if (!active) return;
      setAuthReady((prev) => {
        if (!prev) {
          console.warn("[7Salah Startup] Auth check timed out after 8s; continuing in guest mode.");
        }
        return true;
      });
    }, 8000);

    const unsub = ScholarAuth.onChange(async (nextUser) => {
      if (!active) return;
      window.clearTimeout(authSafetyTimer);
      setUser(nextUser);
      if (nextUser?.email?.toLowerCase() === "208sportiv@gmail.com" && nextUser?.emailVerified) {
        setIsAdmin(true);
      }
      setAuthReady(true);

      if (nextUser) {
        try {
          const fsService = await import("../firestoreService");
          await fsService.ensureUserAccount(nextUser, uiLang);
          const cloudEntries = await fsService.loadUserBriefsFromFirestore(nextUser.uid);
          if (active && cloudEntries.length > 0) {
            setHistory(cloudEntries);
          }
        } catch (err) {
          console.warn("[7Salah Startup] Background Firestore sync skipped:", err);
        }
      } else {
        setHistory(loadHistory());
      }
      void refreshQuota(nextUser);
    });

    // Trigger non-blocking background initialization
    initFirebaseAuthBackground();

    if (isEmailLinkCallbackInUrl()) {
      const savedEmail = getPendingEmailForLink();
      if (savedEmail) {
        void completeEmailLinkSignIn(savedEmail).catch(() => {
          if (!active) return;
          setPendingEmailLinkPrompt(true);
          setAuthModalOpen(true);
        });
      } else {
        setPendingEmailLinkPrompt(true);
        setAuthModalOpen(true);
      }
    }

    // Immediate non-blocking guest quota fetch
    void refreshQuota(ScholarAuth.getUser());

    return () => {
      active = false;
      unsub();
      window.clearTimeout(authSafetyTimer);
    };
  }, [refreshQuota, uiLang]);

  useEffect(() => {
    if (!loadingBrief) {
      setLoadingStepIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setLoadingStepIdx((prev) => (prev + 1) % 3);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [loadingBrief]);

  const syncEntryToHistory = (
    brief: ResearchBrief,
    nextCache: Partial<Record<ExplanationLevel, LevelVariant>>,
    nextFollowUps: FollowUpMessage[],
    nextPlan: StudyPlan | null
  ) => {
    if (!brief || typeof brief !== "object" || !brief.id) return;
    const entry: HistoryEntry = {
      brief,
      levelCache: nextCache,
      followUps: nextFollowUps,
      studyPlan: nextPlan
    };
    const updated = saveEntryToHistory(entry);
    setHistory(updated);

    if (user?.uid) {
      void import("../firestoreService")
        .then((fsService) => fsService.saveUserBriefToFirestore(user.uid, entry))
        .catch(() => {});
    }
  };

  const runSearch = async (overrideTopic?: string) => {
    const queryTopic = (overrideTopic ?? topic).trim();
    if (queryTopic.length < 2 || loadingBrief) return;

    if (overrideTopic !== undefined) {
      setTopic(queryTopic);
    }
    navigateTab("research");
    setLoadingBrief(true);
    setBriefError("");
    setBriefRateLimited(false);
    setBriefDailyLimitHit(false);

    try {
      const result = await fetchResearchBrief(
        {
          topic: queryTopic,
          timeWindow,
          level,
          includeCommunity,
          platforms,
          lang: "auto"
        },
        uiLang
      );

      if (result?.quota) setQuota(result.quota);
      const brief = result?.brief;
      if (!brief || typeof brief !== "object") {
        throw new Error(t.genericError);
      }

      const initialCache: Partial<Record<ExplanationLevel, LevelVariant>> = {
        [brief.level]: {
          level: brief.level,
          summary: brief.summary,
          themes: brief.themes,
          contradictions: brief.contradictions,
          notFoundAndLimits: brief.notFoundAndLimits,
          researchGaps: brief.researchGaps
        }
      };

      setCurrentBrief(brief);
      setActiveLevel(brief.level);
      setLevelCache(initialCache);
      setFollowUps([]);
      setStudyPlan(null);
      syncEntryToHistory(brief, initialCache, [], null);

      setTimeout(() => {
        resultsAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    } catch (err: any) {
      if (err?.quota) setQuota(err.quota);
      const isDailyLimit = err?.code === "DAILY_LIMIT_REACHED";
      setBriefDailyLimitHit(isDailyLimit);
      setBriefError(isDailyLimit ? t.dailyLimitReachedMsg : err?.message || t.genericError);
      setBriefRateLimited(err?.status === 429 || err?.code === "RATE_LIMIT");
    } finally {
      setLoadingBrief(false);
    }
  };

  const handleSwitchLevel = async (targetLevel: ExplanationLevel) => {
    if (!currentBrief || switchingLevel || targetLevel === activeLevel) return;

    if (levelCache[targetLevel]) {
      setActiveLevel(targetLevel);
      return;
    }

    setSwitchingLevel(true);
    setBriefError("");
    try {
      const variant = await rewriteBriefLevel(currentBrief, targetLevel, uiLang);
      const nextCache = { ...levelCache, [targetLevel]: variant };
      setLevelCache(nextCache);
      setActiveLevel(targetLevel);
      syncEntryToHistory(currentBrief, nextCache, followUps, studyPlan);
    } catch (err: any) {
      setBriefError(err?.message || t.genericError);
    } finally {
      setSwitchingLevel(false);
    }
  };

  const handleAskFollowUp = async (question: string) => {
    if (!currentBrief || askingFollowUp) return;

    const userMsg: FollowUpMessage = {
      id: `q_${Date.now()}`,
      role: "user",
      text: question
    };
    const optimistic = [...followUps, userMsg];
    setFollowUps(optimistic);
    setAskingFollowUp(true);

    try {
      const res = await askFollowUpQuestion(currentBrief, question, optimistic, uiLang);
      const assistantMsg: FollowUpMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        text: res.answer,
        foundInBrief: res.foundInBrief,
        suggestedNewSearchQuery: res.suggestedNewSearchQuery,
        citedSourceIds: res.citedSourceIds
      };
      const updatedMsgs = [...optimistic, assistantMsg];
      setFollowUps(updatedMsgs);
      syncEntryToHistory(currentBrief, levelCache, updatedMsgs, studyPlan);
    } catch (err: any) {
      const errMsg: FollowUpMessage = {
        id: `e_${Date.now()}`,
        role: "assistant",
        text: err?.message || t.genericError
      };
      setFollowUps([...optimistic, errMsg]);
    } finally {
      setAskingFollowUp(false);
    }
  };

  const handleGenerateStudyPlan = async () => {
    if (!currentBrief || generatingStudyPlan) return;
    if (studyPlan) return;

    setGeneratingStudyPlan(true);
    setBriefError("");
    try {
      const plan = await generateStudyPlan(currentBrief, uiLang);
      setStudyPlan(plan);
      syncEntryToHistory(currentBrief, levelCache, followUps, plan);
    } catch (err: any) {
      setBriefError(err?.message || t.genericError);
    } finally {
      setGeneratingStudyPlan(false);
    }
  };

  const handleOpenHistoryEntry = (entry: HistoryEntry) => {
    if (!entry || !entry.brief) return;
    setCurrentBrief(entry.brief);
    setTopic(entry.brief.topic || "");
    setTimeWindow(entry.brief.timeWindow || "any");
    setLevel(entry.brief.level || "student");
    setActiveLevel(entry.brief.level || "student");
    setLevelCache(entry.levelCache || {});
    setFollowUps(entry.followUps || []);
    setStudyPlan(entry.studyPlan || null);
    setBriefError("");
    navigateTab("research");
  };

  const handleDeleteHistoryEntry = (briefId: string) => {
    setHistory(deleteHistoryEntry(briefId));
    if (user?.uid) {
      void import("../firestoreService")
        .then((fsService) => fsService.deleteUserBriefFromFirestore(user.uid, briefId))
        .catch(() => {});
    }
  };

  const handleClearAllHistory = () => {
    setHistory(clearAllHistory());
    if (user?.uid) {
      void import("../firestoreService")
        .then((fsService) => fsService.clearAllUserBriefsFromFirestore(user.uid))
        .catch(() => {});
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)] pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0">
      {/* Top App Bar — Clean Brand + Verified Admin / Account */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-card)] bg-[var(--bg-card)]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigateTab("research")}
            className="flex items-center gap-2.5 text-start shrink-0 whitespace-nowrap cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-[var(--navy-deep)] text-[var(--gold)] flex items-center justify-center border border-[var(--gold)]/55 shadow-xs">
              <GraduationCap className="w-5 h-5" />
            </span>
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
              {t.brandName}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigateTab("admin")}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === "admin"
                    ? "border-[var(--gold)] bg-[var(--navy-deep)] text-[#F7EEDD]"
                    : "border-[var(--gold)]/55 bg-[var(--tag-bg)] text-[var(--gold-text)] hover:border-[var(--gold)]"
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-[var(--gold-dark)]" />
                <span>{uiLang === "ar" ? "لوحة المسؤول" : "Admin"}</span>
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => navigateTab("profile", null)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === "profile"
                    ? "border-[var(--gold)] bg-[var(--navy-deep)] text-[#F7EEDD]"
                    : "border-[var(--gold)]/55 bg-[var(--tag-bg)] text-[var(--tag-text)] hover:border-[var(--gold)]"
                }`}
              >
                <UserCircle2 className="w-4 h-4" />
                <span>{user.displayName?.split(/\s+/)[0] || t.accountBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPendingEmailLinkPrompt(false);
                  setAuthModalOpen(true);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl btn-gold-gradient text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t.signInBtn}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Desktop Sub-Navigation Bar (outside clean <header>) */}
      <nav
        aria-label="Primary navigation"
        className="hidden md:block border-b border-[var(--border-card)] bg-[var(--bg-surface)]/80 backdrop-blur-sm"
      >
        <div className="max-w-5xl mx-auto px-6 py-2 flex items-center gap-1.5 overflow-x-auto">
          <a
            href={fullPlatformHref}
            className="min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition-colors"
          >
            <Home className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            <span>{t.navFullPlatform}</span>
          </a>
          <a
            href={`${fullPlatformHref}#tab=univ`}
            className="min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition-colors"
          >
            <GraduationCap className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            <span>{profileLang === "ar" ? "الجامعات" : profileLang === "fr" ? "Universités" : "Universities"}</span>
          </a>
          <button
            type="button"
            onClick={() => navigateTab("research")}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "research"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-card)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>{t.navResearch}</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTab("compare")}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "compare"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-card)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>{t.navCompare}</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTab("history")}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "history"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-card)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>{t.navHistory}</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTab("premium")}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "premium"
                ? "bg-[var(--bg-card)] text-[var(--gold-text)] shadow-xs border border-[var(--gold)]/60"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            <span>{t.navPremium}</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTab("profile", null)}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "profile"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--gold)]/60"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <UserIcon className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            <span>{t.navProfile}</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigateTab("admin")}
              className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === "admin"
                  ? "bg-[#0E1546] text-[#F7EEDD] shadow-xs border border-[#D4AE74]"
                  : "text-[var(--gold-text)] hover:bg-[var(--tag-bg)] border border-[var(--gold)]/45"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
              <span>{uiLang === "ar" ? "لوحة المسؤول" : "Admin"}</span>
            </button>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <main
        className={
          activeTab === "profile"
            ? "flex-1 w-full max-w-5xl mx-auto px-1.5 sm:px-6 py-3 sm:py-6 space-y-5"
            : "flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-5"
        }
      >
        {welcomeBanner && (
          <div
            role="status"
            className="research-card px-4 py-3 border-[var(--gold)]/55 bg-[var(--tag-bg)] text-xs sm:text-sm font-bold text-[var(--text-primary)] flex items-center justify-between gap-3"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--gold-dark)] shrink-0" />
              <span>{welcomeBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setWelcomeBanner(null)}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 py-0.5 rounded-md"
            >
              ×
            </button>
          </div>
        )}

        <div key={activeTab} className="animate-page-enter space-y-5">
        {activeTab === "research" && (
          <>
            <SearchForm
              uiLang={uiLang}
              topic={topic}
              onTopicChange={setTopic}
              timeWindow={timeWindow}
              onTimeWindowChange={setTimeWindow}
              level={level}
              onLevelChange={setLevel}
              includeCommunity={includeCommunity}
              onIncludeCommunityChange={setIncludeCommunity}
              loading={loadingBrief}
              quota={quota}
              userName={user?.displayName || user?.email?.split("@")[0] || null}
              onOpenAuth={() => {
                setPendingEmailLinkPrompt(false);
                setAuthModalOpen(true);
              }}
              onSubmit={() => runSearch()}
            />

            {/* Calm Loading State with Shimmering Brief Skeleton */}
            {loadingBrief && (
              <div className="space-y-4 animate-page-enter">
                <section
                  aria-live="polite"
                  className="research-card p-5 sm:p-6 space-y-3 border-[var(--gold)]/45"
                >
                  <div className="flex items-center gap-3">
                    <Loader2 className="w-5 h-5 text-[var(--gold-dark)] animate-spin shrink-0" />
                    <p className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                      {t.loadingSteps[loadingStepIdx]}
                    </p>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{t.loadingCalmNote}</p>
                </section>

                <div className="research-card p-5 sm:p-6 space-y-4" aria-hidden="true">
                  <div className="flex flex-wrap gap-2">
                    <div className="skeleton-box h-5 w-20" />
                    <div className="skeleton-box h-5 w-24" />
                  </div>
                  <div className="skeleton-box h-7 w-3/4" />
                  <div className="space-y-2 pt-2">
                    <div className="skeleton-box h-3.5 w-full" />
                    <div className="skeleton-box h-3.5 w-11/12" />
                    <div className="skeleton-box h-3.5 w-4/5" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                    <div className="skeleton-box h-24 w-full" />
                    <div className="skeleton-box h-24 w-full" />
                    <div className="skeleton-box h-24 w-full" />
                  </div>
                </div>
              </div>
            )}

            {/* Friendly Error State */}
            {briefError && !loadingBrief && (
              <section
                role="alert"
                className="research-card p-4 sm:p-5 border-[var(--status-err)]/40 bg-[var(--status-err-bg)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 text-sm font-medium text-[var(--status-err)]">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{briefError}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                  {briefDailyLimitHit && !user && (
                    <button
                      type="button"
                      onClick={() => {
                        setPendingEmailLinkPrompt(false);
                        setAuthModalOpen(true);
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg btn-gold-gradient text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{t.signInForFiveBtn}</span>
                    </button>
                  )}
                  {!briefDailyLimitHit && topic.trim().length >= 2 && (
                    <button
                      type="button"
                      onClick={() => runSearch()}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--status-err)]/35 text-xs font-bold text-[var(--status-err)] inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{briefRateLimited ? t.tryAgainLaterBtn : t.retryBtn}</span>
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Active Brief Output */}
            {currentBrief && !loadingBrief && (
              <Suspense fallback={<LazySectionFallback />}>
                <div
                  ref={resultsAnchorRef}
                  dir={currentBrief.language === "ar" ? "rtl" : "ltr"}
                  className="animate-page-enter space-y-5"
                >
                  <AcademicBriefView
                    uiLang={uiLang}
                    brief={currentBrief}
                    user={user}
                    activeLevel={activeLevel}
                    levelCache={levelCache}
                    switchingLevel={switchingLevel}
                    onSwitchLevel={handleSwitchLevel}
                    onKeywordSearch={(kw) => runSearch(kw)}
                    onGenerateStudyPlan={handleGenerateStudyPlan}
                    generatingStudyPlan={generatingStudyPlan}
                    hasStudyPlan={Boolean(studyPlan)}
                    onNotify={showResearchToast}
                  />

                  <BriefFeedbackBar
                    uiLang={uiLang}
                    briefId={currentBrief.id}
                    topic={currentBrief.topic}
                    briefLang={currentBrief.language}
                    user={user}
                  />

                  {studyPlan && (
                    <StudyPlanPanel
                      uiLang={uiLang}
                      plan={studyPlan}
                      sources={currentBrief.sources}
                    />
                  )}

                  <CommunitySection uiLang={uiLang} community={currentBrief.community} />

                  <FollowUpChat
                    uiLang={uiLang}
                    brief={currentBrief}
                    messages={followUps}
                    loading={askingFollowUp}
                    onAsk={handleAskFollowUp}
                    onTriggerNewSearch={(q) => runSearch(q)}
                  />
                </div>
              </Suspense>
            )}
          </>
        )}

        {activeTab === "compare" && (
          <Suspense fallback={<LazySectionFallback />}>
            <CompareView
              uiLang={uiLang}
              history={history}
              onSaveToHistory={(brief) => syncEntryToHistory(brief, {}, [], null)}
              onQuotaUpdate={(q) => setQuota(q)}
            />
          </Suspense>
        )}

        {activeTab === "history" && (
          <Suspense fallback={<LazySectionFallback />}>
            <HistoryView
              uiLang={uiLang}
              history={history}
              onOpenEntry={handleOpenHistoryEntry}
              onDeleteEntry={handleDeleteHistoryEntry}
              onClearAll={handleClearAllHistory}
            />
          </Suspense>
        )}

        {activeTab === "premium" && (
          <Suspense fallback={<LazySectionFallback />}>
            <PremiumWaitlistPage uiLang={uiLang} user={user} />
          </Suspense>
        )}

        {(activeTab === "terms" || activeTab === "privacy") && (
          <Suspense fallback={<LazySectionFallback />}>
            <LegalPage
              uiLang={uiLang}
              kind={activeTab}
              onBack={() => navigateTab("research")}
            />
          </Suspense>
        )}

        {activeTab === "profile" && (
          <Suspense fallback={<LazySectionFallback />}>
            <ProfilePage
              user={user}
              lang={profileLang}
              darkMode={darkMode}
              isAdmin={isAdmin}
              history={history}
              targetHandle={profileHandle}
              onChangeLang={(next) => {
                setProfileLang(next);
                if (next === "ar" || next === "en") {
                  setUiLang(next);
                }
                try {
                  localStorage.setItem("7s_lang", next);
                } catch {}
              }}
              onToggleDarkMode={(nextDark) => {
                setDarkMode((prev) => (typeof nextDark === "boolean" ? nextDark : !prev));
              }}
              onOpenAuth={() => {
                setPendingEmailLinkPrompt(false);
                setAuthModalOpen(true);
              }}
              onOpenAdmin={() => navigateTab("admin")}
              onOpenResearchEntry={handleOpenHistoryEntry}
              onBackToResearch={() => navigateTab("research")}
              onSelectProfileHandle={(handle) => navigateTab("profile", handle)}
              onOpenTerms={() => navigateTab("terms")}
              onOpenPrivacy={() => navigateTab("privacy")}
              onAccountDeleted={() => {
                setHistory([]);
                setCurrentBrief(null);
                void refreshQuota(null);
              }}
            />
          </Suspense>
        )}

        {activeTab === "admin" && (
          <Suspense fallback={<LazySectionFallback />}>
            <AdminDashboard
              uiLang={uiLang}
              user={user}
              authReady={authReady}
              onOpenAuth={() => {
                setPendingEmailLinkPrompt(false);
                setAuthModalOpen(true);
              }}
            />
          </Suspense>
        )}
        </div>
      </main>

      {/* Non-blocking Research Toast Feedback */}
      {researchToast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-20 md:bottom-6 inset-x-4 mx-auto w-fit z-50 max-w-md px-4 py-2.5 rounded-2xl bg-[#050A2E] text-[#F7EEDD] border border-[#D4AE74] shadow-xl text-xs sm:text-sm font-bold text-center"
        >
          {researchToast}
        </div>
      )}

      {/* Footer with AI Verification Disclaimer & Privacy/Terms/Premium Links */}
      <footer className="border-t border-[var(--border-card)] bg-[var(--bg-card)]/70 py-5 px-4 text-center space-y-2">
        <p className="max-w-3xl mx-auto text-xs font-medium text-[var(--text-secondary)]">
          {t.footerDisclaimer}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-[var(--text-secondary)]">
          <button
            type="button"
            onClick={() => navigateTab("terms")}
            className="hover:text-[var(--text-primary)] hover:underline"
          >
            {t.footerTermsLink}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => navigateTab("privacy")}
            className="hover:text-[var(--text-primary)] hover:underline"
          >
            {t.footerPrivacyLink}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => navigateTab("premium")}
            className="hover:text-[var(--gold-text)] hover:underline"
          >
            {t.footerPremiumLink}
          </button>
        </div>
      </footer>

      {/* Fixed Bottom Navigation Bar on mobile (<768px) — Strictly 5 Unified Tabs */}
      <nav
        aria-label="Mobile navigation"
        dir={profileLang === "ar" ? "rtl" : "ltr"}
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-card)] bg-[var(--bg-card)]/95 backdrop-blur-md pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 gap-1 px-1 pt-1.5">
          <a
            href={`${fullPlatformHref}#tab=home`}
            className="min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10.5px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent transition-colors text-center leading-tight"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">
              {profileLang === "ar" ? "الرئيسية" : profileLang === "fr" ? "Accueil" : "Home"}
            </span>
          </a>

          <button
            type="button"
            onClick={() => navigateTab("research")}
            aria-current={
              activeTab === "research" || activeTab === "compare" || activeTab === "history" || activeTab === "premium"
                ? "page"
                : undefined
            }
            className={`min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10.5px] font-bold transition-colors cursor-pointer text-center leading-tight ${
              activeTab === "research" || activeTab === "compare" || activeTab === "history" || activeTab === "premium"
                ? "bg-[var(--tag-bg)] text-[var(--gold-text)] border border-[var(--gold)]/45 shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
            }`}
          >
            <Search className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">
              {profileLang === "ar" ? "بحث" : profileLang === "fr" ? "Recherche" : "Search"}
            </span>
          </button>

          <a
            href={`${fullPlatformHref}#tab=univ`}
            className="min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10.5px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent transition-colors text-center leading-tight"
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">
              {profileLang === "ar" ? "الجامعات" : profileLang === "fr" ? "Universités" : "Universities"}
            </span>
          </a>

          <a
            href={`${fullPlatformHref}#tab=com`}
            className="min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10.5px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent transition-colors text-center leading-tight"
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">
              {profileLang === "ar" ? "المجتمع" : profileLang === "fr" ? "Communauté" : "Community"}
            </span>
          </a>

          <button
            type="button"
            onClick={() => navigateTab("profile", null)}
            aria-current={activeTab === "profile" ? "page" : undefined}
            className={`min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10.5px] font-bold transition-colors cursor-pointer text-center leading-tight ${
              activeTab === "profile"
                ? "bg-[var(--tag-bg)] text-[var(--gold-text)] border border-[var(--gold)]/55 shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
            }`}
          >
            <UserIcon className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">
              {profileLang === "ar" ? "حسابي" : profileLang === "fr" ? "Compte" : "Account"}
            </span>
          </button>
        </div>
      </nav>

      {authModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            open={authModalOpen}
            uiLang={uiLang}
            pendingEmailLinkCallback={pendingEmailLinkPrompt}
            onClose={() => {
              setAuthModalOpen(false);
              setPendingEmailLinkPrompt(false);
            }}
            onSuccess={() => {
              const signedUser = ScholarAuth.getUser();
              const label = signedUser?.displayName?.split(/\s+/)[0] || signedUser?.email?.split("@")[0] || "";
              setWelcomeBanner(
                uiLang === "ar"
                  ? `مرحباً بك${label ? ` يا ${label}` : ""} في 7Salah Scholar — نتمنى لك رحلة علمية وبحثية مثمرة!`
                  : `Welcome${label ? `, ${label},` : ""} to 7Salah Scholar — wishing you a productive research journey!`
              );
              window.setTimeout(() => setWelcomeBanner(null), 5000);
              void refreshQuota(signedUser);
            }}
          />
        </Suspense>
      )}

      {settingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            open={settingsOpen}
            uiLang={uiLang}
            user={user}
            quota={quota}
            onClose={() => setSettingsOpen(false)}
            onOpenProfile={() => navigateTab("profile", null)}
            onOpenPremium={() => navigateTab("premium")}
            onAccountDeleted={() => {
              setHistory([]);
              setCurrentBrief(null);
              void refreshQuota(null);
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
