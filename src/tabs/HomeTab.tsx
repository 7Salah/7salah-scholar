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
import { FinoMascot } from "../components/FinoMascot";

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
    eyebrow: "فيينو معك · ادرس ولا تدرس وحدك",
    greetPrefix: "أهلاً بك يا",
    guestHeadline: "أهلاً! أنا فيينو ",
    subtitle:
      "مجتمعك الجامعي، غرف دردشة مصنفة، دراسة جماعية، وبحث يجد لك فيديوهات ومصادر — بمرح وتحفيز كل يوم.",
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
    <div dir={lang === "ar" ? "rtl" : "ltr"} className="space-y-5">
      {/* Hero Banner with Wordless Student Collaboration Emblem */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#FFF7ED] via-[#FFEDD5] to-[#CCFBF1] text-[#431407] p-5 sm:p-7 border-2 border-[#FF8A3D]/40 shadow-[0_10px_0_rgba(229,107,31,0.18)] space-y-4">
        <div className="flex items-center gap-3.5 sm:gap-4">
          <div className="shrink-0 rounded-full bg-white/80 border-2 border-[#FFC93C] p-1 shadow-sm">
            <FinoMascot className="w-32 h-32 sm:w-40 sm:h-40" mood="wave" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-extrabold tracking-wide text-[#0D9488] uppercase">
              {copy.eyebrow}
            </p>
            <h1 className="text-3xl sm:text-4xl font-black text-[#431407] leading-snug mt-0.5">
              {displayName ? `${copy.greetPrefix} ${displayName}` : copy.guestHeadline}
            </h1>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-[#7C4A21] leading-relaxed max-w-3xl font-semibold">
          {copy.subtitle}
        </p>

        <div className="flex flex-wrap items-center gap-2" aria-label="تحفيز فيينو">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border-2 border-[#FFC93C] px-3 py-1.5 text-xs font-extrabold text-[#92400E]">🔥 سلسلة الدراسة: ابدأ اليوم</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border-2 border-[#8B5CF6]/50 px-3 py-1.5 text-xs font-extrabold text-[#6D28D9]">⭐ XP: {deckSummary.mastered * 10} من بطاقاتك المتقنة</span>
          {onOpenChat && (
            <button type="button" onClick={onOpenChat} className="inline-flex items-center gap-1.5 rounded-full bg-[#14B8A6] hover:bg-[#0D9488] px-4 py-2 text-xs sm:text-sm font-extrabold text-white shadow-[0_4px_0_#0F766E] active:translate-y-0.5 cursor-pointer">
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
              غرف الدردشة الرسمية
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#FFB020] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full min-h-[46px] ps-10 pe-3.5 rounded-xl bg-white text-[#4C1D95] placeholder:text-[#6B7280] text-sm font-semibold border border-[#FFB020]/60 focus:outline-none focus:ring-2 focus:ring-[#FFB020]"
            />
          </div>
          <button
            type="submit"
            className="bg-[#FF8A3D] hover:bg-[#F97316] text-white shadow-[0_5px_0_#C2410C] active:translate-y-1 min-h-[52px] px-7 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>{copy.searchBtn}</span>
            <ArrowUpRight className="w-4 h-4 rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </form>

        <div className="horizontal-rail items-center gap-2 pt-0.5">
          <span className="text-[11px] font-bold text-[#0D9488] shrink-0">
            {copy.suggestionsLabel}
          </span>
          {copy.suggestions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onRunSearch(item)}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFEDD5] border-2 border-[#FFC93C] text-xs font-extrabold text-[#9A3412] transition-colors cursor-pointer"
            >
              {item}
            </button>
          ))}
        </div>

        <div>
          <button
            type="button"
            onClick={onOpenSearch}
            className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] border-b-4 border-[#5B21B6] text-xs sm:text-sm font-extrabold text-white shadow-[0_4px_0_#5B21B6] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Sparkles className="w-4 h-4 text-[#FFB020] shrink-0" aria-hidden="true" />
            <span>{copy.aiCta}</span>
          </button>
        </div>
      </section>


      {/* مسار فيينو المتعرج */}
      <section aria-label="مسار الدراسة مع فيينو" className="research-card p-5 overflow-hidden">
        <h2 className="text-lg font-black text-[var(--text-primary)]">مسارك مع فيينو</h2>
        <p className="text-xs font-bold text-[var(--text-secondary)] mt-0.5">خطوة صغيرة كل يوم، ونجوم في الطريق ⭐</p>
        <div className="relative mt-4 space-y-1">
          {[
            { label: "غرف الدردشة", sub: "قابل زملاءك", color: "#14B8A6", dark: "#0F766E", align: "me-auto", act: onOpenChat },
            { label: "ابحث عن موضوع", sub: "فيديوهات ومصادر", color: "#1CB0F6", dark: "#1899D6", align: "mx-auto", act: onOpenSearch },
            { label: "المجتمع", sub: "أسئلة ومساعدة", color: "#8B5CF6", dark: "#6D28D9", align: "ms-auto", act: onOpenCommunity },
            { label: "الجامعات", sub: "اكتشف جامعتك", color: "#FF9600", dark: "#E08600", align: "mx-auto", act: onOpenUniversities },
          ].map((s, i) => (
            <div key={s.label} className={`flex flex-col items-center w-36 ${s.align}`}>
              {i > 0 && <span aria-hidden="true" className="text-[#C4B5FD] text-lg leading-none tracking-[0.35em]">•••</span>}
              <button type="button" onClick={s.act} className="w-[72px] h-[72px] rounded-full text-white text-2xl font-black cursor-pointer active:translate-y-1 transition-transform" style={{ background: s.color, boxShadow: `0 6px 0 ${s.dark}` }} aria-label={s.label}>{i + 1}</button>
              <span className="mt-1.5 text-xs font-black text-[var(--text-primary)]">{s.label}</span>
              <span className="text-[11px] font-bold text-[var(--text-secondary)]">{s.sub}</span>
              <span aria-hidden="true" className="text-[#FFC93C] text-sm tracking-widest">★★★</span>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Actions */}
      <section
        className={`grid grid-cols-2 gap-2.5 ${
          onOpenChat ? "sm:grid-cols-5" : "sm:grid-cols-4"
        }`}
      >
        <button
          type="button"
          onClick={onOpenSearch}
          className="research-card interactive-card p-3.5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
        >
          <span className="w-14 h-14 rounded-2xl bg-[#FFF3D6] border-b-4 border-[#FFC93C] flex items-center justify-center">
            <FlaskConical className="w-7 h-7" style={{color:"#1CB0F6"}} />
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
            {copy.quickSearch}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCompare}
          className="research-card interactive-card p-3.5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
        >
          <span className="w-14 h-14 rounded-2xl bg-[#FFF3D6] border-b-4 border-[#FFC93C] flex items-center justify-center">
            <Columns2 className="w-7 h-7" style={{color:"#8B5CF6"}} />
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
            {copy.quickCompare}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenUniversities}
          className="research-card interactive-card p-3.5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
        >
          <span className="w-14 h-14 rounded-2xl bg-[#FFF3D6] border-b-4 border-[#FFC93C] flex items-center justify-center">
            <GraduationCap className="w-7 h-7" style={{color:"#F59E0B"}} />
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
            {copy.quickUniversities}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCommunity}
          className="research-card interactive-card p-3.5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
        >
          <span className="w-14 h-14 rounded-2xl bg-[#FFF3D6] border-b-4 border-[#FFC93C] flex items-center justify-center">
            <Users className="w-7 h-7" style={{color:"#FF4B8B"}} />
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
            {copy.quickCommunity}
          </span>
        </button>

        {onOpenChat && (
          <button
            type="button"
            onClick={onOpenChat}
            className="col-span-2 sm:col-span-1 research-card interactive-card p-3.5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer border-[#FFB020]/60"
          >
            <span className="w-14 h-14 rounded-2xl bg-[#CCFBF1] border-b-4 border-[#14B8A6] flex items-center justify-center">
              <MessageSquare className="w-7 h-7" style={{color:"#14B8A6"}} />
            </span>
            <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
              {copy.quickChat}
            </span>
          </button>
        )}
      </section>

      {onOpenReels && (
        <section className="rounded-[20px] bg-gradient-to-r from-[#4C1D95] via-[#7C3AED] to-[#8B5CF6] text-white p-4 border border-[#FFB020]/45 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#FFB020]/20 border border-[#FFB020]/60 text-[#FFE29A] flex items-center justify-center shrink-0">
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
              {recentBrief && (
                <button
                  type="button"
                  onClick={onOpenSearch}
                  className="btn-gold-gradient min-h-[36px] px-4 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer"
                >
                  {copy.openBrief}
                </button>
              )}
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
