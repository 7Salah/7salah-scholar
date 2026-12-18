import React, { useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Clapperboard,
  Columns2,
  FlaskConical,
  GraduationCap,
  History,
  MessageSquare,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  Video
} from "lucide-react";
import type { AppLanguage } from "../lib/languageStore";
import {
  ApiHttpError,
  fetchJsonWithTimeout,
  formatApiDiagnostic,
  hasConfiguredApiBackend,
  useSwrResource
} from "../lib/swrFetch";
import type { HistoryEntry } from "../research/types";

interface HomeTabProps {
  lang: AppLanguage;
  user: User | null;
  history: HistoryEntry[];
  onRunSearch: (topic: string) => void;
  onOpenSearch: () => void;
  onOpenCompare: () => void;
  onOpenHistory: () => void;
  onOpenUniversities: () => void;
  onOpenCommunity: () => void;
  onOpenChat?: () => void;
  onOpenReels?: () => void;
  onOpenProfile: (handle?: string | null) => void;
}

interface FeedPostPreview {
  id: string;
  title: string;
  body: string;
  authorName: string;
  authorHandle: string;
  kind: string;
  createdAt: number;
}

interface RoomPreview {
  id: string;
  code: string;
  title: string;
  field: string;
  hostName: string;
  activeParticipants?: unknown[];
}

interface LocalDeck {
  id: string;
  title: string;
  emoji?: string;
  cards?: Array<{ sr?: { i?: number; due?: number } }>;
  last?: number;
}

const HOME_COPY: Record<
  AppLanguage,
  {
    eyebrow: string;
    greetPrefix: string;
    guestHeadline: string;
    subtitle: string;
    searchPlaceholder: string;
    searchBtn: string;
    suggestionsLabel: string;
    suggestions: string[];
    aiCta: string;
    quickSearch: string;
    quickCompare: string;
    quickUniversities: string;
    quickCommunity: string;
    quickChat: string;
    overviewKicker: string;
    overviewTitle: string;
    savedBriefsLabel: string;
    studyDecksLabel: string;
    masteredCardsLabel: string;
    recentBriefTitle: string;
    noRecentBrief: string;
    openBrief: string;
    allHistory: string;
    communityTitle: string;
    openCommunity: string;
    noPosts: string;
    roomsTitle: string;
    openRooms: string;
    noRooms: string;
    liveLabel: string;
    retry: string;
    loadError: string;
    reelsCtaTitle: string;
    reelsCtaSub: string;
    reelsCtaBtn: string;
    loadingPosts: string;
    loadingRooms: string;
  }
> = {
  ar: {
    eyebrow: "ادرس بدليل · 7Salah Scholar",
    greetPrefix: "أهلاً بك يا",
    guestHeadline: "مرحباً في 7Salah Scholar",
    subtitle:
      "بطاقات دراسة، ملخصات بحثية موثّقة بالمصادر العلمية، ودليل شامل للجامعات ومجتمع الباحثين.",
    searchPlaceholder: "ماذا تريد أن تدرس أو تبحث اليوم؟",
    searchBtn: "ابدأ",
    suggestionsLabel: "اقتراحات:",
    suggestions: [
      "مناهج البحث العلمي",
      "تاريخ الجزائر",
      "التكرار المتباعد",
      "الذكاء الاصطناعي في التعليم",
      "البيولوجيا الجزيئية"
    ],
    aiCta: "افتح المساعد البحثي الموثّق (OpenAlex · Semantic Scholar · arXiv)",
    quickSearch: "البحث العلمي",
    quickCompare: "مقارنة موضوعين",
    quickUniversities: "دليل الجامعات",
    quickCommunity: "المجتمع العلمي",
    quickChat: "المحادثات الفورية",
    overviewKicker: "مساحتك الدراسية",
    overviewTitle: "نظرة سريعة على دراستك وشبكتك",
    savedBriefsLabel: "ملخصات بحثية محفوظة",
    studyDecksLabel: "حزم دراسة محلية",
    masteredCardsLabel: "بطاقات متقنة",
    recentBriefTitle: "متابعة آخر بحث علمي",
    noRecentBrief: "لم تحفظ ملخصاً بحثياً بعد. اكتب موضوعك في الأعلى لبدء أول ملخص موثّق.",
    openBrief: "متابعة",
    allHistory: "السجل الكامل",
    communityTitle: "المجتمع الجامعي",
    openCommunity: "فتح المجتمع",
    noPosts: "لا توجد منشورات بعد. كن أول من يشارك في المجتمع العلمي.",
    roomsTitle: "غرف الدراسة المباشرة",
    openRooms: "استكشاف الغرف",
    noRooms: "لا توجد غرف دراسة مفتوحة حالياً.",
    liveLabel: "نشط",
    retry: "إعادة المحاولة",
    loadError: "تعذّر تحديث المعاينة السريعة.",
    reelsCtaTitle: "مقاطع الريلز العلمية القصيرة",
    reelsCtaSub: "شاهد ملخصات الطلبة ولحظات الحرم الجامعي واكسب نقاط XP.",
    reelsCtaBtn: "مشاهدة الريلز",
    loadingPosts: "جارٍ تحديث المنشورات...",
    loadingRooms: "جارٍ تحديث الغرف..."
  },
  en: {
    eyebrow: "STUDY WITH PROOF · 7Salah Scholar",
    greetPrefix: "Welcome back,",
    guestHeadline: "Welcome to 7Salah Scholar",
    subtitle:
      "Source-grounded academic briefs, verified scholarly indexes, university directory, and collaborative study rooms.",
    searchPlaceholder: "What do you want to study or research today?",
    searchBtn: "Start",
    suggestionsLabel: "Suggestions:",
    suggestions: [
      "Retrieval practice in STEM",
      "CRISPR base editing",
      "History of Algeria",
      "Generative AI in higher education",
      "Molecular biology methods"
    ],
    aiCta: "Open Grounded Research Assistant (OpenAlex · Semantic Scholar · arXiv)",
    quickSearch: "Research",
    quickCompare: "Compare Topics",
    quickUniversities: "Universities",
    quickCommunity: "Community",
    quickChat: "Live Chat",
    overviewKicker: "YOUR ACADEMIC SPACE",
    overviewTitle: "Your study & network overview",
    savedBriefsLabel: "Saved briefs",
    studyDecksLabel: "Local decks",
    masteredCardsLabel: "Mastered cards",
    recentBriefTitle: "Continue recent research",
    noRecentBrief: "No saved briefs yet. Enter a topic above to generate your first cited brief.",
    openBrief: "Open",
    allHistory: "All history",
    communityTitle: "University Community",
    openCommunity: "Open community",
    noPosts: "No community posts yet. Be the first scholar to share a note.",
    roomsTitle: "Live Study Rooms",
    openRooms: "All rooms",
    noRooms: "No active study rooms right now.",
    liveLabel: "live",
    retry: "Retry",
    loadError: "Could not refresh live preview.",
    reelsCtaTitle: "Short Academic Reels",
    reelsCtaSub: "Watch quick student explainers and campus clips to earn XP.",
    reelsCtaBtn: "Watch Reels",
    loadingPosts: "Loading latest posts...",
    loadingRooms: "Loading active rooms..."
  },
  fr: {
    eyebrow: "ÉTUDIER AVEC PREUVES · 7Salah Scholar",
    greetPrefix: "Bienvenue,",
    guestHeadline: "Bienvenue sur 7Salah Scholar",
    subtitle:
      "Synthèses scientifiques sourcées, annuaire universitaire complet et salles d'étude collaboratives.",
    searchPlaceholder: "Que voulez-vous étudier ou rechercher aujourd'hui ?",
    searchBtn: "Commencer",
    suggestionsLabel: "Suggestions :",
    suggestions: [
      "Méthodes de recherche",
      "Répétition espacée",
      "Histoire de l'Algérie",
      "IA dans l'enseignement supérieur",
      "Biologie moléculaire"
    ],
    aiCta: "Ouvrir l'Assistant Scientifique (OpenAlex · Semantic Scholar · arXiv)",
    quickSearch: "Recherche",
    quickCompare: "Comparer",
    quickUniversities: "Universités",
    quickCommunity: "Communauté",
    quickChat: "Messagerie",
    overviewKicker: "VOTRE ESPACE ACADÉMIQUE",
    overviewTitle: "Aperçu de vos études et de votre réseau",
    savedBriefsLabel: "Synthèses sauvées",
    studyDecksLabel: "Paquets locaux",
    masteredCardsLabel: "Cartes maîtrisées",
    recentBriefTitle: "Reprendre la dernière recherche",
    noRecentBrief: "Aucune synthèse enregistrée. Saisissez un sujet ci-dessus pour commencer.",
    openBrief: "Ouvrir",
    allHistory: "Historique",
    communityTitle: "Communauté Universitaire",
    openCommunity: "Ouvrir",
    noPosts: "Aucune publication pour le moment.",
    roomsTitle: "Salles d'étude en direct",
    openRooms: "Voir tout",
    noRooms: "Aucune salle active actuellement.",
    liveLabel: "en ligne",
    retry: "Réessayer",
    loadError: "Impossible d'actualiser l'aperçu.",
    reelsCtaTitle: "Reels Académiques Courts",
    reelsCtaSub: "Découvrez les résumés vidéo des étudiants et gagnez des XP.",
    reelsCtaBtn: "Voir les Reels",
    loadingPosts: "Chargement des publications...",
    loadingRooms: "Chargement des salles..."
  }
};

type HomeSectionKey = "overview" | "community" | "rooms";

const HOME_SECTIONS_STORAGE_KEY = "7s_home_sections_open_v1";

// Set any key to `true` to keep that section expanded by default on first visit.
const DEFAULT_HOME_SECTIONS_OPEN: Record<HomeSectionKey, boolean> = {
  overview: false,
  community: false,
  rooms: false
};

function readStoredSectionsState(): Record<HomeSectionKey, boolean> {
  const fallback = { ...DEFAULT_HOME_SECTIONS_OPEN };
  try {
    if (typeof window === "undefined" || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(HOME_SECTIONS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Record<HomeSectionKey, unknown>>;
    if (!parsed || typeof parsed !== "object") return fallback;
    return {
      overview:
        typeof parsed.overview === "boolean" ? parsed.overview : DEFAULT_HOME_SECTIONS_OPEN.overview,
      community:
        typeof parsed.community === "boolean" ? parsed.community : DEFAULT_HOME_SECTIONS_OPEN.community,
      rooms:
        typeof parsed.rooms === "boolean" ? parsed.rooms : DEFAULT_HOME_SECTIONS_OPEN.rooms
    };
  } catch {
    return fallback;
  }
}

function persistSectionsState(next: Record<HomeSectionKey, boolean>): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(HOME_SECTIONS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore unavailable or restricted localStorage safely
  }
}

function formatOverviewSummary(
  briefs: number,
  decks: number,
  mastered: number,
  lang: AppLanguage
): string {
  if (lang === "ar") return `${briefs} ملخص · ${decks} حزم · ${mastered} متقنة`;
  if (lang === "fr") return `${briefs} synthèses · ${decks} paquets · ${mastered} maîtrisées`;
  return `${briefs} briefs · ${decks} decks · ${mastered} mastered`;
}

function formatCommunitySummaryCount(count: number, lang: AppLanguage): string {
  if (lang === "ar") {
    if (count === 1) return "منشور واحد متاح";
    if (count === 2) return "منشوران متاحان";
    return `${count} منشورات متاحة`;
  }
  if (lang === "fr") {
    return count === 1 ? "1 publication récente" : `${count} publications récentes`;
  }
  return count === 1 ? "1 recent post" : `${count} recent posts`;
}

function formatRoomsSummaryCount(count: number, lang: AppLanguage): string {
  if (lang === "ar") {
    if (count === 1) return "غرفة دراسة واحدة نشطة";
    if (count === 2) return "غرفتا دراسة نشطتان";
    return `${count} غرف دراسة نشطة`;
  }
  if (lang === "fr") {
    return count === 1 ? "1 salle active" : `${count} salles actives`;
  }
  return count === 1 ? "1 active study room" : `${count} active study rooms`;
}

function getPeerId(): string {
  try {
    return localStorage.getItem("7s_peer_id") || "";
  } catch {
    return "";
  }
}

export const HomeTab: React.FC<HomeTabProps> = ({
  lang,
  user,
  history,
  onRunSearch,
  onOpenSearch,
  onOpenCompare,
  onOpenHistory,
  onOpenUniversities,
  onOpenCommunity,
  onOpenChat,
  onOpenReels,
  onOpenProfile
}) => {
  const copy = HOME_COPY[lang] || HOME_COPY.ar;
  const [query, setQuery] = useState("");
  const [emblemFailed, setEmblemFailed] = useState(false);
  const [openSections, setOpenSections] = useState<Record<HomeSectionKey, boolean>>(
    readStoredSectionsState
  );
  const emblemSrc = `${import.meta.env.BASE_URL}assets/aistudio/1796885451652_6dea4665.jpg`;

  const toggleSection = (key: HomeSectionKey) => {
    setOpenSections((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      persistSectionsState(next);
      return next;
    });
  };

  const displayName = useMemo(() => {
    if (user?.displayName) return user.displayName.split(/\s+/)[0];
    try {
      const profRaw = localStorage.getItem("7s_prof");
      if (profRaw) {
        const parsed = JSON.parse(profRaw);
        if (parsed?.name) return String(parsed.name).trim();
      }
    } catch {}
    return "";
  }, [user]);

  const deckSummary = useMemo(() => {
    try {
      const raw = localStorage.getItem("7s_decks");
      const list = raw ? (JSON.parse(raw) as LocalDeck[]) : [];
      if (!Array.isArray(list)) return { decks: 0, mastered: 0 };
      let mastered = 0;
      for (const d of list) {
        for (const c of d?.cards || []) {
          if (c?.sr?.i && c.sr.i >= 21) mastered++;
        }
      }
      return { decks: list.length, mastered };
    } catch {
      return { decks: 0, mastered: 0 };
    }
  }, []);

  const feedSwr = useSwrResource<{ posts: FeedPostPreview[] }>(
    "home_feed_preview",
    (signal) => {
      if (!hasConfiguredApiBackend()) {
        return Promise.reject(
          new ApiHttpError("Backend API unavailable on static deployment", 404, "STATIC_NO_API_BASE", true)
        );
      }
      return fetchJsonWithTimeout<{ posts: FeedPostPreview[] }>(
        "/api/community/feed?limit=3",
        { signal },
        8000
      );
    },
    { timeoutMs: 8000 }
  );

  const roomsSwr = useSwrResource<{ rooms: RoomPreview[] }>(
    "home_rooms_preview",
    (signal) => {
      if (!hasConfiguredApiBackend()) {
        return Promise.reject(
          new ApiHttpError("Backend API unavailable on static deployment", 404, "STATIC_NO_API_BASE", true)
        );
      }
      return fetchJsonWithTimeout<{ rooms: RoomPreview[] }>(
        `/api/rooms?peerId=${encodeURIComponent(getPeerId())}`,
        { signal },
        8000
      );
    },
    { timeoutMs: 8000 }
  );

  const recentBrief = history[0]?.brief;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (cleaned.length >= 2) {
      onRunSearch(cleaned);
    } else {
      onOpenSearch();
    }
  };

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} className="space-y-3.5 sm:space-y-5">
      {/* Hero Banner with Wordless Student Collaboration Emblem */}
      <section className="home-hero relative isolate overflow-hidden rounded-[24px] bg-gradient-to-br from-[#050A2E] via-[#10194F] to-[#192B78] text-white p-4 sm:p-7 border border-[#D4AE74]/45 shadow-[var(--card-shadow)] space-y-3 sm:space-y-4">
        <div className="flex items-center gap-2.5 sm:gap-4">
          <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl overflow-hidden border border-[#D4AE74]/70 bg-[#050A2E] shrink-0 shadow-md flex items-center justify-center">
            {!emblemFailed ? (
              <img
                src={emblemSrc}
                alt="7Salah Scholar"
                onError={() => setEmblemFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <GraduationCap className="w-7 h-7 text-[#F4D992]" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-extrabold tracking-wide text-[#E5C793] uppercase">
              {copy.eyebrow}
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white leading-snug mt-0.5">
              {displayName ? `${copy.greetPrefix} ${displayName}` : copy.guestHeadline}
            </h1>
          </div>
        </div>

        <p className="text-[11px] sm:text-sm text-[#D7E0F7] leading-snug sm:leading-relaxed max-w-3xl">
          {copy.subtitle}
        </p>

        <form onSubmit={handleSubmit} className="flex flex-row gap-2">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#D4AE74] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              enterKeyHint="search"
              className="w-full min-w-0 min-h-[40px] sm:min-h-[44px] ps-10 pe-2.5 rounded-xl bg-white text-[#050A2E] placeholder:text-[#4D5B7C] text-xs sm:text-sm font-semibold border border-[#D4AE74]/60 focus:outline-none focus:ring-2 focus:ring-[#D4AE74]"
            />
          </div>
          <button
            type="submit"
            className="btn-gold-gradient min-h-[40px] sm:min-h-[44px] px-3 sm:px-5 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>{copy.searchBtn}</span>
            <ArrowUpRight className="w-4 h-4 rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </form>

        <div className="horizontal-rail items-center gap-2 pt-0.5">
          <span className="text-[11px] font-bold text-[#BAC5E3] shrink-0">
            {copy.suggestionsLabel}
          </span>
          {copy.suggestions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onRunSearch(item)}
              className="shrink-0 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/18 border border-white/20 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              {item}
            </button>
          ))}
        </div>

        <div>
          <button
            type="button"
            onClick={onOpenSearch}
            className="w-full sm:w-auto min-h-[36px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-[#D4AE74]/55 text-xs sm:text-sm font-extrabold text-[#F7EEDD] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Sparkles className="w-4 h-4 text-[#D4AE74] shrink-0" aria-hidden="true" />
            <span>{copy.aiCta}</span>
          </button>
        </div>
      </section>

      {/* Quick Actions */}
      <section className={`grid grid-cols-2 gap-2 ${onOpenChat ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
        <button
          type="button"
          onClick={onOpenSearch}
          className="home-action-card research-card interactive-card p-3 sm:p-3.5 flex flex-row sm:flex-col items-center justify-center gap-2.5 text-center cursor-pointer min-h-[64px] sm:min-h-0"
        >
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[var(--tag-bg)] text-[var(--gold-text)] flex items-center justify-center shrink-0">
            <FlaskConical className="w-4 h-4" />
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
            {copy.quickSearch}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCompare}
          className="home-action-card research-card interactive-card p-3 sm:p-3.5 flex flex-row sm:flex-col items-center justify-center gap-2.5 text-center cursor-pointer min-h-[64px] sm:min-h-0"
        >
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[var(--tag-bg)] text-[var(--gold-text)] flex items-center justify-center shrink-0">
            <Columns2 className="w-4 h-4" />
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
            {copy.quickCompare}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenUniversities}
          className="home-action-card research-card interactive-card p-3 sm:p-3.5 flex flex-row sm:flex-col items-center justify-center gap-2.5 text-center cursor-pointer min-h-[64px] sm:min-h-0"
        >
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[var(--tag-bg)] text-[var(--gold-text)] flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
            {copy.quickUniversities}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCommunity}
          className="home-action-card research-card interactive-card p-3 sm:p-3.5 flex flex-row sm:flex-col items-center justify-center gap-2.5 text-center cursor-pointer min-h-[64px] sm:min-h-0"
        >
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[var(--tag-bg)] text-[var(--gold-text)] flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
            {copy.quickCommunity}
          </span>
        </button>

        {onOpenChat && (
          <button
            type="button"
            onClick={onOpenChat}
            className="col-span-2 sm:col-span-1 home-action-card research-card interactive-card p-3 sm:p-3.5 flex flex-row sm:flex-col items-center justify-center gap-2.5 text-center cursor-pointer min-h-[64px] sm:min-h-0 border-[#D4AE74]/60"
          >
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0E1546] text-[#F4D992] border border-[#D4AE74]/70 flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
              {copy.quickChat}
            </span>
          </button>
        )}
      </section>

      {/* 7Salah Learning Path — uses existing study data, no fabricated streaks */}
      <section
        aria-label={lang === "ar" ? "مسارك الدراسي" : lang === "fr" ? "Votre parcours d'étude" : "Your study path"}
        className="research-card relative overflow-hidden rounded-[22px] border border-[#D4AE74]/45 p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-extrabold tracking-wide text-[var(--gold-text)] uppercase">
              {lang === "ar" ? "خطوتك التالية تبدأ هنا" : lang === "fr" ? "VOTRE PROCHAINE ÉTAPE" : "YOUR NEXT STEP"}
            </p>
            <h2 className="text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
              {lang === "ar" ? "مسارك الدراسي" : lang === "fr" ? "Votre parcours d'étude" : "Your study path"}
            </h2>
          </div>
          <span className="w-10 h-10 rounded-2xl bg-[var(--tag-bg)] text-[var(--gold-text)] flex items-center justify-center">
            <GraduationCap className="w-5 h-5" aria-hidden="true" />
          </span>
        </div>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          {lang === "ar"
            ? "واصل التعلم خطوة بخطوة. هذه الأرقام مأخوذة من نشاطك الدراسي المحفوظ حاليًا."
            : lang === "fr"
              ? "Progressez étape par étape. Ces chiffres proviennent de votre activité d'étude actuellement enregistrée."
              : "Keep learning step by step. These figures come from your currently saved study activity."}
        </p>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] p-3">
            <BookOpen className="w-4 h-4 text-[var(--gold-text)] mb-2" aria-hidden="true" />
            <div className="text-xl font-extrabold tabular-nums text-[var(--text-primary)]">{history.length}</div>
            <div className="text-[10px] sm:text-xs font-semibold text-[var(--text-secondary)]">
              {lang === "ar" ? "ملخصات" : lang === "fr" ? "Synthèses" : "Briefs"}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] p-3">
            <BookOpen className="w-4 h-4 text-[var(--gold-text)] mb-2" aria-hidden="true" />
            <div className="text-xl font-extrabold tabular-nums text-[var(--text-primary)]">{deckSummary.decks}</div>
            <div className="text-[10px] sm:text-xs font-semibold text-[var(--text-secondary)]">
              {lang === "ar" ? "حزم دراسة" : lang === "fr" ? "Paquets" : "Decks"}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] p-3">
            <Sparkles className="w-4 h-4 text-[var(--gold-text)] mb-2" aria-hidden="true" />
            <div className="text-xl font-extrabold tabular-nums text-[var(--text-primary)]">{deckSummary.mastered}</div>
            <div className="text-[10px] sm:text-xs font-semibold text-[var(--text-secondary)]">
              {lang === "ar" ? "بطاقات متقنة" : lang === "fr" ? "Cartes maîtrisées" : "Mastered"}
            </div>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <button type="button" onClick={onOpenSearch} className="btn-gold-gradient min-h-[42px] flex-1 rounded-xl px-4 text-xs font-extrabold cursor-pointer">
            {lang === "ar" ? "ابدأ جلسة تعلم" : lang === "fr" ? "Commencer à étudier" : "Start a study session"}
          </button>
          <button type="button" onClick={onOpenHistory} className="min-h-[42px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-4 text-xs font-bold text-[var(--text-primary)] cursor-pointer">
            {lang === "ar" ? "عرض تقدمي" : lang === "fr" ? "Voir ma progression" : "View my progress"}
          </button>
        </div>
      </section>

      {onOpenReels && (
        <section className="rounded-[20px] bg-gradient-to-r from-[#050A2E] via-[#0E1546] to-[#14226B] text-white p-4 border border-[#D4AE74]/45 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#D4AE74]/20 border border-[#D4AE74]/60 text-[#F4D992] flex items-center justify-center shrink-0">
              <Clapperboard className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-white truncate">
                {copy.reelsCtaTitle}
              </h2>
              <p className="text-[11.5px] text-[#C5D1EE] truncate">{copy.reelsCtaSub}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenReels}
            className="btn-gold-gradient min-h-[40px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Clapperboard className="w-3.5 h-3.5" />
            <span>{copy.reelsCtaBtn}</span>
          </button>
        </section>
      )}

      {/* Academic Overview Metrics */}
      <section className="research-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-expanded={openSections.overview}
            aria-controls="home-section-overview"
            onClick={() => toggleSection("overview")}
            className="flex-1 min-w-0 min-h-[44px] flex items-center justify-between gap-2 text-start rounded-xl px-1 -mx-1 hover:bg-[var(--bg-surface)]/60 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold text-[var(--gold-text)] uppercase truncate">
                {copy.overviewKicker}
              </p>
              <h2 className="text-sm sm:text-lg font-extrabold text-[var(--text-primary)] truncate">
                {copy.overviewTitle}
              </h2>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[var(--text-secondary)] shrink-0 transition-transform duration-200 ${
                openSections.overview ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={onOpenHistory}
            className="min-h-[44px] px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[var(--gold-dark)] shrink-0" />
            <span>{copy.allHistory}</span>
          </button>
        </div>

        {!openSections.overview ? (
          <p className="text-xs font-semibold text-[var(--text-secondary)] truncate">
            {formatOverviewSummary(
              history.length,
              deckSummary.decks,
              deckSummary.mastered,
              lang
            )}
          </p>
        ) : (
          <div id="home-section-overview" className="space-y-4 pt-1">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 text-center">
                <div className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
                  {history.length}
                </div>
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {copy.savedBriefsLabel}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 text-center">
                <div className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
                  {deckSummary.decks}
                </div>
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {copy.studyDecksLabel}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 text-center">
                <div className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
                  {deckSummary.mastered}
                </div>
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {copy.masteredCardsLabel}
                </div>
              </div>
            </div>

            {/* Continue Recent Research */}
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <BookOpen className="w-5 h-5 text-[var(--gold-dark)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[var(--text-secondary)]">
                    {copy.recentBriefTitle}
                  </div>
                  {recentBrief ? (
                    <div className="text-sm font-extrabold text-[var(--text-primary)] truncate mt-0.5">
                      {recentBrief.topic}
                    </div>
                  ) : (
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {copy.noRecentBrief}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenSearch}
                className="btn-gold-gradient min-h-[38px] px-4 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer"
              >
                {recentBrief
                  ? copy.openBrief
                  : lang === "ar"
                    ? "ابدأ بحثك الأول"
                    : lang === "fr"
                      ? "Lancer une recherche"
                      : "Start your first research"}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Live Previews Grid: Community & Study Rooms (with SWR + 8s Timeout + Retry) */}
      <div className="grid grid-cols-1 md:grid-cols-2 items-start gap-4">
        <section className="research-card p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={openSections.community}
              aria-controls="home-section-community"
              onClick={() => toggleSection("community")}
              className="flex-1 min-w-0 min-h-[44px] flex items-center justify-between gap-2 text-start rounded-xl px-1 -mx-1 hover:bg-[var(--bg-surface)]/60 transition-colors cursor-pointer"
            >
              <h2 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 text-[var(--gold-dark)] shrink-0" aria-hidden="true" />
                <span className="truncate">{copy.communityTitle}</span>
              </h2>
              <ChevronDown
                className={`w-4 h-4 text-[var(--text-secondary)] shrink-0 transition-transform duration-200 ${
                  openSections.community ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onOpenCommunity}
              className="min-h-[44px] px-2 shrink-0 inline-flex items-center text-xs font-bold text-[var(--gold-text)] hover:underline cursor-pointer"
            >
              {copy.openCommunity}
            </button>
          </div>

          {!openSections.community ? (
            <p className="text-xs font-semibold text-[var(--text-secondary)] truncate">
              {(() => {
                const count = (feedSwr.data?.posts || []).length;
                if (count > 0) return formatCommunitySummaryCount(count, lang);
                if (feedSwr.loading) return copy.loadingPosts;
                if (feedSwr.error) {
                  return formatApiDiagnostic(new Error(feedSwr.error), lang, copy.loadError);
                }
                return copy.noPosts;
              })()}
            </p>
          ) : (
            <div id="home-section-community" className="space-y-3 pt-0.5">
              {feedSwr.loading && (
                <div className="space-y-2">
                  <div className="skeleton-box h-12 w-full" />
                  <div className="skeleton-box h-12 w-full" />
                </div>
              )}

              {!feedSwr.loading && feedSwr.error && !feedSwr.data && (
                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--text-secondary)]">
                    {formatApiDiagnostic(new Error(feedSwr.error), lang, copy.loadError)}
                  </span>
                  <button
                    type="button"
                    onClick={feedSwr.retry}
                    className="min-h-[32px] px-3 rounded-lg btn-gold-gradient text-xs font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{copy.retry}</span>
                  </button>
                </div>
              )}

              {!feedSwr.loading && (feedSwr.data?.posts || []).length === 0 && !feedSwr.error && (
                <p className="text-xs text-[var(--text-secondary)] py-2">{copy.noPosts}</p>
              )}

              <div className="space-y-2">
                {(feedSwr.data?.posts || []).slice(0, 3).map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() =>
                      post.authorHandle
                        ? onOpenProfile(post.authorHandle)
                        : onOpenCommunity()
                    }
                    className="w-full text-start rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[var(--gold)]/60 p-3 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                      {post.title || post.body}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 truncate">
                      {post.authorName} · @{post.authorHandle}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="research-card p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={openSections.rooms}
              aria-controls="home-section-rooms"
              onClick={() => toggleSection("rooms")}
              className="flex-1 min-w-0 min-h-[44px] flex items-center justify-between gap-2 text-start rounded-xl px-1 -mx-1 hover:bg-[var(--bg-surface)]/60 transition-colors cursor-pointer"
            >
              <h2 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2 min-w-0">
                <Video className="w-4 h-4 text-[var(--gold-dark)] shrink-0" aria-hidden="true" />
                <span className="truncate">{copy.roomsTitle}</span>
              </h2>
              <ChevronDown
                className={`w-4 h-4 text-[var(--text-secondary)] shrink-0 transition-transform duration-200 ${
                  openSections.rooms ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onOpenCommunity}
              className="min-h-[44px] px-2 shrink-0 inline-flex items-center text-xs font-bold text-[var(--gold-text)] hover:underline cursor-pointer"
            >
              {copy.openRooms}
            </button>
          </div>

          {!openSections.rooms ? (
            <p className="text-xs font-semibold text-[var(--text-secondary)] truncate">
              {(() => {
                const count = (roomsSwr.data?.rooms || []).length;
                if (count > 0) return formatRoomsSummaryCount(count, lang);
                if (roomsSwr.loading) return copy.loadingRooms;
                if (roomsSwr.error) {
                  return formatApiDiagnostic(new Error(roomsSwr.error), lang, copy.loadError);
                }
                return copy.noRooms;
              })()}
            </p>
          ) : (
            <div id="home-section-rooms" className="space-y-3 pt-0.5">
              {roomsSwr.loading && (
                <div className="space-y-2">
                  <div className="skeleton-box h-12 w-full" />
                  <div className="skeleton-box h-12 w-full" />
                </div>
              )}

              {!roomsSwr.loading && roomsSwr.error && !roomsSwr.data && (
                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--text-secondary)]">
                    {formatApiDiagnostic(new Error(roomsSwr.error), lang, copy.loadError)}
                  </span>
                  <button
                    type="button"
                    onClick={roomsSwr.retry}
                    className="min-h-[32px] px-3 rounded-lg btn-gold-gradient text-xs font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{copy.retry}</span>
                  </button>
                </div>
              )}

              {!roomsSwr.loading && (roomsSwr.data?.rooms || []).length === 0 && !roomsSwr.error && (
                <p className="text-xs text-[var(--text-secondary)] py-2">{copy.noRooms}</p>
              )}

              <div className="space-y-2">
                {(roomsSwr.data?.rooms || []).slice(0, 3).map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={onOpenCommunity}
                    className="w-full text-start rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[var(--gold)]/60 p-3 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                        {room.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 truncate">
                        {room.field} · {room.hostName}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[10.5px] font-extrabold text-[var(--tag-text)] shrink-0 tabular-nums">
                      {(room.activeParticipants || []).length} {copy.liveLabel}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
