import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  AtSign,
  Award,
  BadgeCheck,
  Bookmark,
  Check,
  Clapperboard,
  Copy,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X
} from "lucide-react";
import type { AppLanguage } from "../lib/languageStore";
import { getFreshIdToken } from "../lib/firebase";
import {
  awardClientDailyXp,
  getClientXpSummary,
  getInfluentialVerifiedLabel,
  hasRecordedPostView,
  markPostViewRecorded
} from "../lib/scholarIntegrity";
import {
  ApiHttpError,
  fetchJsonWithTimeout,
  formatApiDiagnostic,
  hasConfiguredApiBackend,
  useSwrResource
} from "../lib/swrFetch";
import { resolveAppAssetUrl } from "../lib/mediaUrl";
import { uploadMomentMedia } from "../profile/profileService";

export interface ReelCommentItem {
  id: string;
  userId?: string;
  authorName: string;
  authorHandle: string;
  body: string;
  mentions?: string[];
  createdAt: number;
}

export interface ReelItem {
  id: string;
  userId: string;
  authorName: string;
  authorHandle: string;
  authorField?: string;
  authorUniversity?: string;
  authorAvatarUrl?: string;
  authorLevel?: string;
  authorVerified?: boolean;
  isInfluentialVerified?: boolean;
  authorXp?: number;
  isFriend?: boolean;
  kind: string;
  field?: string;
  title: string;
  body: string;
  mediaUrl?: string;
  videoUrl?: string;
  mediaType?: "image" | "video";
  views?: number;
  likes: string[];
  comments: ReelCommentItem[];
  pinned?: boolean;
  createdAt: number;
}

interface DirectoryPeer {
  id: string;
  name: string;
  username: string;
  university?: string;
  avatarUrl?: string;
  verified?: boolean;
  isInfluentialVerified?: boolean;
}

interface ReelsViewerProps {
  lang: AppLanguage;
  user: User | null;
  standalone?: boolean;
  onBack?: () => void;
  onOpenProfile: (handle?: string | null) => void;
}

type ReelScope = "suggested" | "friends";

interface ReelsCopy {
  tabSuggested: string;
  tabFriends: string;
  createBtn: string;
  loadingTitle: string;
  loadingSub: string;
  emptySuggestedTitle: string;
  emptySuggestedSub: string;
  emptyFriendsTitle: string;
  emptyFriendsSub: string;
  publishFirstBtn: string;
  switchToSuggestedBtn: string;
  retryBtn: string;
  loadError: string;
  commentsTitle: string;
  noCommentsYet: string;
  commentPlaceholder: string;
  sendBtn: string;
  mentionColleagueHint: string;
  shareSheetTitle: string;
  copyLinkBtn: string;
  copiedLink: string;
  tagColleagueTitle: string;
  tagColleaguePlaceholder: string;
  sendTagBtn: string;
  taggedToast: string;
  savedToast: string;
  unsavedToast: string;
  xpWatchToast: string;
  xpPublishCatTitle: string;
  xpPublishCatSub: string;
  composeTitle: string;
  videoPickerLabel: string;
  videoPickerHint: string;
  reelTitlePh: string;
  reelFieldPh: string;
  reelBodyPh: string;
  publishingBtn: string;
  publishBtn: string;
  videoMissingError: string;
  videoPlaybackFallback: string;
  friendBadge: string;
  closeBtn: string;
  backBtn: string;
  dailyXpLabel: string;
}

const REELS_COPY: Record<AppLanguage, ReelsCopy> = {
  ar: {
    tabSuggested: "المقترحات",
    tabFriends: "الأصدقاء / المجتمع",
    createBtn: "نشر ريلز",
    loadingTitle: "جارٍ تجهيز مقاطع الريلز الأكاديمية...",
    loadingSub: "نحمّل المقطع النشط فقط لحماية ذاكرة هاتفك وسرعة التصفح.",
    emptySuggestedTitle: "لا توجد مقاطع ريلز بعد!",
    emptySuggestedSub: "كن أول طالب يشارك ملخصاً مرئياً أو تجربة جامعية قصيرة واربح نقاط XP.",
    emptyFriendsTitle: "لا توجد مقاطع من أصدقائك حالياً",
    emptyFriendsSub: "تواصل مع زملاء تخصصك من دليل الباحثين أو استكشف تبويب المقترحات.",
    publishFirstBtn: "نشر أول ريلز",
    switchToSuggestedBtn: "تصفح المقترحات",
    retryBtn: "إعادة المحاولة",
    loadError: "تعذّر تحميل مقاطع الريلز ضمن المهلة.",
    commentsTitle: "التعليقات السريعة",
    noCommentsYet: "لا توجد تعليقات بعد. شارك رأيك أو أشر لزميل!",
    commentPlaceholder: "اكتب تعليقاً أو @إشارة لزميل...",
    sendBtn: "إرسال",
    mentionColleagueHint: "إشارة سريعة لزميل:",
    shareSheetTitle: "مشاركة وإشارة لزميل",
    copyLinkBtn: "نسخ رابط المقطع",
    copiedLink: "تم نسخ الرابط ✓",
    tagColleagueTitle: "أشر لزميل ليشاهد هذا الريلز",
    tagColleaguePlaceholder: "اكتب رسالة مرفقة (اختياري)...",
    sendTagBtn: "إشارة وإرسال",
    taggedToast: "تمت الإشارة لزميلك بنجاح ✓",
    savedToast: "تم حفظ الريلز في مفضلتك ✓",
    unsavedToast: "تمت إزالة الحفظ",
    xpWatchToast: "+2 XP مشاهدة ريلز علمي",
    xpPublishCatTitle: "رائع! تم نشر الريلز بنجاح 🎉",
    xpPublishCatSub: "تمت إضافة نقاط خبرة جديدة إلى رصيدك نحو شارة الطالب المؤثر.",
    composeTitle: "نشر مقطع ريلز أكاديمي قصير",
    videoPickerLabel: "اختر فيديو قصير (MP4 / WEBM / MOV)",
    videoPickerHint: "الحد الأقصى 22 MB — يفضّل عمودي 9:16 (15 إلى 60 ثانية)",
    reelTitlePh: "عنوان مختصر للريلز (مثلاً: تلخيص خوارزمية Dijkstra في 30 ثانية)",
    reelFieldPh: "التخصص أو المادة",
    reelBodyPh: "ملاحظة أو وصف سريع للطلبة...",
    publishingBtn: "جارٍ الرفع والنشر...",
    publishBtn: "نشر الريلز الآن",
    videoMissingError: "يرجى اختيار ملف فيديو قصير أولاً.",
    videoPlaybackFallback: "تعذّر تشغيل الفيديو مؤقتاً — يمكنك إعادة المحاولة أو التمرير للمقطع التالي.",
    friendBadge: "زميل",
    closeBtn: "إغلاق",
    backBtn: "رجوع",
    dailyXpLabel: "نقاط اليوم"
  },
  en: {
    tabSuggested: "Suggested",
    tabFriends: "Friends & Community",
    createBtn: "Post Reel",
    loadingTitle: "Loading short academic Reels...",
    loadingSub: "Only the active clip streams in memory for smooth mobile playback.",
    emptySuggestedTitle: "No short Reels yet!",
    emptySuggestedSub: "Be the first scholar to share a quick concept clip or campus tip and earn XP.",
    emptyFriendsTitle: "No Reels from friends yet",
    emptyFriendsSub: "Connect with peers in Researchers or switch to Suggested Reels.",
    publishFirstBtn: "Post First Reel",
    switchToSuggestedBtn: "Browse Suggested",
    retryBtn: "Retry",
    loadError: "Could not load Reels right now.",
    commentsTitle: "Quick Comments",
    noCommentsYet: "No comments yet. Share a thought or @mention a peer!",
    commentPlaceholder: "Add a quick comment or @mention...",
    sendBtn: "Send",
    mentionColleagueHint: "Quick @mention peer:",
    shareSheetTitle: "Share & Tag Colleague",
    copyLinkBtn: "Copy Reel Link",
    copiedLink: "Link Copied ✓",
    tagColleagueTitle: "Tag a colleague on this Reel",
    tagColleaguePlaceholder: "Optional note with mention...",
    sendTagBtn: "Tag Peer",
    taggedToast: "Colleague tagged ✓",
    savedToast: "Saved Reel to bookmarks ✓",
    unsavedToast: "Removed from saved",
    xpWatchToast: "+2 XP Academic Reel Watched",
    xpPublishCatTitle: "Awesome! Your Reel is live 🎉",
    xpPublishCatSub: "New XP points were added toward your daily scholar goal.",
    composeTitle: "Publish Short Academic Reel",
    videoPickerLabel: "Choose short video (MP4 / WEBM / MOV)",
    videoPickerHint: "Up to 22 MB — vertical 9:16 recommended (15–60s)",
    reelTitlePh: "Short title (e.g. Dijkstra algorithm in 30 seconds)",
    reelFieldPh: "Field or Course",
    reelBodyPh: "Quick note or summary...",
    publishingBtn: "Uploading & Publishing...",
    publishBtn: "Publish Reel",
    videoMissingError: "Please choose a short video file first.",
    videoPlaybackFallback: "Video temporarily unavailable — tap retry or swipe to the next Reel.",
    friendBadge: "Peer",
    closeBtn: "Close",
    backBtn: "Back",
    dailyXpLabel: "Daily XP"
  },
  fr: {
    tabSuggested: "Suggestions",
    tabFriends: "Amis & Communauté",
    createBtn: "Publier Reel",
    loadingTitle: "Chargement des Reels académiques...",
    loadingSub: "Seule la vidéo visible est chargée pour préserver la mémoire Android.",
    emptySuggestedTitle: "Aucun Reel pour l'instant !",
    emptySuggestedSub: "Soyez le premier à partager un court résumé ou moment du campus.",
    emptyFriendsTitle: "Aucun Reel de vos amis",
    emptyFriendsSub: "Connectez-vous avec des pairs ou explorez les Suggestions.",
    publishFirstBtn: "Publier le 1er Reel",
    switchToSuggestedBtn: "Voir Suggestions",
    retryBtn: "Réessayer",
    loadError: "Impossible de charger les Reels.",
    commentsTitle: "Commentaires rapides",
    noCommentsYet: "Aucun commentaire. Soyez le premier à réagir !",
    commentPlaceholder: "Commentaire ou @mention...",
    sendBtn: "Envoyer",
    mentionColleagueHint: "Mentionner un pair :",
    shareSheetTitle: "Partager & Identifier",
    copyLinkBtn: "Copier le lien",
    copiedLink: "Lien copié ✓",
    tagColleagueTitle: "Identifier un collègue sur ce Reel",
    tagColleaguePlaceholder: "Message optionnel...",
    sendTagBtn: "Identifier",
    taggedToast: "Collègue identifié ✓",
    savedToast: "Reel enregistré ✓",
    unsavedToast: "Retiré des favoris",
    xpWatchToast: "+2 XP Reel académique regardé",
    xpPublishCatTitle: "Bravo ! Votre Reel est en ligne 🎉",
    xpPublishCatSub: "Points XP ajoutés à votre progression quotidienne.",
    composeTitle: "Publier un court Reel académique",
    videoPickerLabel: "Choisir une vidéo (MP4 / WEBM / MOV)",
    videoPickerHint: "Max 22 Mo — format vertical 9:16 recommandé",
    reelTitlePh: "Titre court du Reel",
    reelFieldPh: "Discipline ou matière",
    reelBodyPh: "Note rapide pour les étudiants...",
    publishingBtn: "Envoi en cours...",
    publishBtn: "Publier maintenant",
    videoMissingError: "Veuillez sélectionner un fichier vidéo.",
    videoPlaybackFallback: "Lecture indisponible — réessayez ou passez au suivant.",
    friendBadge: "Pair",
    closeBtn: "Fermer",
    backBtn: "Retour",
    dailyXpLabel: "XP du jour"
  }
};

function getActor(user: User | null) {
  let id = user?.uid || "";
  let storedName = "";
  let storedHandle = "";
  if (typeof window !== "undefined") {
    try {
      if (!id) id = localStorage.getItem("7s_peer_id") || "";
      const raw = localStorage.getItem("7s_prof");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.name) storedName = String(parsed.name);
        if (parsed?.username) storedHandle = String(parsed.username);
      }
    } catch {}
  }
  if (!id) id = "guest_scholar";
  const name = user?.displayName || storedName || "Scholar";
  const handle = (user?.email?.split("@")[0] || storedHandle || "scholar")
    .toLowerCase()
    .replace(/^@+/, "");
  return { id, name, handle };
}

function resolveMediaSrc(rawUrl?: string): string {
  return resolveAppAssetUrl(rawUrl);
}

function getSavedSet(actorId: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(`7s_saved_posts_v1_${actorId}`);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function persistSavedSet(actorId: string, set: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`7s_saved_posts_v1_${actorId}`, JSON.stringify(Array.from(set)));
  } catch {}
}

export const ReelsViewer: React.FC<ReelsViewerProps> = ({
  lang,
  user,
  standalone = false,
  onBack,
  onOpenProfile
}) => {
  const copy = REELS_COPY[lang] || REELS_COPY.ar;
  const actor = useMemo(() => getActor(user), [user]);
  const influentialLabel = getInfluentialVerifiedLabel(lang);

  const [scope, setScope] = useState<ReelScope>("suggested");
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [videoErrors, setVideoErrors] = useState<Record<string, boolean>>({});
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});
  const [savedIds, setSavedIds] = useState<Set<string>>(() => getSavedSet(actor.id));
  const [xpSummary, setXpSummary] = useState(() => getClientXpSummary());

  // Drawers & Modals
  const [commentsReelId, setCommentsReelId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  const [shareReel, setShareReel] = useState<ReelItem | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [tagNote, setTagNote] = useState("");
  const [taggingBusy, setTaggingBusy] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [reelTitle, setReelTitle] = useState("");
  const [reelField, setReelField] = useState("");
  const [reelBody, setReelBody] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [composeError, setComposeError] = useState("");
  const [publishing, setPublishing] = useState(false);

  // Toast & Playful Cat Celebration
  const [toast, setToast] = useState<string | null>(null);
  const [celebrateVisible, setCelebrateVisible] = useState(false);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);
  const recordedViewsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setSavedIds(getSavedSet(actor.id));
  }, [actor.id]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const reelsSwr = useSwrResource<{ reels: ReelItem[] }>(
    `community_reels_v1_${scope}_${actor.id}`,
    (signal) => {
      if (!hasConfiguredApiBackend()) {
        return Promise.reject(
          new ApiHttpError(
            "Backend API unavailable on static deployment",
            404,
            "STATIC_NO_API_BASE",
            true
          )
        );
      }
      return fetchJsonWithTimeout<{ reels: ReelItem[] }>(
        `/api/community/reels?scope=${scope}&peerId=${encodeURIComponent(actor.id)}`,
        { signal },
        8000
      );
    },
    { timeoutMs: 8000 }
  );

  const peersSwr = useSwrResource<{ profiles: DirectoryPeer[] }>(
    "community_reels_peers_v1",
    (signal) => {
      if (!hasConfiguredApiBackend()) {
        return Promise.resolve({ profiles: [] });
      }
      return fetchJsonWithTimeout<{ profiles: DirectoryPeer[] }>("/api/directory", { signal }, 8000);
    },
    { timeoutMs: 8000 }
  );

  const reels = useMemo(() => reelsSwr.data?.reels || [], [reelsSwr.data]);
  const activeReel = reels[activeIndex] || null;
  const commentTargetReel = useMemo(
    () => reels.find((r) => r.id === commentsReelId) || null,
    [reels, commentsReelId]
  );

  const suggestedPeers = useMemo(
    () => (peersSwr.data?.profiles || []).filter((p) => p.id !== actor.id).slice(0, 8),
    [peersSwr.data, actor.id]
  );

  // Reset active slide cleanly when switching scope tabs, or jump to ?reel=id deep-link
  const deepLinkedReelAppliedRef = useRef(false);
  useEffect(() => {
    setActiveIndex(0);
    setPaused(false);
    if (scrollerRef.current) {
      scrollerRef.current.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [scope]);

  useEffect(() => {
    if (deepLinkedReelAppliedRef.current || reels.length === 0 || typeof window === "undefined") {
      return;
    }
    const targetId = new URLSearchParams(window.location.search).get("reel")?.trim();
    if (!targetId) {
      deepLinkedReelAppliedRef.current = true;
      return;
    }
    const foundIdx = reels.findIndex((r) => r.id === targetId);
    if (foundIdx >= 0) {
      deepLinkedReelAppliedRef.current = true;
      setActiveIndex(foundIdx);
      window.requestAnimationFrame(() => {
        const el = scrollerRef.current?.querySelector<HTMLElement>(`[data-reel-idx="${foundIdx}"]`);
        el?.scrollIntoView({ behavior: "auto" });
      });
    }
  }, [reels]);

  // Clamp activeIndex if list shrinks
  useEffect(() => {
    if (reels.length > 0 && activeIndex >= reels.length) {
      setActiveIndex(0);
    }
  }, [reels.length, activeIndex]);

  // Track visible slide index via IntersectionObserver (low overhead)
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root || reels.length === 0 || typeof IntersectionObserver === "undefined") return;

    const obs = new IntersectionObserver(
      (entries) => {
        let bestIdx = -1;
        let bestRatio = 0.55;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            const raw = entry.target.getAttribute("data-reel-idx");
            const idx = raw !== null ? Number(raw) : -1;
            if (Number.isInteger(idx) && idx >= 0) {
              bestRatio = entry.intersectionRatio;
              bestIdx = idx;
            }
          }
        }
        if (bestIdx >= 0) {
          setActiveIndex((prev) => {
            if (prev !== bestIdx) setPaused(false);
            return bestIdx;
          });
        }
      },
      { root, threshold: [0.55, 0.75] }
    );

    const slides = root.querySelectorAll<HTMLElement>("[data-reel-idx]");
    slides.forEach((el) => obs.observe(el));

    return () => obs.disconnect();
  }, [reels, scope]);

  // Strict single-active video memory cleanup & visibility pause for low-end Android
  useEffect(() => {
    const onVis = () => {
      const vid = activeVideoRef.current;
      if (!vid) return;
      if (document.hidden) {
        vid.pause();
      } else if (!paused && !commentsReelId && !shareReel && !composeOpen) {
        void vid.play().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [paused, commentsReelId, shareReel, composeOpen]);

  // Pause video when bottom sheets/modals are open to reduce GPU/CPU load
  useEffect(() => {
    const vid = activeVideoRef.current;
    if (!vid) return;
    if (paused || commentsReelId || shareReel || composeOpen) {
      vid.pause();
    } else {
      void vid.play().catch(() => {});
    }
  }, [paused, commentsReelId, shareReel, composeOpen, activeIndex]);

  // Release hardware video buffers aggressively when slide changes or unmounts
  useEffect(() => {
    const vid = activeVideoRef.current;
    return () => {
      if (vid) {
        try {
          vid.pause();
          vid.removeAttribute("src");
          vid.load();
        } catch {}
      }
    };
  }, [activeIndex, scope]);

  // Deduplicated watch tracking + daily capped XP after 2s dwell on visible Reel
  useEffect(() => {
    if (!activeReel || paused) return;
    if (activeReel.userId === actor.id) return;
    if (recordedViewsRef.current.has(activeReel.id) || hasRecordedPostView(actor.id, activeReel.id)) {
      return;
    }

    const reelId = activeReel.id;
    const timer = window.setTimeout(async () => {
      if (recordedViewsRef.current.has(reelId)) return;
      recordedViewsRef.current.add(reelId);
      try {
        const token = await getFreshIdToken().catch(() => null);
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetchJsonWithTimeout<{ views?: number; counted?: boolean }>(
          `/api/community/posts/${encodeURIComponent(reelId)}/view`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({})
          },
          8000
        );
        markPostViewRecorded(actor.id, reelId);
        if (typeof res?.views === "number") {
          reelsSwr.setData((prev) => ({
            reels: (prev?.reels || []).map((r) =>
              r.id === reelId ? { ...r, views: res.views } : r
            )
          }));
        }
        if (res?.counted) {
          const xpRes = awardClientDailyXp("reelWatch");
          setXpSummary(getClientXpSummary());
          if (xpRes.gained > 0) {
            setToast(copy.xpWatchToast);
          }
        }
      } catch {
        recordedViewsRef.current.delete(reelId);
      }
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [activeReel, paused, actor.id, copy.xpWatchToast, reelsSwr]);

  const handleToggleLike = useCallback(
    async (reel: ReelItem) => {
      const alreadyLiked = (reel.likes || []).includes(actor.id);
      const optimisticLikes = alreadyLiked
        ? reel.likes.filter((id) => id !== actor.id)
        : [...reel.likes, actor.id];

      reelsSwr.setData((prev) => ({
        reels: (prev?.reels || []).map((r) =>
          r.id === reel.id ? { ...r, likes: optimisticLikes } : r
        )
      }));

      try {
        const token = await getFreshIdToken().catch(() => null);
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetchJsonWithTimeout<{ likes: string[] }>(
          `/api/community/posts/${encodeURIComponent(reel.id)}/like`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({})
          },
          8000
        );
        if (Array.isArray(res?.likes)) {
          reelsSwr.setData((prev) => ({
            reels: (prev?.reels || []).map((r) =>
              r.id === reel.id ? { ...r, likes: res.likes } : r
            )
          }));
        }
      } catch {}
    },
    [actor.id, reelsSwr]
  );

  const handleToggleSave = (reelId: string) => {
    const next = new Set(savedIds);
    const willSave = !next.has(reelId);
    if (willSave) next.add(reelId);
    else next.delete(reelId);
    setSavedIds(next);
    persistSavedSet(actor.id, next);
    setToast(willSave ? copy.savedToast : copy.unsavedToast);
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentTargetReel || !commentText.trim() || sendingComment) return;
    const text = commentText.trim();
    const mentions = Array.from(text.matchAll(/@([a-zA-Z0-9_.-]{2,32})/g)).map((m) => m[1]);
    setSendingComment(true);
    setCommentText("");
    try {
      const token = await getFreshIdToken().catch(() => null);
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetchJsonWithTimeout<{ comments: ReelCommentItem[] }>(
        `/api/community/posts/${encodeURIComponent(commentTargetReel.id)}/comments`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            authorName: actor.name,
            authorHandle: actor.handle,
            body: text,
            mentions
          })
        },
        8000
      );
      awardClientDailyXp("comment");
      setXpSummary(getClientXpSummary());
      reelsSwr.setData((prev) => ({
        reels: (prev?.reels || []).map((r) =>
          r.id === commentTargetReel.id ? { ...r, comments: res.comments || r.comments } : r
        )
      }));
    } catch {
      setCommentText(text);
    } finally {
      setSendingComment(false);
    }
  };

  const handleTagColleague = async (peer: DirectoryPeer) => {
    if (!shareReel || taggingBusy) return;
    setTaggingBusy(true);
    const mentionHandle = (peer.username || peer.id).replace(/^@+/, "");
    const text = `@${mentionHandle}${tagNote.trim() ? ` — ${tagNote.trim()}` : " 🎓"}`;
    try {
      const token = await getFreshIdToken().catch(() => null);
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetchJsonWithTimeout<{ comments: ReelCommentItem[] }>(
        `/api/community/posts/${encodeURIComponent(shareReel.id)}/comments`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            authorName: actor.name,
            authorHandle: actor.handle,
            body: text,
            mentions: [mentionHandle]
          })
        },
        8000
      );
      awardClientDailyXp("comment");
      setXpSummary(getClientXpSummary());
      reelsSwr.setData((prev) => ({
        reels: (prev?.reels || []).map((r) =>
          r.id === shareReel.id ? { ...r, comments: res.comments || r.comments } : r
        )
      }));
      setTagNote("");
      setShareReel(null);
      setToast(`${copy.taggedToast} (@${mentionHandle})`);
    } finally {
      setTaggingBusy(false);
    }
  };

  const handleCopyReelLink = async (reel: ReelItem) => {
    const prefix = import.meta.env.BASE_URL || "/";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}${prefix}?tab=reels&reel=${encodeURIComponent(reel.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: reel.title || "7Salah Scholar Reel", url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {}
  };

  const handlePublishReel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoFile) {
      setComposeError(copy.videoMissingError);
      return;
    }
    setPublishing(true);
    setComposeError("");
    try {
      const uploaded = await uploadMomentMedia(videoFile, actor.id);
      const token = await getFreshIdToken().catch(() => null);
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetchJsonWithTimeout<{ post: ReelItem }>(
        "/api/community/posts",
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            authorName: actor.name,
            authorHandle: actor.handle,
            authorField: reelField.trim(),
            field: reelField.trim(),
            kind: "reel",
            title: reelTitle.trim() || copy.tabSuggested,
            body: reelBody.trim(),
            mediaUrl: uploaded.mediaUrl,
            mediaType: "video"
          })
        },
        15000
      );
      if (res?.post) {
        awardClientDailyXp("reel");
        setXpSummary(getClientXpSummary());
        const publishedReel: ReelItem = {
          ...res.post,
          isFriend: true
        };
        reelsSwr.setData((prev) => ({
          reels: [publishedReel, ...(prev?.reels || [])]
        }));
        setComposeOpen(false);
        setVideoFile(null);
        setReelTitle("");
        setReelField("");
        setReelBody("");
        setActiveIndex(0);
        scrollerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
        setCelebrateVisible(true);
        window.setTimeout(() => setCelebrateVisible(false), 3800);
      }
    } catch (err: any) {
      setComposeError(formatApiDiagnostic(err, lang, copy.loadError));
    } finally {
      setPublishing(false);
    }
  };

  const dir = lang === "ar" ? "rtl" : "ltr";

  return (
    <section
      dir={dir}
      className={`relative mx-auto w-full ${
        standalone ? "max-w-[460px]" : "max-w-[440px]"
      } h-[calc(100dvh-11.5rem)] min-h-[480px] max-h-[820px] rounded-[26px] overflow-hidden bg-[#050A2E] border border-[#D4AE74]/45 shadow-2xl select-none`}
    >
      {/* Top Overlay Header Bar — Two clean rows so Suggested, Friends/Community, and +Post Reel never collide on mobile */}
      <header className="absolute top-0 inset-x-0 z-20 px-3 pt-2.5 pb-2.5 bg-gradient-to-b from-[#050A2E]/95 via-[#050A2E]/82 to-transparent space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label={copy.backBtn}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                {lang === "ar" ? (
                  <ArrowRight className="w-4 h-4" />
                ) : (
                  <ArrowLeft className="w-4 h-4" />
                )}
              </button>
            )}
            <span
              title={copy.dailyXpLabel}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0E1546]/90 border border-[#D4AE74]/40 text-[11px] font-extrabold text-[#F4D992] tabular-nums shrink-0"
            >
              <Sparkles className="w-3 h-3 text-[#D4AE74]" />
              <span>
                {xpSummary.dailyXp}/{xpSummary.dailyLimit} XP
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="btn-gold-gradient min-h-[36px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 shadow-md shrink-0 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{copy.createBtn}</span>
          </button>
        </div>

        <div
          role="tablist"
          className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#0E1546]/90 border border-white/15 backdrop-blur-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === "suggested"}
            onClick={() => setScope("suggested")}
            className={`min-h-[34px] px-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold text-center leading-tight whitespace-nowrap transition-colors cursor-pointer ${
              scope === "suggested"
                ? "bg-[#14226B] text-[#F4D992] border border-[#D4AE74]/70"
                : "text-[#C5D1EE] hover:text-white border border-transparent"
            }`}
          >
            {copy.tabSuggested}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === "friends"}
            onClick={() => setScope("friends")}
            className={`min-h-[34px] px-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold text-center leading-tight whitespace-nowrap transition-colors cursor-pointer ${
              scope === "friends"
                ? "bg-[#14226B] text-[#F4D992] border border-[#D4AE74]/70"
                : "text-[#C5D1EE] hover:text-white border border-transparent"
            }`}
          >
            {copy.tabFriends}
          </button>
        </div>
      </header>

      {/* Initial Loading State */}
      {reelsSwr.loading && reels.length === 0 && (
        <div className="h-full w-full flex flex-col items-center justify-center p-6 pt-24 text-center bg-gradient-to-b from-[#050A2E] via-[#0E1546] to-[#050A2E] space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#14226B] border border-[#D4AE74]/60 flex items-center justify-center shadow-lg">
            <Loader2 className="w-7 h-7 text-[#F4D992] animate-spin" />
          </div>
          <div className="space-y-1.5 max-w-xs">
            <p className="text-sm sm:text-base font-extrabold text-white">{copy.loadingTitle}</p>
            <p className="text-xs text-[#C5D1EE] leading-relaxed">{copy.loadingSub}</p>
          </div>
        </div>
      )}

      {/* Error State */}
      {!reelsSwr.loading && reelsSwr.error && reels.length === 0 && (
        <div className="h-full w-full flex flex-col items-center justify-center p-6 pt-24 text-center bg-[#050A2E] space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#14226B] border border-[#D4AE74]/50 flex items-center justify-center">
            <AlertCircle className="w-7 h-7 text-[#F4D992]" />
          </div>
          <div className="space-y-1.5 max-w-xs">
            <p className="text-sm font-bold text-[#DCE5FB]">{copy.loadError}</p>
            <p className="text-[11.5px] text-[#9FB0DC] leading-relaxed">
              {formatApiDiagnostic(new Error(reelsSwr.error), lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={reelsSwr.retry}
            className="btn-gold-gradient min-h-[44px] px-5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{copy.retryBtn}</span>
          </button>
        </div>
      )}

      {/* Empty State */}
      {!reelsSwr.loading && !reelsSwr.error && reels.length === 0 && (
        <div className="h-full w-full flex flex-col items-center justify-center p-6 pt-24 text-center bg-gradient-to-b from-[#050A2E] via-[#0E1546] to-[#050A2E] space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#14226B] border border-[#D4AE74]/60 flex items-center justify-center shadow-lg">
            <Clapperboard className="w-7 h-7 text-[#F4D992]" />
          </div>
          <div className="space-y-1.5 max-w-xs">
            <p className="text-sm sm:text-base font-extrabold text-white">
              {scope === "friends" ? copy.emptyFriendsTitle : copy.emptySuggestedTitle}
            </p>
            <p className="text-xs text-[#C5D1EE] leading-relaxed">
              {scope === "friends" ? copy.emptyFriendsSub : copy.emptySuggestedSub}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setComposeOpen(true)}
              className="btn-gold-gradient min-h-[44px] px-5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Clapperboard className="w-4 h-4" />
              <span>{copy.publishFirstBtn}</span>
            </button>
            {scope === "friends" && (
              <button
                type="button"
                onClick={() => setScope("suggested")}
                className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/18 border border-white/25 text-xs font-extrabold text-white cursor-pointer"
              >
                {copy.switchToSuggestedBtn}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Vertical Snap-Scroll Reels Container */}
      {reels.length > 0 && (
        <div
          ref={scrollerRef}
          className="h-full w-full overflow-y-auto snap-y snap-mandatory overscroll-y-contain scroll-smooth"
        >
          {reels.map((reel, idx) => {
            const isActive = idx === activeIndex;
            const isNear = Math.abs(idx - activeIndex) <= 1;
            const src = resolveMediaSrc(reel.mediaUrl || reel.videoUrl);
            const liked = (reel.likes || []).includes(actor.id);
            const isSaved = savedIds.has(reel.id);
            const initial = Array.from(reel.authorName || "S")[0] || "S";
            const hasVideoErr = Boolean(videoErrors[reel.id]);

            return (
              <article
                key={reel.id}
                data-reel-idx={idx}
                className="relative h-full w-full snap-start snap-always flex items-center justify-center bg-gradient-to-b from-[#050A2E] via-[#0E1546] to-[#050A2E] overflow-hidden"
              >
                {/* STRICT SINGLE-VIDEO MOUNT FOR LOW-END ANDROID MEMORY */}
                {isActive && src && !hasVideoErr ? (
                  <video
                    ref={(el) => {
                      if (isActive) activeVideoRef.current = el;
                    }}
                    src={src}
                    autoPlay
                    loop
                    playsInline
                    muted={muted}
                    preload="auto"
                    onClick={() => setPaused((p) => !p)}
                    onError={() => setVideoErrors((prev) => ({ ...prev, [reel.id]: true }))}
                    className="w-full h-full object-cover cursor-pointer"
                  />
                ) : (
                  /* Lightweight placeholder for inactive / far slides (zero codec/buffer RAM) */
                  <div
                    onClick={() => {
                      if (isActive && hasVideoErr) {
                        setVideoErrors((prev) => ({ ...prev, [reel.id]: false }));
                      }
                    }}
                    className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#050A2E] via-[#0E1546] to-[#14226B]"
                  >
                    {isNear ? (
                      <>
                        <Clapperboard className="w-10 h-10 text-[#D4AE74]/80 mb-3" />
                        <p className="text-sm font-extrabold text-white max-w-xs line-clamp-2">
                          {reel.title}
                        </p>
                        {isActive && hasVideoErr && (
                          <p className="mt-2 text-xs text-[#C5D1EE] max-w-xs">
                            {copy.videoPlaybackFallback}
                          </p>
                        )}
                      </>
                    ) : null}
                  </div>
                )}

                {/* Pause indicator when tapped */}
                {isActive && paused && !hasVideoErr && (
                  <button
                    type="button"
                    aria-label="Play"
                    onClick={() => setPaused(false)}
                    className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-[#050A2E]/65 border border-[#D4AE74]/70 text-white flex items-center justify-center backdrop-blur-sm cursor-pointer"
                  >
                    <Play className="w-7 h-7 fill-white ms-0.5" />
                  </button>
                )}

                {/* Bottom Gradient Scrim for High-Contrast Readability */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#050A2E]/95 via-[#050A2E]/65 to-transparent"
                />

                {/* Thumb-Zone Action Rail (End Side) — 44x44+ touch targets */}
                <div className="absolute bottom-5 end-2.5 z-20 flex flex-col items-center gap-3">
                  {/* Mute / Unmute */}
                  <button
                    type="button"
                    aria-label={muted ? "Unmute" : "Mute"}
                    onClick={() => setMuted((m) => !m)}
                    className="w-11 h-11 rounded-full bg-[#0E1546]/80 border border-white/20 text-white flex items-center justify-center backdrop-blur-md active:scale-95 transition-transform cursor-pointer"
                  >
                    {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </button>

                  {/* Like */}
                  <button
                    type="button"
                    onClick={() => void handleToggleLike(reel)}
                    className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-white active:scale-95 transition-transform cursor-pointer"
                  >
                    <span
                      className={`w-11 h-11 rounded-full border flex items-center justify-center backdrop-blur-md ${
                        liked
                          ? "bg-[#D4AE74]/25 border-[#D4AE74] text-[#F4D992]"
                          : "bg-[#0E1546]/80 border-white/20 text-white"
                      }`}
                    >
                      <Heart className={`w-5 h-5 ${liked ? "fill-[#F4D992]" : ""}`} />
                    </span>
                    <span className="text-[11px] font-extrabold tabular-nums drop-shadow">
                      {(reel.likes || []).length}
                    </span>
                  </button>

                  {/* Quick Comment */}
                  <button
                    type="button"
                    onClick={() => setCommentsReelId(reel.id)}
                    className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-white active:scale-95 transition-transform cursor-pointer"
                  >
                    <span className="w-11 h-11 rounded-full bg-[#0E1546]/80 border border-white/20 flex items-center justify-center backdrop-blur-md">
                      <MessageCircle className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] font-extrabold tabular-nums drop-shadow">
                      {(reel.comments || []).length}
                    </span>
                  </button>

                  {/* Share / Tag Colleague */}
                  <button
                    type="button"
                    onClick={() => {
                      setCopiedLink(false);
                      setTagNote("");
                      setShareReel(reel);
                    }}
                    className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-white active:scale-95 transition-transform cursor-pointer"
                  >
                    <span className="w-11 h-11 rounded-full bg-[#0E1546]/80 border border-white/20 flex items-center justify-center backdrop-blur-md">
                      <Share2 className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-bold drop-shadow">@</span>
                  </button>

                  {/* Save / Bookmark */}
                  <button
                    type="button"
                    aria-label="Save"
                    onClick={() => handleToggleSave(reel.id)}
                    className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-white active:scale-95 transition-transform cursor-pointer"
                  >
                    <span
                      className={`w-11 h-11 rounded-full border flex items-center justify-center backdrop-blur-md ${
                        isSaved
                          ? "bg-[#D4AE74]/25 border-[#D4AE74] text-[#F4D992]"
                          : "bg-[#0E1546]/80 border-white/20 text-white"
                      }`}
                    >
                      <Bookmark className={`w-5 h-5 ${isSaved ? "fill-[#F4D992]" : ""}`} />
                    </span>
                  </button>
                </div>

                {/* Creator Info, Academic Level, Badges & Caption (Start-Bottom Overlay) */}
                <div className="absolute bottom-5 start-3.5 end-16 z-20 space-y-2 text-white">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(reel.authorHandle || reel.userId)}
                    className="flex items-center gap-2.5 text-start cursor-pointer group"
                  >
                    <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-[#D4AE74] bg-[#14226B] text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                      {reel.authorAvatarUrl && !brokenAvatars[reel.authorAvatarUrl] ? (
                        <img
                          src={resolveMediaSrc(reel.authorAvatarUrl)}
                          alt={reel.authorName}
                          onError={() =>
                            setBrokenAvatars((prev) => ({
                              ...prev,
                              [reel.authorAvatarUrl!]: true
                            }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{initial}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-extrabold truncate group-hover:underline">
                          {reel.authorName}
                        </span>
                        {reel.authorVerified && (
                          <BadgeCheck className="w-4 h-4 fill-[#2563EB] text-white shrink-0" />
                        )}
                        {reel.authorLevel && (
                          <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold text-[#F7EEDD]">
                            {reel.authorLevel}
                          </span>
                        )}
                        {reel.isFriend && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#14226B]/90 border border-[#D4AE74]/50 text-[10px] font-bold text-[#F4D992] inline-flex items-center gap-0.5">
                            <Users className="w-2.5 h-2.5" />
                            <span>{copy.friendBadge}</span>
                          </span>
                        )}
                      </div>

                      {reel.isInfluentialVerified && (
                        <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0E1546]/95 text-[#F4D992] border border-[#D4AE74] text-[10px] font-extrabold">
                          <Award className="w-3 h-3 text-[#D4AE74] shrink-0" />
                          <span>{influentialLabel}</span>
                        </div>
                      )}
                    </div>
                  </button>

                  {reel.title && (
                    <h2 className="text-sm font-extrabold leading-snug line-clamp-2 drop-shadow">
                      {reel.title}
                    </h2>
                  )}

                  {reel.body && (
                    <p className="text-xs text-[#DCE5FB] leading-relaxed line-clamp-2">
                      {reel.body}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#C5D1EE]">
                    {reel.field && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#14226B]/80 border border-[#D4AE74]/40 text-[#F4D992]">
                        {reel.field}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Eye className="w-3.5 h-3.5 opacity-80" />
                      <span>{reel.views ?? 0}</span>
                    </span>
                    {isActive && paused && (
                      <span className="inline-flex items-center gap-1 text-[#F4D992]">
                        <Pause className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Publish Celebration Banner */}
      {celebrateVisible && (
        <div
          role="status"
          className="absolute inset-x-4 top-28 z-30 rounded-2xl bg-[#0E1546]/95 border border-[#D4AE74] p-3.5 shadow-2xl backdrop-blur-md flex items-center gap-3 animate-toast-in"
        >
          <div className="w-10 h-10 rounded-xl btn-gold-gradient flex items-center justify-center shrink-0">
            <Award className="w-5 h-5 text-[#050A2E]" />
          </div>
          <div className="min-w-0 flex-1 text-start">
            <p className="text-xs sm:text-sm font-extrabold text-[#F4D992]">
              {copy.xpPublishCatTitle}
            </p>
            <p className="text-[11px] text-[#DCE5FB] mt-0.5 leading-snug">
              {copy.xpPublishCatSub}
            </p>
          </div>
          <button
            type="button"
            aria-label={copy.closeBtn}
            onClick={() => setCelebrateVisible(false)}
            className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Subtle Floating Action Toast */}
      {toast && !celebrateVisible && (
        <div
          role="status"
          className="absolute top-28 inset-x-4 mx-auto w-fit z-30 px-3.5 py-2 rounded-xl bg-[#0E1546]/95 border border-[#D4AE74] text-[#F4D992] text-xs font-extrabold shadow-lg animate-toast-in"
        >
          {toast}
        </div>
      )}

      {/* Bottom Sheet: Quick Comments */}
      {commentTargetReel && (
        <div
          className="absolute inset-0 z-40 bg-[#050A2E]/65 backdrop-blur-xs flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCommentsReelId(null);
          }}
        >
          <div className="w-full max-h-[75%] rounded-t-3xl bg-[var(--bg-card)] border-t border-[var(--gold)]/60 shadow-2xl flex flex-col p-4 space-y-3">
            <div className="w-10 h-1.5 bg-[var(--border-card)] rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                {copy.commentsTitle} ({(commentTargetReel.comments || []).length})
              </h3>
              <button
                type="button"
                aria-label={copy.closeBtn}
                onClick={() => setCommentsReelId(null)}
                className="w-9 h-9 rounded-full border border-[var(--border-card)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {suggestedPeers.length > 0 && (
              <div className="horizontal-rail items-center gap-1.5 pb-1">
                <span className="text-[11px] font-bold text-[var(--text-secondary)] shrink-0">
                  {copy.mentionColleagueHint}
                </span>
                {suggestedPeers.slice(0, 5).map((peer) => {
                  const h = (peer.username || peer.id).replace(/^@+/, "");
                  return (
                    <button
                      key={peer.id}
                      type="button"
                      onClick={() =>
                        setCommentText((prev) => `${prev ? `${prev} ` : ""}@${h} `)
                      }
                      className="shrink-0 px-2.5 py-1 rounded-xl bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[11px] font-bold text-[var(--tag-text)] cursor-pointer"
                    >
                      @{h}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-2 pe-1">
              {(commentTargetReel.comments || []).length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                  {copy.noCommentsYet}
                </p>
              ) : (
                commentTargetReel.comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] px-3 py-2 text-xs"
                  >
                    <div className="font-extrabold text-[var(--text-primary)]">
                      {c.authorName}{" "}
                      <span className="font-semibold text-[var(--text-secondary)]">
                        @{c.authorHandle}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)] mt-0.5 leading-relaxed">{c.body}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendComment} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={copy.commentPlaceholder}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs sm:text-sm text-[var(--text-primary)]"
              />
              <button
                type="submit"
                disabled={sendingComment || !commentText.trim()}
                className="btn-gold-gradient min-h-[42px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-55 cursor-pointer"
              >
                {sendingComment ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>{copy.sendBtn}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Bottom Sheet: Share & Tag a Colleague */}
      {shareReel && (
        <div
          className="absolute inset-0 z-40 bg-[#050A2E]/65 backdrop-blur-xs flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShareReel(null);
          }}
        >
          <div className="w-full max-h-[78%] rounded-t-3xl bg-[var(--bg-card)] border-t border-[var(--gold)]/60 shadow-2xl flex flex-col p-4 space-y-3">
            <div className="w-10 h-1.5 bg-[var(--border-card)] rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                <AtSign className="w-4 h-4 text-[var(--gold-dark)]" />
                <span>{copy.shareSheetTitle}</span>
              </h3>
              <button
                type="button"
                aria-label={copy.closeBtn}
                onClick={() => setShareReel(null)}
                className="w-9 h-9 rounded-full border border-[var(--border-card)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleCopyReelLink(shareReel)}
              className="w-full min-h-[44px] px-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[var(--gold)] text-xs font-extrabold text-[var(--text-primary)] flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-emerald-500" />
              ) : (
                <Copy className="w-4 h-4 text-[var(--gold-dark)]" />
              )}
              <span>{copiedLink ? copy.copiedLink : copy.copyLinkBtn}</span>
            </button>

            <div className="space-y-2 pt-1 flex-1 overflow-y-auto">
              <p className="text-xs font-extrabold text-[var(--text-secondary)]">
                {copy.tagColleagueTitle}
              </p>
              <input
                type="text"
                value={tagNote}
                onChange={(e) => setTagNote(e.target.value)}
                placeholder={copy.tagColleaguePlaceholder}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs text-[var(--text-primary)]"
              />
              <div className="space-y-1.5 pt-1">
                {suggestedPeers.map((peer) => (
                  <div
                    key={peer.id}
                    className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                        {peer.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">
                        @{peer.username}
                        {peer.university ? ` · ${peer.university}` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={taggingBusy}
                      onClick={() => void handleTagColleague(peer)}
                      className="btn-gold-gradient min-h-[36px] px-3 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {copy.sendTagBtn}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Publish New Short Reel */}
      {composeOpen && (
        <div
          className="absolute inset-0 z-40 bg-[#050A2E]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !publishing) setComposeOpen(false);
          }}
        >
          <form
            onSubmit={handlePublishReel}
            className="w-full max-w-md rounded-3xl bg-[var(--bg-card)] border border-[var(--gold)]/60 shadow-2xl p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                <Clapperboard className="w-4 h-4 text-[var(--gold-dark)]" />
                <span>{copy.composeTitle}</span>
              </h3>
              <button
                type="button"
                aria-label={copy.closeBtn}
                disabled={publishing}
                onClick={() => setComposeOpen(false)}
                className="w-9 h-9 rounded-full border border-[var(--border-card)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="block rounded-2xl border-2 border-dashed border-[var(--gold)]/60 bg-[var(--bg-surface)] p-4 text-center cursor-pointer hover:border-[var(--gold)]">
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setVideoFile(file);
                  setComposeError("");
                }}
              />
              <Upload className="w-6 h-6 text-[var(--gold-dark)] mx-auto mb-1.5" />
              <div className="text-xs font-extrabold text-[var(--text-primary)]">
                {videoFile ? (
                  <bdi dir="ltr" className="inline-block [unicode-bidi:isolate] max-w-full truncate">
                    {videoFile.name}
                  </bdi>
                ) : (
                  copy.videoPickerLabel
                )}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {copy.videoPickerHint}
              </div>
            </label>

            <input
              type="text"
              maxLength={140}
              value={reelTitle}
              onChange={(e) => setReelTitle(e.target.value)}
              placeholder={copy.reelTitlePh}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs sm:text-sm text-[var(--text-primary)]"
            />
            <input
              type="text"
              maxLength={80}
              value={reelField}
              onChange={(e) => setReelField(e.target.value)}
              placeholder={copy.reelFieldPh}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs sm:text-sm text-[var(--text-primary)]"
            />
            <textarea
              rows={2}
              maxLength={600}
              value={reelBody}
              onChange={(e) => setReelBody(e.target.value)}
              placeholder={copy.reelBodyPh}
              className="w-full p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs sm:text-sm text-[var(--text-primary)]"
            />

            {composeError && (
              <div className="px-3 py-2 rounded-xl bg-[var(--status-err-bg)] border border-[var(--status-err)]/40 text-xs font-bold text-[var(--status-err)]">
                {composeError}
              </div>
            )}

            <button
              type="submit"
              disabled={publishing}
              className="btn-gold-gradient w-full min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {publishing && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{publishing ? copy.publishingBtn : copy.publishBtn}</span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
};
