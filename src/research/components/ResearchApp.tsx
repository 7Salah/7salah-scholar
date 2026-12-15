import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  Clapperboard,
  Columns2,
  GraduationCap,
  History,
  Home,
  Loader2,
  LogIn,
  MessageSquare,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  UserCircle2,
  Users
} from "lucide-react";
import {
  completeEmailLinkSignIn,
  getPendingEmailForLink,
  initFirebaseAuthBackground,
  isEmailLinkCallbackInUrl,
  ScholarAuth
} from "../../lib/firebase";
import { SplashIntro } from "../../components/SplashIntro";
import { toBriefLanguage, useAppLanguage } from "../../lib/languageStore";
import { awardClientDailyXp } from "../../lib/scholarIntegrity";
import { REELS_ENABLED } from "../../lib/swrFetch";
import {
  askFollowUpQuestion,
  fetchQuotaStatus,
  fetchResearchBrief,
  generateStudyPlan,
  readCachedResearchBrief,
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

// Preloadable dynamic imports for all main tab routes & tools
const loadHomeTab = () => import("../../tabs/HomeTab").then((m) => ({ default: m.HomeTab }));
const loadUniversitiesTab = () =>
  import("../../tabs/UniversitiesTab").then((m) => ({ default: m.UniversitiesTab }));
const loadCommunityTab = () =>
  import("../../tabs/CommunityTab").then((m) => ({ default: m.CommunityTab }));
const loadReelsViewer = () =>
  import("../../components/ReelsViewer").then((m) => ({ default: m.ReelsViewer }));
const loadProfilePage = () =>
  import("../../profile/ProfilePage").then((m) => ({ default: m.ProfilePage }));
const loadChatTab = () => import("../../tabs/ChatTab").then((m) => ({ default: m.ChatTab }));
const loadAcademicBriefView = () =>
  import("./AcademicBriefView").then((m) => ({ default: m.AcademicBriefView }));
const loadCompareView = () =>
  import("./CompareView").then((m) => ({ default: m.CompareView }));
const loadHistoryView = () =>
  import("./HistoryView").then((m) => ({ default: m.HistoryView }));

const HomeTab = lazy(loadHomeTab);
const UniversitiesTab = lazy(loadUniversitiesTab);
const CommunityTab = lazy(loadCommunityTab);
const ReelsViewer = lazy(loadReelsViewer);
const ProfilePage = lazy(loadProfilePage);
const ChatTab = lazy(loadChatTab);
const AcademicBriefView = lazy(loadAcademicBriefView);
const CompareView = lazy(loadCompareView);
const HistoryView = lazy(loadHistoryView);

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
const FollowUpChat = lazy(() =>
  import("./FollowUpChat").then((m) => ({ default: m.FollowUpChat }))
);
const LegalPage = lazy(() =>
  import("./LegalPage").then((m) => ({ default: m.LegalPage }))
);
const PremiumWaitlistPage = lazy(() =>
  import("./PremiumWaitlistPage").then((m) => ({ default: m.PremiumWaitlistPage }))
);
const SettingsModal = lazy(() =>
  import("./SettingsModal").then((m) => ({ default: m.SettingsModal }))
);
const StudyPlanPanel = lazy(() =>
  import("./StudyPlanPanel").then((m) => ({ default: m.StudyPlanPanel }))
);

type ActiveTab =
  | "home"
  | "research"
  | "universities"
  | "community"
  | "chat"
  | "reels"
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

function normalizeTabToken(raw?: string | null): ActiveTab | null {
  const tok = (raw || "").trim().toLowerCase();
  if (!tok) return null;
  if (tok === "home") return "home";
  if (tok === "univ" || tok === "universities") return "universities";
  if (tok === "com" || tok === "community") return "community";
  if (tok === "chat" || tok === "messages" || tok === "messaging") return "chat";
  if (tok === "reels" || tok === "reel") return "reels";
  if (tok === "res" || tok === "research" || tok === "search") return "research";
  if (tok === "me" || tok === "profile" || tok === "account") return "profile";
  if (tok === "compare") return "compare";
  if (tok === "history") return "history";
  if (tok === "premium") return "premium";
  if (tok === "admin") return "admin";
  if (tok === "terms") return "terms";
  if (tok === "privacy") return "privacy";
  return null;
}

function normalizeTabForFlag(tab: ActiveTab): ActiveTab {
  if (!REELS_ENABLED && tab === "reels") return "community";
  return tab;
}

function tabFromPathname(pathname: string): ActiveTab {
  const clean = stripBasePrefix(pathname);
  if (clean === "/research") return "research";
  if (clean === "/universities") return "universities";
  if (clean === "/community") return "community";
  if (clean === "/chat" || clean === "/messages") return "chat";
  if (clean === "/reels") return REELS_ENABLED ? "reels" : "community";
  if (clean === "/compare") return "compare";
  if (clean === "/history") return "history";
  if (clean === "/profile" || clean.startsWith("/profile/")) return "profile";
  if (clean === "/premium") return "premium";
  if (clean === "/admin") return "admin";
  if (clean === "/terms") return "terms";
  if (clean === "/privacy") return "privacy";
  return "home";
}

function isDirectReelsUrl(): boolean {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  if (normalizeTabToken(params.get("tab")) === "reels") return true;
  const hashMatch = window.location.hash.match(/(?:^|[#&])tab=([^&]+)/i);
  if (hashMatch && hashMatch[1] && normalizeTabToken(decodeURIComponent(hashMatch[1])) === "reels") {
    return true;
  }
  return stripBasePrefix(window.location.pathname) === "/reels";
}

function tabFromLocation(): ActiveTab {
  if (typeof window === "undefined") return "home";
  const params = new URLSearchParams(window.location.search);
  const qTab = normalizeTabToken(params.get("tab"));
  if (qTab) return normalizeTabForFlag(qTab);

  const go = params.get("go")?.trim().toLowerCase();
  if (go === "search") return "research";
  if (go === "study") return "home";

  const hashMatch = window.location.hash.match(/(?:^|[#&])tab=([^&]+)/i);
  if (hashMatch && hashMatch[1]) {
    const hTab = normalizeTabToken(decodeURIComponent(hashMatch[1]));
    if (hTab) return normalizeTabForFlag(hTab);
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
    case "home":
      return `${prefix || "/"}`;
    case "universities":
      return `${prefix}/universities`;
    case "community":
      return `${prefix}/community`;
    case "chat":
      return `${prefix}/chat`;
    case "reels":
      return `${prefix}/reels`;
    case "research":
      return `${prefix}/research`;
    case "compare":
      return `${prefix}/compare`;
    case "history":
      return `${prefix}/history`;
    case "profile":
      return handle ? `${prefix}/profile?u=${encodeURIComponent(handle)}` : `${prefix}/profile`;
    case "premium":
      return `${prefix}/premium`;
    case "admin":
      return `${prefix}/admin`;
    case "terms":
      return `${prefix}/terms`;
    case "privacy":
      return `${prefix}/privacy`;
    default:
      return `${prefix || "/"}`;
  }
}

// Theme-matched Suspense fallback (zero white flash on light OR dark mode)
const LazySectionFallback: React.FC = () => (
  <div className="min-h-[45dvh] rounded-[22px] bg-[var(--bg-card)] border border-[var(--border-card)] shadow-[var(--card-shadow)] p-5 sm:p-6 space-y-4">
    <div className="flex items-center gap-3">
      <div className="skeleton-box w-10 h-10 rounded-full shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="skeleton-box h-4 w-2/5" />
        <div className="skeleton-box h-3 w-1/3" />
      </div>
    </div>
    <div className="skeleton-box h-24 w-full" />
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="skeleton-box h-24 w-full" />
      <div className="skeleton-box h-24 w-full" />
    </div>
  </div>
);

export const ResearchApp: React.FC = () => {
  const [appLang, setAppLang] = useAppLanguage();
  const briefLang = toBriefLanguage(appLang);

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
  const [profileHandle, setProfileHandle] = useState<string | null>(() =>
    profileHandleFromLocation()
  );
  const [chatTargetUserId, setChatTargetUserId] = useState<string | null>(null);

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
  const [headerEmblemFailed, setHeaderEmblemFailed] = useState(false);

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
  const [platforms, setPlatforms] = useState<string[]>([...ALL_PLATFORMS]);

  // Active brief & tools state
  const [loadingBrief, setLoadingBrief] = useState(false);
  const [revalidatingBrief, setRevalidatingBrief] = useState(false);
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
  const [completedStudySteps, setCompletedStudySteps] = useState<number[]>([]);
  const [generatingStudyPlan, setGeneratingStudyPlan] = useState(false);

  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const resultsAnchorRef = useRef<HTMLDivElement | null>(null);
  const startupLoggedRef = useRef(false);

  const t = getStrings(briefLang);
  const emblemSrc = `${import.meta.env.BASE_URL}assets/aistudio/1796885451652_6dea4665.jpg`;

  const navigateTab = useCallback((nextTab: ActiveTab, nextProfileHandle: string | null = null) => {
    const effectiveTab = normalizeTabForFlag(nextTab);
    setActiveTab(effectiveTab);
    if (effectiveTab === "profile") {
      setProfileHandle(nextProfileHandle);
    }
    if (typeof window !== "undefined") {
      const targetPath = pathForTab(
        effectiveTab,
        effectiveTab === "profile" ? nextProfileHandle : null
      );
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetPath) {
        window.history.pushState({}, "", targetPath);
      }
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
  }, []);

  const openChatWithTarget = useCallback(
    (targetUserId: string | null = null) => {
      setChatTargetUserId(targetUserId);
      navigateTab("chat");
    },
    [navigateTab]
  );

  // Ensure every tab change (including Back/Forward history navigation) resets scroll cleanly to top
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raf = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeTab]);

  // Redirect any direct Reels link (/reels, ?tab=reels, #tab=reels) to Community when Reels are disabled
  useEffect(() => {
    if (!REELS_ENABLED && typeof window !== "undefined" && isDirectReelsUrl()) {
      setActiveTab("community");
      window.history.replaceState({}, "", pathForTab("community"));
    }
  }, []);

  // Preload main tab routes right after initial mount so switching tabs never stalls
  useEffect(() => {
    const preloadTimer = window.setTimeout(() => {
      void loadHomeTab();
      void loadUniversitiesTab();
      void loadCommunityTab();
      void loadChatTab();
      if (REELS_ENABLED) {
        void loadReelsViewer();
      }
      void loadProfilePage();
      void loadCompareView();
      void loadHistoryView();
      void loadAcademicBriefView();
    }, 120);
    return () => window.clearTimeout(preloadTimer);
  }, []);

  useEffect(() => {
    if (!startupLoggedRef.current) {
      startupLoggedRef.current = true;
      console.info("[7Salah Startup] 3/6 Main UI rendered immediately in guest mode.");
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      if (!REELS_ENABLED && isDirectReelsUrl()) {
        setActiveTab("community");
        window.history.replaceState({}, "", pathForTab("community"));
      } else {
        setActiveTab(tabFromLocation());
      }
      setProfileHandle(profileHandleFromLocation());
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onPop);
    };
  }, []);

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
          const res = await syncAccountSession(briefLang);
          setQuota(res.quota);
          setIsAdmin(Boolean(res.isAdmin));
        } else {
          setIsAdmin(false);
          const res = await fetchQuotaStatus(briefLang);
          setQuota(res.quota);
        }
        console.info("[7Salah Startup] 6/6 Quota sync complete.");
      } catch (err) {
        if (!signedInUser) setIsAdmin(false);
        console.warn("[7Salah Startup] 6/6 Quota sync fell back to guest defaults:", err);
      }
    },
    [briefLang]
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
          await fsService.ensureUserAccount(nextUser, briefLang);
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

    void refreshQuota(ScholarAuth.getUser());

    return () => {
      active = false;
      unsub();
      window.clearTimeout(authSafetyTimer);
    };
  }, [refreshQuota, briefLang]);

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
    nextPlan: StudyPlan | null,
    nextCompletedSteps: number[] = completedStudySteps
  ) => {
    if (!brief || typeof brief !== "object" || !brief.id) return;
    const entry: HistoryEntry = {
      brief,
      levelCache: nextCache,
      followUps: nextFollowUps,
      studyPlan: nextPlan,
      completedStudySteps: nextCompletedSteps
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
    if (queryTopic.length < 2 || loadingBrief || revalidatingBrief) return;

    if (overrideTopic !== undefined) {
      setTopic(queryTopic);
    }
    navigateTab("research");

    const requestPayload = {
      topic: queryTopic,
      timeWindow,
      level,
      includeCommunity,
      platforms,
      lang: "auto" as const
    };
    const swrCached = readCachedResearchBrief(requestPayload, briefLang);

    setBriefError("");
    setBriefRateLimited(false);
    setBriefDailyLimitHit(false);

    if (swrCached) {
      setCurrentBrief(swrCached);
      setActiveLevel(swrCached.level);
      setLevelCache({
        [swrCached.level]: {
          level: swrCached.level,
          summary: swrCached.summary,
          themes: swrCached.themes,
          contradictions: swrCached.contradictions,
          notFoundAndLimits: swrCached.notFoundAndLimits,
          researchGaps: swrCached.researchGaps
        }
      });
      setRevalidatingBrief(true);
    } else {
      setLoadingBrief(true);
    }

    try {
      const result = await fetchResearchBrief(requestPayload, briefLang);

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
      setCompletedStudySteps([]);
      syncEntryToHistory(brief, initialCache, [], null, []);
      awardClientDailyXp("search");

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
      setRevalidatingBrief(false);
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
      const variant = await rewriteBriefLevel(currentBrief, targetLevel, briefLang);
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
      const res = await askFollowUpQuestion(currentBrief, question, optimistic, briefLang);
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
      const plan = await generateStudyPlan(currentBrief, briefLang);
      setStudyPlan(plan);
      setCompletedStudySteps([]);
      syncEntryToHistory(currentBrief, levelCache, followUps, plan, []);
    } catch (err: any) {
      setBriefError(err?.message || t.genericError);
    } finally {
      setGeneratingStudyPlan(false);
    }
  };

  const handleToggleStudyStep = (stepNumber: number) => {
    if (!currentBrief || !Number.isInteger(stepNumber) || stepNumber <= 0) return;
    const next = completedStudySteps.includes(stepNumber)
      ? completedStudySteps.filter((n) => n !== stepNumber)
      : [...completedStudySteps, stepNumber];
    setCompletedStudySteps(next);
    syncEntryToHistory(currentBrief, levelCache, followUps, studyPlan, next);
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
    setCompletedStudySteps(Array.isArray(entry.completedStudySteps) ? entry.completedStudySteps.filter((n) => Number.isInteger(n) && n > 0) : []);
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

  const labelHome = appLang === "ar" ? "الرئيسية" : appLang === "fr" ? "Accueil" : "Home";
  const labelSearch = appLang === "ar" ? "بحث" : appLang === "fr" ? "Recherche" : "Search";
  const labelUniversities =
    appLang === "ar" ? "الجامعات" : appLang === "fr" ? "Universités" : "Universities";
  const labelCommunity =
    appLang === "ar" ? "المجتمع" : appLang === "fr" ? "Communauté" : "Community";
  const labelChat =
    appLang === "ar" ? "المحادثات" : appLang === "fr" ? "Messages" : "Messages";
  const labelReels = appLang === "ar" ? "ريلز" : "Reels";
  const labelAccount = appLang === "ar" ? "حسابي" : appLang === "fr" ? "Compte" : "Account";
  const labelAdmin = appLang === "ar" ? "لوحة المسؤول" : appLang === "fr" ? "Admin" : "Admin";
  const labelCompare = appLang === "ar" ? "مقارنة" : appLang === "fr" ? "Comparer" : t.navCompare;
  const labelHistory = appLang === "ar" ? "السجل" : appLang === "fr" ? "Historique" : t.navHistory;

  const isSearchCluster =
    activeTab === "research" ||
    activeTab === "compare" ||
    activeTab === "history" ||
    activeTab === "premium";

  return (
    <div
      dir={appLang === "ar" ? "rtl" : "ltr"}
      className="min-h-dvh flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)] pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0"
    >
      <SplashIntro emblemSrc={emblemSrc} />
      {/* Top App Bar — Clean Brand w/ Wordless Student Collaboration Emblem + Account */}
      <header className="app-brand-header sticky top-0 z-30 border-b border-[var(--border-card)] bg-[var(--bg-card)]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigateTab("home")}
            className="flex items-center gap-2 min-w-0 text-start cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl overflow-hidden border border-[var(--gold)]/65 bg-[#050A2E] shadow-xs shrink-0 flex items-center justify-center">
              {!headerEmblemFailed ? (
                <img
                  src={emblemSrc}
                  alt="7Salah Scholar"
                  onError={() => setHeaderEmblemFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <GraduationCap className="w-5 h-5 text-[#F4D992]" aria-hidden="true" />
              )}
            </span>
            <span className="app-brand-title text-sm sm:text-lg font-extrabold tracking-tight text-[var(--text-primary)] truncate">
              7Salah Scholar
            </span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openChatWithTarget(null)}
              aria-label={labelChat}
              title={labelChat}
              className={`min-h-[36px] min-w-[36px] sm:min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === "chat"
                  ? "border-[var(--gold)] bg-[var(--navy-deep)] text-[#F7EEDD]"
                  : "border-[var(--gold)]/55 bg-[var(--tag-bg)] text-[var(--gold-text)] hover:border-[var(--gold)]"
              }`}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{labelChat}</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigateTab("admin")}
                className={`min-h-[36px] sm:min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === "admin"
                    ? "border-[var(--gold)] bg-[var(--navy-deep)] text-[#F7EEDD]"
                    : "border-[var(--gold)]/55 bg-[var(--tag-bg)] text-[var(--gold-text)] hover:border-[var(--gold)]"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--gold-dark)] shrink-0" />
                <span className="hidden sm:inline">{labelAdmin}</span>
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => navigateTab("profile", null)}
                className={`min-h-[36px] sm:min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === "profile"
                    ? "border-[var(--gold)] bg-[var(--navy-deep)] text-[#F7EEDD]"
                    : "border-[var(--gold)]/55 bg-[var(--tag-bg)] text-[var(--tag-text)] hover:border-[var(--gold)]"
                }`}
              >
                <UserCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="max-w-[78px] sm:max-w-none truncate">
                  {user.displayName?.split(/\s+/)[0] || labelAccount}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPendingEmailLinkPrompt(false);
                  setAuthModalOpen(true);
                }}
                className="min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl btn-gold-gradient text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>{t.signInBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={
                appLang === "ar"
                  ? "الإعدادات"
                  : appLang === "fr"
                    ? "Paramètres"
                    : "Settings"
              }
              title={
                appLang === "ar"
                  ? "الإعدادات واللغة والمظهر"
                  : appLang === "fr"
                    ? "Paramètres"
                    : "Settings"
              }
              className={`min-h-[36px] min-w-[36px] sm:min-h-[38px] px-2 sm:px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                settingsOpen
                  ? "border-[var(--gold)] bg-[var(--navy-deep)] text-[#F7EEDD]"
                  : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--gold)]"
              }`}
            >
              <Settings className="w-4 h-4 text-[var(--gold-dark)] shrink-0" />
              <span className="hidden lg:inline">
                {appLang === "ar"
                  ? "الإعدادات"
                  : appLang === "fr"
                    ? "Paramètres"
                    : "Settings"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Desktop Sub-Navigation Bar (unified in-app routes, zero full-page reloads) */}
      <nav
        aria-label="Primary navigation"
        className="hidden md:block border-b border-[var(--border-card)] bg-[var(--bg-surface)]/80 backdrop-blur-sm"
      >
        <div className="max-w-5xl mx-auto px-6 py-2 flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => navigateTab("home")}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "home"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-card)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Home className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            <span>{labelHome}</span>
          </button>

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
            <span>{labelSearch}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTab("universities")}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "universities"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-card)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            <span>{labelUniversities}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTab("community")}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "community"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-card)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            <span>{labelCommunity}</span>
          </button>

          <button
            type="button"
            onClick={() => openChatWithTarget(null)}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "chat"
                ? "bg-[#0E1546] text-[#F4D992] shadow-xs border border-[#D4AE74]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            <span>{labelChat}</span>
          </button>

          {REELS_ENABLED && (
            <button
              type="button"
              onClick={() => navigateTab("reels")}
              className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === "reels"
                  ? "bg-[#0E1546] text-[#F4D992] shadow-xs border border-[#D4AE74]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Clapperboard className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
              <span>{labelReels}</span>
            </button>
          )}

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
            <span>{labelCompare}</span>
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
            <span>{labelHistory}</span>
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
            <span>{labelAccount}</span>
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
              <span>{labelAdmin}</span>
            </button>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <main
        className={
          activeTab === "profile"
            ? "flex-1 w-full min-w-0 max-w-5xl mx-auto px-1.5 sm:px-6 py-3 sm:py-6 space-y-4 sm:space-y-5"
            : "flex-1 w-full min-w-0 max-w-5xl mx-auto px-3 sm:px-6 py-3.5 sm:py-6 space-y-4 sm:space-y-5"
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
          {activeTab === "home" && (
            <Suspense fallback={<LazySectionFallback />}>
              <HomeTab
                lang={appLang}
                user={user}
                history={history}
                onRunSearch={(q) => void runSearch(q)}
                onOpenSearch={() => navigateTab("research")}
                onOpenCompare={() => navigateTab("compare")}
                onOpenHistory={() => navigateTab("history")}
                onOpenUniversities={() => navigateTab("universities")}
                onOpenCommunity={() => navigateTab("community")}
                onOpenChat={() => openChatWithTarget(null)}
                onOpenReels={REELS_ENABLED ? () => navigateTab("reels") : undefined}
                onOpenProfile={(handle) => navigateTab("profile", handle || null)}
              />
            </Suspense>
          )}

          {activeTab === "universities" && (
            <Suspense fallback={<LazySectionFallback />}>
              <UniversitiesTab lang={appLang} user={user} />
            </Suspense>
          )}

          {activeTab === "community" && (
            <Suspense fallback={<LazySectionFallback />}>
              <CommunityTab
                lang={appLang}
                user={user}
                onOpenProfile={(handle) => navigateTab("profile", handle || null)}
                onOpenChat={(targetUserId) => openChatWithTarget(targetUserId || null)}
              />
            </Suspense>
          )}

          {activeTab === "chat" && (
            <Suspense fallback={<LazySectionFallback />}>
              <ChatTab
                lang={appLang}
                firebaseUser={user}
                initialTargetUserId={chatTargetUserId}
                onClearInitialTarget={() => setChatTargetUserId(null)}
                onOpenProfile={(handle) => navigateTab("profile", handle || null)}
              />
            </Suspense>
          )}

          {REELS_ENABLED && activeTab === "reels" && (
            <Suspense
              fallback={
                <div className="mx-auto w-full max-w-[460px] h-[calc(100dvh-11.5rem)] min-h-[480px] rounded-[26px] bg-[#050A2E] border border-[#D4AE74]/40 flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full border-2 border-[#D4AE74]/40 border-t-[#D4AE74] animate-spin" />
                </div>
              }
            >
              <ReelsViewer
                lang={appLang}
                user={user}
                standalone
                onBack={() => navigateTab("community")}
                onOpenProfile={(handle) => navigateTab("profile", handle || null)}
              />
            </Suspense>
          )}

          {activeTab === "research" && (
            <>
              <div className="flex flex-wrap items-center gap-1.5 md:hidden">
                <button
                  type="button"
                  onClick={() => navigateTab("compare")}
                  className="min-h-[34px] px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold text-[var(--text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Columns2 className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
                  <span>{labelCompare}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTab("history")}
                  className="min-h-[34px] px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold text-[var(--text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
                  <span>{labelHistory}</span>
                </button>
              </div>

              <SearchForm
                uiLang={briefLang}
                topic={topic}
                onTopicChange={setTopic}
                timeWindow={timeWindow}
                onTimeWindowChange={setTimeWindow}
                level={level}
                onLevelChange={setLevel}
                includeCommunity={includeCommunity}
                onIncludeCommunityChange={setIncludeCommunity}
                selectedPlatforms={platforms}
                onPlatformsChange={setPlatforms}
                loading={loadingBrief}
                quota={quota}
                userName={user?.displayName || user?.email?.split("@")[0] || null}
                onOpenAuth={() => {
                  setPendingEmailLinkPrompt(false);
                  setAuthModalOpen(true);
                }}
                onSubmit={() => runSearch()}
              />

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

              {currentBrief && !loadingBrief && (
                <Suspense fallback={<LazySectionFallback />}>
                  <div
                    ref={resultsAnchorRef}
                    dir={currentBrief.language === "ar" ? "rtl" : "ltr"}
                    className="animate-page-enter space-y-5"
                  >
                    <AcademicBriefView
                      uiLang={briefLang}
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
                      uiLang={briefLang}
                      briefId={currentBrief.id}
                      topic={currentBrief.topic}
                      briefLang={currentBrief.language}
                      user={user}
                    />

                    {studyPlan && (
                      <StudyPlanPanel
                        uiLang={briefLang}
                        plan={studyPlan}
                        sources={currentBrief.sources}
                        completedSteps={completedStudySteps}
                        onToggleStep={handleToggleStudyStep}
                      />
                    )}

                    <CommunitySection
                      uiLang={briefLang}
                      community={currentBrief.community}
                      topicQuery={currentBrief.englishQueryUsed || currentBrief.topic}
                      onRetry={() => void runSearch()}
                    />

                    <FollowUpChat
                      uiLang={briefLang}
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
                uiLang={briefLang}
                history={history}
                onSaveToHistory={(brief) => syncEntryToHistory(brief, {}, [], null)}
                onQuotaUpdate={(q) => setQuota(q)}
              />
            </Suspense>
          )}

          {activeTab === "history" && (
            <Suspense fallback={<LazySectionFallback />}>
              <HistoryView
                uiLang={briefLang}
                history={history}
                onOpenEntry={handleOpenHistoryEntry}
                onDeleteEntry={handleDeleteHistoryEntry}
                onClearAll={handleClearAllHistory}
              />
            </Suspense>
          )}

          {activeTab === "premium" && (
            <Suspense fallback={<LazySectionFallback />}>
              <PremiumWaitlistPage uiLang={briefLang} user={user} />
            </Suspense>
          )}

          {(activeTab === "terms" || activeTab === "privacy") && (
            <Suspense fallback={<LazySectionFallback />}>
              <LegalPage
                uiLang={briefLang}
                kind={activeTab}
                onBack={() => navigateTab("research")}
              />
            </Suspense>
          )}

          {activeTab === "profile" && (
            <Suspense fallback={<LazySectionFallback />}>
              <ProfilePage
                user={user}
                lang={appLang}
                darkMode={darkMode}
                isAdmin={isAdmin}
                history={history}
                targetHandle={profileHandle}
                onChangeLang={(next) => setAppLang(next)}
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
                onOpenChat={(targetUserId) => openChatWithTarget(targetUserId || null)}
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
                uiLang={briefLang}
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
            className="hover:text-[var(--text-primary)] hover:underline cursor-pointer"
          >
            {t.footerTermsLink}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => navigateTab("privacy")}
            className="hover:text-[var(--text-primary)] hover:underline cursor-pointer"
          >
            {t.footerPrivacyLink}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => navigateTab("premium")}
            className="hover:text-[var(--gold-text)] hover:underline cursor-pointer"
          >
            {t.footerPremiumLink}
          </button>
        </div>
      </footer>

      {/* Fixed Bottom Navigation Bar on mobile (<768px) — 6 Unified Active SPA Tabs */}
      <nav
        aria-label="Mobile navigation"
        dir={appLang === "ar" ? "rtl" : "ltr"}
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-card)] bg-[var(--bg-card)]/95 backdrop-blur-md pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-lg mx-auto grid grid-cols-6 gap-1 px-1 pt-1.5">
          <button
            type="button"
            onClick={() => navigateTab("home")}
            aria-current={activeTab === "home" ? "page" : undefined}
            className={`min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer text-center leading-tight ${
              activeTab === "home"
                ? "bg-[var(--tag-bg)] text-[var(--gold-text)] border border-[var(--gold)]/45 shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
            }`}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{labelHome}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTab("research")}
            aria-current={isSearchCluster ? "page" : undefined}
            className={`min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer text-center leading-tight ${
              isSearchCluster
                ? "bg-[var(--tag-bg)] text-[var(--gold-text)] border border-[var(--gold)]/45 shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
            }`}
          >
            <Search className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{labelSearch}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTab("universities")}
            aria-current={activeTab === "universities" ? "page" : undefined}
            className={`min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer text-center leading-tight ${
              activeTab === "universities"
                ? "bg-[var(--tag-bg)] text-[var(--gold-text)] border border-[var(--gold)]/45 shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
            }`}
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{labelUniversities}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTab("community")}
            aria-current={activeTab === "community" || activeTab === "reels" ? "page" : undefined}
            className={`min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer text-center leading-tight ${
              activeTab === "community" || activeTab === "reels"
                ? "bg-[var(--tag-bg)] text-[var(--gold-text)] border border-[var(--gold)]/45 shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{labelCommunity}</span>
          </button>

          <button
            type="button"
            onClick={() => openChatWithTarget(null)}
            aria-current={activeTab === "chat" ? "page" : undefined}
            aria-label={labelChat}
            className={`min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer text-center leading-tight ${
              activeTab === "chat"
                ? "bg-[var(--tag-bg)] text-[var(--gold-text)] border border-[var(--gold)]/45 shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
            }`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{labelChat}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTab("profile", null)}
            aria-current={activeTab === "profile" ? "page" : undefined}
            className={`min-h-[52px] rounded-xl px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer text-center leading-tight ${
              activeTab === "profile"
                ? "bg-[var(--tag-bg)] text-[var(--gold-text)] border border-[var(--gold)]/55 shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
            }`}
          >
            <UserIcon className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{labelAccount}</span>
          </button>
        </div>
      </nav>

      {authModalOpen && (
        <Suspense fallback={<LazySectionFallback />}>
          <AuthModal
            open={authModalOpen}
            uiLang={briefLang}
            pendingEmailLinkCallback={pendingEmailLinkPrompt}
            onClose={() => {
              setAuthModalOpen(false);
              setPendingEmailLinkPrompt(false);
            }}
            onSuccess={() => {
              const signedUser = ScholarAuth.getUser();
              const label =
                signedUser?.displayName?.split(/\s+/)[0] ||
                signedUser?.email?.split("@")[0] ||
                "";
              setWelcomeBanner(
                appLang === "ar"
                  ? `مرحباً بك${label ? ` يا ${label}` : ""} في 7Salah Scholar — نتمنى لك رحلة علمية وبحثية مثمرة!`
                  : appLang === "fr"
                    ? `Bienvenue${label ? `, ${label},` : ""} sur 7Salah Scholar !`
                    : `Welcome${label ? `, ${label},` : ""} to 7Salah Scholar — wishing you a productive research journey!`
              );
              window.setTimeout(() => setWelcomeBanner(null), 5000);
              void refreshQuota(signedUser);
            }}
          />
        </Suspense>
      )}

      {settingsOpen && (
        <Suspense fallback={<LazySectionFallback />}>
          <SettingsModal
            open={settingsOpen}
            uiLang={briefLang}
            appLang={appLang}
            darkMode={darkMode}
            user={user}
            quota={quota}
            onClose={() => setSettingsOpen(false)}
            onChangeLang={(next) => setAppLang(next)}
            onToggleDarkMode={(nextDark) => {
              setDarkMode((prev) => (typeof nextDark === "boolean" ? nextDark : !prev));
            }}
            onOpenAuth={() => {
              setPendingEmailLinkPrompt(false);
              setAuthModalOpen(true);
            }}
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
