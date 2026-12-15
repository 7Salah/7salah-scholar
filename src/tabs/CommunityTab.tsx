import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { User } from "firebase/auth";
import { getFreshIdToken } from "../lib/firebase";
import {
  AlertCircle,
  Award,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clapperboard,
  Eye,
  GraduationCap,
  ListTodo,
  Heart,
  MessageCircle,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  UserPlus,
  Users,
  Video,
  X
} from "lucide-react";
import type { AppLanguage } from "../lib/languageStore";
import {
  awardClientDailyXp,
  getInfluentialVerifiedLabel,
  hasRecordedPostView,
  markPostViewRecorded
} from "../lib/scholarIntegrity";
import { resolveAppAssetUrl } from "../lib/mediaUrl";
import {
  ApiHttpError,
  REELS_ENABLED,
  fetchJsonWithTimeout,
  formatApiDiagnostic,
  hasConfiguredApiBackend,
  readSwrCache,
  useSwrResource
} from "../lib/swrFetch";

const ReelsViewer = lazy(() =>
  import("../components/ReelsViewer").then((m) => ({ default: m.ReelsViewer }))
);

interface CommunityComment {
  id: string;
  authorName: string;
  authorHandle: string;
  body: string;
  createdAt: number;
}

interface CommunityPost {
  id: string;
  userId: string;
  authorName: string;
  authorHandle: string;
  authorField?: string;
  authorUniversity?: string;
  authorAvatarUrl?: string;
  authorVerified?: boolean;
  isInfluentialVerified?: boolean;
  kind: string;
  field?: string;
  title: string;
  body: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
  views?: number;
  likes: string[];
  comments: CommunityComment[];
  pinned?: boolean;
  createdAt: number;
}

interface InfluencerItem {
  id: string;
  name: string;
  username: string;
  university?: string;
  field?: string;
  avatarUrl?: string;
  verified?: boolean;
  isInfluentialVerified?: boolean;
  isProfessor?: boolean;
  badge?: string;
  xp?: number;
  dailyXp?: number;
  score: number;
}

interface DirectoryProfile {
  id: string;
  username: string;
  name: string;
  field?: string;
  university?: string;
  bio?: string;
  avatarUrl?: string;
  verified?: boolean;
  isInfluentialVerified?: boolean;
  isProfessor?: boolean;
  accountType?: "student" | "institution";
  institutionVerified?: boolean;
  xp?: number;
  online?: boolean;
}

interface StudyRoom {
  id: string;
  code: string;
  title: string;
  field: string;
  description?: string;
  hostName: string;
  hostHandle?: string;
  durationMin: number;
  activeParticipants?: unknown[];
}

interface AcademicGroup {
  id: string;
  title: string;
  field?: string;
  university?: string;
  description?: string;
  members: Array<{ id: string; name: string }>;
  isVerifiedCreator?: boolean;
  isVerifiedMember?: boolean;
  hasPendingMembershipLinkRequest?: boolean;
}

interface GroupTask {
  id: string;
  groupId: string;
  title: string;
  subject: string;
  dueAt: string | null;
  createdBy: string;
  creatorName: string;
  completedBy: string[];
  createdAt: number;
  updatedAt: number;
  verifiedCompletedByMe?: boolean;
  verifiedCompletedCount?: number;
  isTaskCreator?: boolean;
  challengeCreatedByMe?: boolean;
  challenge?: { question: string; options: string[] };
}

interface MembershipLinkRequest {
  id: string;
  displayName: string;
  legacyMemberName: string;
  requestedAt: number;
}

interface GroupLeaderboardEntry {
  rank: number;
  name: string;
  handle: string;
  points: number;
  completedTasks: number;
}

interface CommunityBundle {
  posts: CommunityPost[];
  influencers: InfluencerItem[];
  profiles: DirectoryProfile[];
  rooms: StudyRoom[];
  groups: AcademicGroup[];
}

interface CommunityTabProps {
  lang: AppLanguage;
  user: User | null;
  onOpenProfile: (handle?: string | null) => void;
  onOpenChat?: (targetUserId?: string | null) => void;
}

type SubView = "feed" | "reels" | "researchers" | "rooms";

const COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    tabFeed: string;
    tabReels: string;
    tabResearchers: string;
    tabRooms: string;
    influencersTitle: string;
    suggestedPeopleTitle: string;
    suggestedPeopleSubtitle: string;
    newPostBtn: string;
    newRoomBtn: string;
    liveChatBtn: string;
    messageBtn: string;
    institutionLabel: string;
    searchPlaceholder: string;
    kinds: { all: string; post: string; moment: string; question: string; research: string };
    retryBtn: string;
    loadError: string;
    emptyFeed: string;
    emptyResearchers: string;
    emptyRooms: string;
    commentPlaceholder: string;
    sendComment: string;
    connectBtn: string;
    connectSent: string;
    joinGroupBtn: string;
    joinedGroupBtn: string;
    composeTitle: string;
    postTitlePh: string;
    postBodyPh: string;
    postFieldPh: string;
    publishBtn: string;
    roomModalTitle: string;
    roomTitlePh: string;
    roomFieldPh: string;
    createRoomBtn: string;
    liveRoomActive: string;
    participantsWord: string;
    membersWord: string;
    closeBtn: string;
  }
> = {
  ar: {
    title: "المجتمع الأكاديمي وغرف الدراسة",
    subtitle: "تفاعل مع الباحثين والطلبة، شارك اللحظات الجامعية، وانضم إلى غرف النقاش والمراجعة.",
    tabFeed: "المنشورات واللحظات",
    tabReels: "الريلز القصيرة",
    tabResearchers: "الباحثون والشبكة",
    tabRooms: "الغرف والمجموعات",
    influencersTitle: "طلبة وباحثون مؤثرون",
    suggestedPeopleTitle: "أشخاص قد تعرفهم",
    suggestedPeopleSubtitle: "تعرّف على طلبة وباحثين في الدليل الأكاديمي وأرسل طلبات التواصل.",
    newPostBtn: "مشاركة جديدة",
    newRoomBtn: "إنشاء غرفة",
    liveChatBtn: "المحادثات الفورية",
    messageBtn: "مراسلة",
    institutionLabel: "مؤسسة",
    searchPlaceholder: "ابحث في المنشورات، التخصصات، أو الباحثين...",
    kinds: {
      all: "الكل",
      post: "منشور",
      moment: "لحظة جامعية",
      question: "استفسار",
      research: "ورقة بحثية"
    },
    retryBtn: "إعادة المحاولة",
    loadError: "تعذّر تحميل بيانات المجتمع من الخادم.",
    emptyFeed: "لا توجد منشورات مطابقة بعد. ابدأ بأول مشاركة!",
    emptyResearchers: "لا يوجد باحثون مطابقون لهذا البحث.",
    emptyRooms: "لا توجد غرف دراسة أو مجموعات حالياً.",
    commentPlaceholder: "أضف تعليقاً علمياً...",
    sendComment: "نشر",
    connectBtn: "تواصل",
    connectSent: "تم الإرسال ✓",
    joinGroupBtn: "انضمام",
    joinedGroupBtn: "منضم ✓",
    composeTitle: "نشر في المجتمع الأكاديمي",
    postTitlePh: "عنوان المشاركة (اختياري)",
    postBodyPh: "شارك فكرة بحثية، سؤالاً، أو لحظة من جامعتك...",
    postFieldPh: "التخصص (مثلاً: علوم الحاسوب)",
    publishBtn: "نشر الآن",
    roomModalTitle: "إنشاء غرفة دراسة مباشرة",
    roomTitlePh: "موضوع الجلسة الدراسية",
    roomFieldPh: "التخصص",
    createRoomBtn: "فتح الغرفة",
    liveRoomActive: "مفتوحة الآن",
    participantsWord: "مشارك",
    membersWord: "عضو",
    closeBtn: "إغلاق"
  },
  en: {
    title: "Academic Community & Study Rooms",
    subtitle: "Connect with researchers, share campus moments, and join live collaborative rooms.",
    tabFeed: "Feed & Moments",
    tabReels: "Reels",
    tabResearchers: "Researchers",
    tabRooms: "Rooms & Groups",
    influencersTitle: "Influential Scholars",
    suggestedPeopleTitle: "People you may know",
    suggestedPeopleSubtitle: "Discover students and researchers in the academic directory and send connection requests.",
    newPostBtn: "New Post",
    newRoomBtn: "Create Room",
    liveChatBtn: "Live Chat",
    messageBtn: "Message",
    institutionLabel: "Institution",
    searchPlaceholder: "Search posts, topics, or researchers...",
    kinds: {
      all: "All",
      post: "Post",
      moment: "Campus Moment",
      question: "Question",
      research: "Research"
    },
    retryBtn: "Retry",
    loadError: "Community feed timed out (8s) or could not connect.",
    emptyFeed: "No matching posts yet. Start the first discussion!",
    emptyResearchers: "No matching researchers found.",
    emptyRooms: "No active rooms or groups right now.",
    commentPlaceholder: "Write an academic comment...",
    sendComment: "Reply",
    connectBtn: "Connect",
    connectSent: "Requested ✓",
    joinGroupBtn: "Join",
    joinedGroupBtn: "Joined ✓",
    composeTitle: "Share to Academic Community",
    postTitlePh: "Post title (optional)",
    postBodyPh: "Share a research note, question, or campus moment...",
    postFieldPh: "Field (e.g. Computer Science)",
    publishBtn: "Publish",
    roomModalTitle: "Start a Live Study Room",
    roomTitlePh: "Study session title",
    roomFieldPh: "Field of study",
    createRoomBtn: "Launch Room",
    liveRoomActive: "Live now",
    participantsWord: "active",
    membersWord: "members",
    closeBtn: "Close"
  },
  fr: {
    title: "Communauté & Salles d'étude",
    subtitle: "Échangez avec des chercheurs, partagez la vie du campus et rejoignez des salles d'étude.",
    tabFeed: "Publications",
    tabReels: "Reels",
    tabResearchers: "Chercheurs",
    tabRooms: "Salles & Groupes",
    influencersTitle: "Étudiants & Chercheurs actifs",
    suggestedPeopleTitle: "Personnes que vous connaissez peut-être",
    suggestedPeopleSubtitle: "Découvrez les étudiants et chercheurs de l'annuaire académique et envoyez-leur une demande de connexion.",
    newPostBtn: "Publier",
    newRoomBtn: "Nouvelle salle",
    liveChatBtn: "Messagerie",
    messageBtn: "Message",
    institutionLabel: "Institution",
    searchPlaceholder: "Rechercher publications, disciplines ou chercheurs...",
    kinds: {
      all: "Tout",
      post: "Publication",
      moment: "Moment campus",
      question: "Question",
      research: "Recherche"
    },
    retryBtn: "Réessayer",
    loadError: "Le chargement de la communauté a expiré (8 s).",
    emptyFeed: "Aucune publication correspondante.",
    emptyResearchers: "Aucun chercheur trouvé.",
    emptyRooms: "Aucune salle ou groupe actif.",
    commentPlaceholder: "Ajouter un commentaire...",
    sendComment: "Envoyer",
    connectBtn: "Se connecter",
    connectSent: "Envoyée ✓",
    joinGroupBtn: "Rejoindre",
    joinedGroupBtn: "Membre ✓",
    composeTitle: "Nouvelle publication",
    postTitlePh: "Titre (optionnel)",
    postBodyPh: "Partagez une note, une question ou un moment du campus...",
    postFieldPh: "Discipline",
    publishBtn: "Publier",
    roomModalTitle: "Créer une salle d'étude",
    roomTitlePh: "Sujet de la séance",
    roomFieldPh: "Discipline",
    createRoomBtn: "Créer",
    liveRoomActive: "En direct",
    participantsWord: "actifs",
    membersWord: "membres",
    closeBtn: "Fermer"
  }
};

function getActor(user: User | null) {
  let id = user?.uid || "";
  if (!id) {
    try {
      id = localStorage.getItem("7s_peer_id") || "";
    } catch {}
  }
  if (!id) id = "guest_scholar";
  const name = user?.displayName || "Scholar";
  const handle = (user?.email?.split("@")[0] || "scholar").toLowerCase();
  return { id, name, handle };
}

export const CommunityTab: React.FC<CommunityTabProps> = ({ lang, user, onOpenProfile, onOpenChat }) => {
  const copy = COPY[lang] || COPY.ar;
  const actor = getActor(user);

  const [subView, setSubView] = useState<SubView>("feed");
  const activeSubView: SubView = !REELS_ENABLED && subView === "reels" ? "feed" : subView;
  const [kindFilter, setKindFilter] = useState<"all" | "post" | "moment" | "question" | "research">("all");
  const [search, setSearch] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [postKind, setPostKind] = useState<"post" | "moment" | "question" | "research">("post");
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postField, setPostField] = useState("");
  const [submittingPost, setSubmittingPost] = useState(false);

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [roomTitle, setRoomTitle] = useState("");
  const [roomField, setRoomField] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);

  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [sentConnections, setSentConnections] = useState<Record<string, boolean>>({});
  const [connectingPeople, setConnectingPeople] = useState<Record<string, boolean>>({});
  const [connectionErrors, setConnectionErrors] = useState<Record<string, string>>({});
  const [joinedGroups, setJoinedGroups] = useState<Record<string, boolean>>({});
  const [openTaskGroupId, setOpenTaskGroupId] = useState<string | null>(null);
  const [groupTasks, setGroupTasks] = useState<Record<string, GroupTask[]>>({});
  const [groupLeaderboards, setGroupLeaderboards] = useState<Record<string, GroupLeaderboardEntry[]>>({});
  const [leaderboardErrors, setLeaderboardErrors] = useState<Record<string, string>>({});
  const [challengeComposerTaskId, setChallengeComposerTaskId] = useState<string | null>(null);
  const [challengeAnswerTaskId, setChallengeAnswerTaskId] = useState<string | null>(null);
  const [challengeDrafts, setChallengeDrafts] = useState<Record<string, { question: string; options: string[]; correctOptionIndex: number }>>({});
  const [challengeAnswers, setChallengeAnswers] = useState<Record<string, number>>({});
  const [challengeFeedback, setChallengeFeedback] = useState<Record<string, string>>({});
  const [challengeSubmitting, setChallengeSubmitting] = useState<Record<string, boolean>>({});
  const [membershipLinkRequests, setMembershipLinkRequests] = useState<Record<string, MembershipLinkRequest[]>>({});
  const [membershipLinkErrors, setMembershipLinkErrors] = useState<Record<string, string>>({});
  const [taskDrafts, setTaskDrafts] = useState<Record<string, { title: string; subject: string; dueAt: string }>>({});
  const [taskLoading, setTaskLoading] = useState<Record<string, boolean>>({});
  const [taskSubmitting, setTaskSubmitting] = useState<Record<string, boolean>>({});
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});
  const [brokenMedia, setBrokenMedia] = useState<Record<string, boolean>>({});
  const recordedViewsRef = useRef<Set<string>>(new Set());

  const communitySwr = useSwrResource<CommunityBundle>(
    "community_bundle_v1",
    async (signal) => {
      if (!hasConfiguredApiBackend()) {
        throw new ApiHttpError(
          "Backend API unavailable on static deployment",
          404,
          "STATIC_NO_API_BASE",
          true
        );
      }
      const cachedFallback = readSwrCache<CommunityBundle>("community_bundle_v1");
      const verifiedToken = await getFreshIdToken();
      const groupRequestOptions = { signal, ...(verifiedToken ? { headers: { Authorization: `Bearer ${verifiedToken}` } } : {}) };
      const results = await Promise.allSettled([
        fetchJsonWithTimeout<{ posts: CommunityPost[] }>("/api/community/feed", { signal }, 8000),
        fetchJsonWithTimeout<{ influencers: InfluencerItem[] }>(
          "/api/community/influencers",
          { signal },
          8000
        ),
        fetchJsonWithTimeout<{ profiles: DirectoryProfile[] }>("/api/directory", { signal }, 8000),
        fetchJsonWithTimeout<{ rooms: StudyRoom[] }>(
          `/api/rooms?peerId=${encodeURIComponent(actor.id)}`,
          groupRequestOptions,
          8000
        ),
        fetchJsonWithTimeout<{ groups: AcademicGroup[] }>(
          `/api/groups?peerId=${encodeURIComponent(actor.id)}`,
          groupRequestOptions,
          8000
        )
      ]);

      const [feedRes, infRes, dirRes, roomsRes, groupsRes] = results;
      const anySuccess = results.some((r) => r.status === "fulfilled");
      if (!anySuccess) {
        const firstErr = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
        throw firstErr?.reason instanceof Error
          ? firstErr.reason
          : new Error("Community request failed");
      }

      return {
        posts:
          feedRes.status === "fulfilled" && Array.isArray(feedRes.value?.posts)
            ? feedRes.value.posts
            : cachedFallback?.posts || [],
        influencers:
          infRes.status === "fulfilled" && Array.isArray(infRes.value?.influencers)
            ? infRes.value.influencers
            : cachedFallback?.influencers || [],
        profiles:
          dirRes.status === "fulfilled" && Array.isArray(dirRes.value?.profiles)
            ? dirRes.value.profiles
            : cachedFallback?.profiles || [],
        rooms:
          roomsRes.status === "fulfilled" && Array.isArray(roomsRes.value?.rooms)
            ? roomsRes.value.rooms
            : cachedFallback?.rooms || [],
        groups:
          groupsRes.status === "fulfilled" && Array.isArray(groupsRes.value?.groups)
            ? groupsRes.value.groups
            : cachedFallback?.groups || []
      };
    },
    { timeoutMs: 8000 }
  );

  const bundle = communitySwr.data;
  const posts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (bundle?.posts || []).filter((p) => {
      if (kindFilter !== "all" && p.kind !== kindFilter) return false;
      if (q) {
        const hay = [p.title, p.body, p.field, p.authorName, p.authorHandle]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bundle?.posts, kindFilter, search]);

  const researchers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (bundle?.profiles || []).filter((p) => {
      if (!q) return true;
      return [p.name, p.username, p.field, p.university]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [bundle?.profiles, search]);

  const influentialBadgeLabel = getInfluentialVerifiedLabel(lang);

  // Deduplicated view tracking when Community feed cards enter viewport (no repeat or self-views)
  useEffect(() => {
    if (activeSubView !== "feed" || posts.length === 0) return;
    if (typeof IntersectionObserver === "undefined") return;

    const postAuthorById = new Map(posts.map((p) => [p.id, p.userId]));

    const recordViewOnce = async (postId: string) => {
      try {
        const res = await fetchJsonWithTimeout<{ views?: number }>(
          `/api/community/posts/${encodeURIComponent(postId)}/view`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ viewerId: actor.id })
          },
          8000
        );
        markPostViewRecorded(actor.id, postId);
        if (typeof res?.views === "number") {
          communitySwr.setData((prev) => ({
            posts: (prev?.posts || []).map((p) =>
              p.id === postId ? { ...p, views: res.views } : p
            ),
            influencers: prev?.influencers || [],
            profiles: prev?.profiles || [],
            rooms: prev?.rooms || [],
            groups: prev?.groups || []
          }));
        }
      } catch {}
    };

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const postId = entry.target.getAttribute("data-community-post-id");
          const authorId = postId ? postAuthorById.get(postId) : undefined;
          if (
            postId &&
            authorId !== actor.id &&
            !recordedViewsRef.current.has(postId) &&
            !hasRecordedPostView(actor.id, postId)
          ) {
            recordedViewsRef.current.add(postId);
            void recordViewOnce(postId);
          }
          obs.unobserve(entry.target);
        }
      },
      { threshold: 0.45 }
    );

    const nodes = document.querySelectorAll<HTMLElement>("[data-community-post-id]");
    nodes.forEach((node) => {
      const pid = node.getAttribute("data-community-post-id");
      const authorId = pid ? postAuthorById.get(pid) : undefined;
      if (
        pid &&
        authorId !== actor.id &&
        !recordedViewsRef.current.has(pid) &&
        !hasRecordedPostView(actor.id, pid)
      ) {
        obs.observe(node);
      }
    });

    return () => obs.disconnect();
  }, [activeSubView, posts, actor.id, communitySwr]);

  useEffect(() => {
    if ((!composeOpen && !roomModalOpen) || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setComposeOpen(false);
        setRoomModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [composeOpen, roomModalOpen]);

  const handleToggleLike = async (postId: string) => {
    try {
      const token = await getFreshIdToken();
      if (!token) throw new Error("Authentication required.");
      const res = await fetchJsonWithTimeout<{ likes: string[] }>(
        `/api/community/posts/${encodeURIComponent(postId)}/like`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ userId: actor.id })
        },
        8000
      );
      communitySwr.setData((prev) => ({
        posts: (prev?.posts || []).map((p) =>
          p.id === postId ? { ...p, likes: res.likes || p.likes } : p
        ),
        influencers: prev?.influencers || [],
        profiles: prev?.profiles || [],
        rooms: prev?.rooms || [],
        groups: prev?.groups || []
      }));
    } catch {}
  };

  const handleAddComment = async (postId: string) => {
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;
    setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
    try {
      const token = await getFreshIdToken();
      if (!token) throw new Error("Authentication required.");
      const res = await fetchJsonWithTimeout<{ comments: CommunityComment[] }>(
        `/api/community/posts/${encodeURIComponent(postId)}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            userId: actor.id,
            authorName: actor.name,
            authorHandle: actor.handle,
            body: text
          })
        },
        8000
      );
      awardClientDailyXp("comment");
      communitySwr.setData((prev) => ({
        posts: (prev?.posts || []).map((p) =>
          p.id === postId ? { ...p, comments: res.comments || p.comments } : p
        ),
        influencers: prev?.influencers || [],
        profiles: prev?.profiles || [],
        rooms: prev?.rooms || [],
        groups: prev?.groups || []
      }));
    } catch {}
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postBody.trim() && !postTitle.trim()) return;
    setSubmittingPost(true);
    try {
      const token = await getFreshIdToken();
      if (!token) throw new Error("Authentication required.");
      const res = await fetchJsonWithTimeout<{ post: CommunityPost }>(
        "/api/community/posts",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            userId: actor.id,
            authorName: actor.name,
            authorHandle: actor.handle,
            authorField: postField.trim(),
            field: postField.trim(),
            kind: postKind,
            title: postTitle.trim(),
            body: postBody.trim()
          })
        },
        8000
      );
      if (res?.post) {
        awardClientDailyXp(postKind === "moment" ? "moment" : "post");
        communitySwr.setData((prev) => ({
          posts: [res.post, ...(prev?.posts || [])],
          influencers: prev?.influencers || [],
          profiles: prev?.profiles || [],
          rooms: prev?.rooms || [],
          groups: prev?.groups || []
        }));
        setPostTitle("");
        setPostBody("");
        setComposeOpen(false);
      }
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomTitle.trim()) return;
    setCreatingRoom(true);
    try {
      const token = await getFreshIdToken();
      if (!token) throw new Error("Authentication required.");
      const res = await fetchJsonWithTimeout<{ room: StudyRoom }>(
        "/api/rooms",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            title: roomTitle.trim(),
            field: roomField.trim() || "General",
            hostId: actor.id,
            hostName: actor.name,
            hostHandle: actor.handle,
            visibility: "public"
          })
        },
        8000
      );
      if (res?.room) {
        awardClientDailyXp("room");
        communitySwr.setData((prev) => ({
          posts: prev?.posts || [],
          influencers: prev?.influencers || [],
          profiles: prev?.profiles || [],
          rooms: [res.room, ...(prev?.rooms || [])],
          groups: prev?.groups || []
        }));
        setRoomTitle("");
        setRoomField("");
        setRoomModalOpen(false);
      }
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleConnect = async (person: DirectoryProfile) => {
    if (connectingPeople[person.id] || sentConnections[person.id]) return;
    setConnectingPeople((prev) => ({ ...prev, [person.id]: true }));
    setConnectionErrors((prev) => ({ ...prev, [person.id]: "" }));
    try {
      const token = await getFreshIdToken();
      if (!token) throw new Error("Authentication required.");
      await fetchJsonWithTimeout(
        "/api/connections/request",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            fromId: actor.id,
            fromName: actor.name,
            fromHandle: actor.handle,
            toId: person.id,
            toName: person.name,
            toHandle: person.username
          })
        },
        8000
      );
      setSentConnections((prev) => ({ ...prev, [person.id]: true }));
    } catch {
      setConnectionErrors((prev) => ({
        ...prev,
        [person.id]: lang === "ar"
          ? "تعذّر إرسال الطلب. تحقق من اتصالك وحاول مجددًا."
          : lang === "fr"
            ? "Envoi impossible. Vérifiez votre connexion et réessayez."
            : "Could not send the request. Check your connection and try again."
      }));
    } finally {
      setConnectingPeople((prev) => ({ ...prev, [person.id]: false }));
    }
  };

  const loadGroupTasks = async (groupId: string) => {
    setTaskLoading((prev) => ({ ...prev, [groupId]: true }));
    try {
      const token = await getFreshIdToken();
      if (!token) throw new Error("Authentication required.");
      const result = await fetchJsonWithTimeout<{ tasks: GroupTask[] }>(
        `/api/groups/${encodeURIComponent(groupId)}/tasks`,
        { headers: { Authorization: `Bearer ${token}` } },
        8000
      );
      setGroupTasks((prev) => ({ ...prev, [groupId]: result.tasks || [] }));
    } catch {
      setGroupTasks((prev) => ({ ...prev, [groupId]: prev[groupId] || [] }));
    } finally {
      setTaskLoading((prev) => ({ ...prev, [groupId]: false }));
    }
  };

  const loadGroupLeaderboard = async (groupId: string) => {
    try {
      const token = await getFreshIdToken(true);
      if (!token) throw new Error(lang === "ar" ? "سجّل الدخول بحساب موثّق لعرض الترتيب." : "Sign in with a verified account to view the leaderboard.");
      const result = await fetchJsonWithTimeout<{ leaderboard: GroupLeaderboardEntry[] }>(
        `/api/groups/${encodeURIComponent(groupId)}/leaderboard`,
        { headers: { Authorization: `Bearer ${token}` } },
        8000
      );
      setGroupLeaderboards((prev) => ({ ...prev, [groupId]: result.leaderboard || [] }));
      setLeaderboardErrors((prev) => ({ ...prev, [groupId]: "" }));
    } catch (error) {
      setLeaderboardErrors((prev) => ({ ...prev, [groupId]: error instanceof Error ? error.message : (lang === "ar" ? "تعذّر تحميل الترتيب." : "Could not load leaderboard.") }));
    }
  };

  const createTaskChallenge = (groupId: string, task: GroupTask) => {
    setChallengeDrafts((prev) => ({
      ...prev,
      [task.id]: prev[task.id] || { question: "", options: ["", ""], correctOptionIndex: 0 }
    }));
    setChallengeComposerTaskId(task.id);
    setChallengeAnswerTaskId(null);
    setChallengeFeedback((prev) => ({ ...prev, [task.id]: "" }));
  };

  const submitTaskChallenge = async (groupId: string, task: GroupTask) => {
    const draft = challengeDrafts[task.id] || { question: "", options: ["", ""], correctOptionIndex: 0 };
    const question = draft.question.trim();
    const options = draft.options.map((item) => item.trim());
    const normalized = options.map((item) => item.normalize("NFKC").toLocaleLowerCase());
    if (!question || options.length < 2 || options.length > 4 || options.some((item) => !item) ||
        new Set(normalized).size !== options.length ||
        !Number.isInteger(draft.correctOptionIndex) || draft.correctOptionIndex < 0 || draft.correctOptionIndex >= options.length) {
      setChallengeFeedback((prev) => ({ ...prev, [task.id]: lang === "ar" ? "أكمل السؤال واختر من خيارين إلى أربعة خيارات مختلفة، وحدد الإجابة الصحيحة." : "Complete the question, enter 2–4 distinct choices, and select the correct answer." }));
      return;
    }
    setChallengeSubmitting((prev) => ({ ...prev, [task.id]: true }));
    try {
      const token = await getFreshIdToken(true);
      if (!token) throw new Error(lang === "ar" ? "سجّل الدخول بحساب موثّق أولًا." : "Sign in with a verified account first.");
      await fetchJsonWithTimeout(
        `/api/groups/${encodeURIComponent(groupId)}/tasks/${encodeURIComponent(task.id)}/challenge`,
        { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ question, options, correctOptionIndex: draft.correctOptionIndex }) },
        8000
      );
      setChallengeComposerTaskId(null);
      setChallengeFeedback((prev) => ({ ...prev, [task.id]: "" }));
      await loadGroupTasks(groupId);
    } catch (error) {
      setChallengeFeedback((prev) => ({ ...prev, [task.id]: error instanceof Error ? error.message : (lang === "ar" ? "تعذّر إنشاء التحدي." : "Could not create the challenge.") }));
    } finally {
      setChallengeSubmitting((prev) => ({ ...prev, [task.id]: false }));
    }
  };

  const answerTaskChallenge = (task: GroupTask) => {
    setChallengeAnswerTaskId(task.id);
    setChallengeComposerTaskId(null);
    setChallengeAnswers((prev) => ({ ...prev, [task.id]: -1 }));
    setChallengeFeedback((prev) => ({ ...prev, [task.id]: "" }));
  };

  const submitTaskChallengeAnswer = async (groupId: string, task: GroupTask) => {
    const answerIndex = challengeAnswers[task.id];
    if (!task.challenge || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= task.challenge.options.length) {
      setChallengeFeedback((prev) => ({ ...prev, [task.id]: lang === "ar" ? "اختر إجابة أولًا." : "Choose an answer first." }));
      return;
    }
    setChallengeSubmitting((prev) => ({ ...prev, [task.id]: true }));
    try {
      const token = await getFreshIdToken(true);
      if (!token) throw new Error(lang === "ar" ? "سجّل الدخول بحساب موثّق أولًا." : "Sign in with a verified account first.");
      const result = await fetchJsonWithTimeout<{ correct: boolean; attemptsRemaining: number; pointsAwarded: number }>(
        `/api/groups/${encodeURIComponent(groupId)}/tasks/${encodeURIComponent(task.id)}/challenge-answer`,
        { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ answerIndex }) },
        8000
      );
      setChallengeFeedback((prev) => ({ ...prev, [task.id]: result.correct
        ? (lang === "ar" ? `إجابة صحيحة! حصلت على ${result.pointsAwarded} نقاط.` : `Correct! You earned ${result.pointsAwarded} points.`)
        : (lang === "ar" ? `ليست صحيحة. المحاولات المتبقية: ${result.attemptsRemaining}` : `Not quite. Attempts remaining: ${result.attemptsRemaining}`) }));
      await Promise.all([loadGroupTasks(groupId), loadGroupLeaderboard(groupId)]);
      if (result.correct || result.attemptsRemaining <= 0) setChallengeAnswerTaskId(null);
    } catch (error) {
      setChallengeFeedback((prev) => ({ ...prev, [task.id]: error instanceof Error ? error.message : (lang === "ar" ? "تعذّر إرسال الإجابة." : "Could not submit answer.") }));
    } finally {
      setChallengeSubmitting((prev) => ({ ...prev, [task.id]: false }));
    }
  };

  const toggleGroupTasks = async (groupId: string) => {
    if (openTaskGroupId === groupId) {
      setOpenTaskGroupId(null);
      return;
    }
    setOpenTaskGroupId(groupId);
    await Promise.all([loadGroupTasks(groupId), loadGroupLeaderboard(groupId)]);
  };

  const createGroupTask = async (groupId: string) => {
    const draft = taskDrafts[groupId] || { title: "", subject: "", dueAt: "" };
    if (!draft.title.trim()) return;
    setTaskSubmitting((prev) => ({ ...prev, [groupId]: true }));
    try {
      const token = await getFreshIdToken(true);
      if (!token) throw new Error(lang === "ar" ? "سجّل الدخول أولًا لإنشاء مهمة." : "Sign in to create a task.");
      const result = await fetchJsonWithTimeout<{ task: GroupTask }>(
        `/api/groups/${encodeURIComponent(groupId)}/tasks`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            title: draft.title,
            subject: draft.subject,
            dueAt: draft.dueAt
          })
        },
        8000
      );
      setGroupTasks((prev) => ({
        ...prev,
        [groupId]: [result.task, ...(prev[groupId] || [])]
      }));
      setTaskDrafts((prev) => ({ ...prev, [groupId]: { title: "", subject: "", dueAt: "" } }));
    } catch {
      await loadGroupTasks(groupId);
    } finally {
      setTaskSubmitting((prev) => ({ ...prev, [groupId]: false }));
    }
  };

  const toggleTaskProgress = async (groupId: string, task: GroupTask) => {
    const completed = !task.completedBy.includes(actor.id);
    setGroupTasks((prev) => ({
      ...prev,
      [groupId]: (prev[groupId] || []).map((item) =>
        item.id === task.id
          ? { ...item, completedBy: completed
              ? [...item.completedBy, actor.id]
              : item.completedBy.filter((id) => id !== actor.id) }
          : item
      )
    }));
    try {
      const token = await getFreshIdToken(true);
      if (!token) throw new Error(lang === "ar" ? "سجّل الدخول لتحديث تقدمك." : "Sign in to update your progress.");
      const result = await fetchJsonWithTimeout<{ task: GroupTask }>(
        `/api/groups/${encodeURIComponent(groupId)}/tasks/${encodeURIComponent(task.id)}/progress`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ completed })
        },
        8000
      );
      setGroupTasks((prev) => ({
        ...prev,
        [groupId]: (prev[groupId] || []).map((item) => item.id === task.id ? result.task : item)
      }));
    } catch {
      await loadGroupTasks(groupId);
    }
  };

  const requestLegacyMembershipLink = async (groupId: string) => {
    try {
      const token = await getFreshIdToken(true);
      if (!token) throw new Error(lang === "ar" ? "سجّل الدخول بحساب موثّق أولًا." : "Sign in with a verified account first.");
      await fetchJsonWithTimeout(
        `/api/groups/${encodeURIComponent(groupId)}/membership-link/request`,
        { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ legacyMemberId: actor.id }) },
        8000
      );
      setMembershipLinkErrors((prev) => ({ ...prev, [groupId]: lang === "ar" ? "أُرسل طلب ربط العضوية إلى منشئ المجموعة للمراجعة." : "Your membership link request was sent to the group creator." }));
      communitySwr.retry();
    } catch (error) {
      setMembershipLinkErrors((prev) => ({ ...prev, [groupId]: error instanceof Error ? error.message : (lang === "ar" ? "تعذّر إرسال طلب الربط." : "Could not send the link request.") }));
    }
  };

  const loadMembershipLinkRequests = async (groupId: string) => {
    try {
      const token = await getFreshIdToken(true);
      if (!token) throw new Error(lang === "ar" ? "سجّل الدخول بحساب منشئ المجموعة." : "Sign in with the group creator account.");
      const result = await fetchJsonWithTimeout<{ requests: MembershipLinkRequest[] }>(
        `/api/groups/${encodeURIComponent(groupId)}/membership-link/requests`,
        { headers: { Authorization: `Bearer ${token}` } },
        8000
      );
      setMembershipLinkRequests((prev) => ({ ...prev, [groupId]: result.requests || [] }));
      setMembershipLinkErrors((prev) => ({ ...prev, [groupId]: "" }));
    } catch (error) {
      setMembershipLinkErrors((prev) => ({ ...prev, [groupId]: error instanceof Error ? error.message : (lang === "ar" ? "تعذّر تحميل الطلبات." : "Could not load requests.") }));
    }
  };

  const reviewMembershipLinkRequest = async (groupId: string, requestId: string, approve: boolean) => {
    try {
      const token = await getFreshIdToken(true);
      if (!token) throw new Error(lang === "ar" ? "سجّل الدخول بحساب منشئ المجموعة." : "Sign in with the group creator account.");
      await fetchJsonWithTimeout(
        `/api/groups/${encodeURIComponent(groupId)}/membership-link/${approve ? "approve" : "deny"}`,
        { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ requestId }) },
        8000
      );
      await loadMembershipLinkRequests(groupId);
      communitySwr.retry();
    } catch (error) {
      setMembershipLinkErrors((prev) => ({ ...prev, [groupId]: error instanceof Error ? error.message : (lang === "ar" ? "تعذّرت مراجعة الطلب." : "Could not review the request.") }));
    }
  };

  const handleJoinGroup = async (groupId: string) => {
    try {
      const token = await getFreshIdToken(true);
      if (!token) throw new Error(lang === "ar" ? "سجّل الدخول بحسابك للانضمام إلى المجموعة." : "Sign in to join this group.");
      await fetchJsonWithTimeout(
        `/api/groups/${encodeURIComponent(groupId)}/join-verified`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({})
        },
        8000
      );
      setJoinedGroups((prev) => ({ ...prev, [groupId]: true }));
      await Promise.all([loadGroupTasks(groupId), loadGroupLeaderboard(groupId)]);
    } catch (error) {
      setLeaderboardErrors((prev) => ({
        ...prev,
        [groupId]: error instanceof Error ? error.message : (lang === "ar" ? "تعذّر الانضمام إلى المجموعة." : "Could not join the group.")
      }));
    }
  };

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} className="space-y-4">
      {/* Community Header */}
      <section className="research-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
              {copy.title}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5 leading-relaxed">
              {copy.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setComposeOpen(true)}
              className="btn-gold-gradient min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{copy.newPostBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => setRoomModalOpen(true)}
              className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[var(--gold)] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Video className="w-4 h-4 shrink-0 text-[var(--gold-dark)]" />
              <span>{copy.newRoomBtn}</span>
            </button>
            {onOpenChat && (
              <button
                type="button"
                onClick={() => onOpenChat(null)}
                className="min-h-[38px] px-3.5 rounded-xl border border-[#D4AE74]/70 bg-[#0E1546] text-[#F4D992] hover:bg-[#17215E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 shrink-0 text-[#D4AE74]" aria-hidden="true" />
                <span>{copy.liveChatBtn}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Tabs — 2-column grid on narrow mobile so zero truncation or overlap occurs */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full">
          <button
            type="button"
            onClick={() => setSubView("feed")}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold border transition-colors text-center leading-tight cursor-pointer ${
              activeSubView === "feed"
                ? "bg-[#0E1546] text-[#F7EEDD] border-[#D4AE74]"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-card)]"
            }`}
          >
            {copy.tabFeed}
          </button>
          {REELS_ENABLED && (
            <button
              type="button"
              onClick={() => setSubView("reels")}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold border transition-colors inline-flex items-center justify-center gap-1.5 text-center leading-tight cursor-pointer ${
                activeSubView === "reels"
                  ? "bg-[#0E1546] text-[#F7EEDD] border-[#D4AE74]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-card)]"
              }`}
            >
              <Clapperboard className="w-3.5 h-3.5 shrink-0 text-[#D4AE74]" />
              <span>{copy.tabReels}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSubView("researchers")}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold border transition-colors text-center leading-tight cursor-pointer ${
              activeSubView === "researchers"
                ? "bg-[#0E1546] text-[#F7EEDD] border-[#D4AE74]"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-card)]"
            }`}
          >
            {copy.tabResearchers}
          </button>
          <button
            type="button"
            onClick={() => setSubView("rooms")}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold border transition-colors text-center leading-tight cursor-pointer ${
              activeSubView === "rooms"
                ? "bg-[#0E1546] text-[#F7EEDD] border-[#D4AE74]"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-card)]"
            }`}
          >
            {copy.tabRooms}
          </button>
        </div>

        {/* Search + Kind Filter (hidden on full-viewport Reels mode) */}
        {activeSubView !== "reels" && (
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[var(--text-secondary)] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchPlaceholder}
                className="w-full min-h-[40px] ps-10 pe-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[var(--gold)] text-sm text-[var(--text-primary)]"
              />
            </div>
            {activeSubView === "feed" && (
              <div className="flex flex-wrap gap-1.5 items-center">
                {(["all", "post", "moment", "question", "research"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKindFilter(k)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      kindFilter === k
                        ? "bg-[var(--tag-bg)] border-[var(--tag-border)] text-[var(--tag-text)]"
                        : "bg-[var(--bg-surface)] border-[var(--border-card)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {copy.kinds[k]}
                  </button>
                ))}
              </div>
            )}
            {activeSubView === "feed" && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
                <p className="text-[11px] sm:text-xs font-bold text-[var(--text-secondary)]" aria-live="polite">
                  {lang === "ar"
                    ? `عرض ${posts.length} من ${bundle?.posts.length || 0} منشورًا`
                    : lang === "fr"
                      ? `${posts.length} sur ${bundle?.posts.length || 0} publications`
                      : `Showing ${posts.length} of ${bundle?.posts.length || 0} posts`}
                </p>
                {(search || kindFilter !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setKindFilter("all");
                    }}
                    className="min-h-[32px] px-3 rounded-lg border border-[var(--gold)]/50 bg-[var(--tag-bg)] text-[11px] font-extrabold text-[var(--tag-text)] hover:border-[var(--gold)] transition-colors"
                  >
                    {lang === "ar" ? "مسح التصفية" : lang === "fr" ? "Effacer les filtres" : "Clear filters"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Subview: Lightweight Short Reels */}
      {REELS_ENABLED && activeSubView === "reels" && (
        <Suspense
          fallback={
            <div className="mx-auto w-full max-w-[440px] h-[calc(100dvh-11.5rem)] min-h-[480px] rounded-[26px] bg-[#050A2E] border border-[#D4AE74]/40 flex items-center justify-center">
              <div className="w-10 h-10 rounded-full border-2 border-[#D4AE74]/40 border-t-[#D4AE74] animate-spin" />
            </div>
          }
        >
          <ReelsViewer lang={lang} user={user} onOpenProfile={onOpenProfile} />
        </Suspense>
      )}

      {/* Initial Loading Skeleton ONLY when no cached SWR data exists */}
      {communitySwr.loading && !bundle && (
        <div className="space-y-3">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="research-card p-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="skeleton-box w-10 h-10 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton-box h-4 w-1/3" />
                  <div className="skeleton-box h-3 w-1/4" />
                </div>
              </div>
              <div className="skeleton-box h-16 w-full" />
            </div>
          ))}
        </div>
      )}

      {/* Timeout / Error with Explicit Retry (full alert when cache is empty, compact bar when cache exists) */}
      {!communitySwr.loading && communitySwr.error && !bundle && activeSubView !== "reels" && (
        <section
          role="alert"
          className="research-card p-5 border-[var(--status-err)]/40 bg-[var(--status-err-bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm font-bold text-[var(--status-err)]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div>{copy.loadError}</div>
              <div className="text-xs font-semibold opacity-90">
                {formatApiDiagnostic(new Error(communitySwr.error), lang)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={communitySwr.retry}
            className="btn-gold-gradient min-h-[40px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{copy.retryBtn}</span>
          </button>
        </section>
      )}

      {!communitySwr.loading && communitySwr.staleError && bundle && activeSubView !== "reels" && (
        <section
          role="status"
          className="research-card px-4 py-2.5 border-[var(--gold)]/45 bg-[var(--tag-bg)] flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--gold-dark)]" />
            <span>
              {formatApiDiagnostic(new Error(communitySwr.staleError), lang, copy.loadError)}
            </span>
          </div>
          <button
            type="button"
            onClick={communitySwr.retry}
            className="min-h-[32px] px-3 rounded-lg bg-[#0E1546] text-[#F7EEDD] border border-[#D4AE74] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{copy.retryBtn}</span>
          </button>
        </section>
      )}

      {/* Influencers Horizontal Rail */}
      {bundle && bundle.influencers.length > 0 && activeSubView === "feed" && (
        <section className="research-card p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--gold-text)]">
            <Sparkles className="w-4 h-4" />
            <span>{copy.influencersTitle}</span>
          </div>
          <div className="horizontal-rail gap-2.5">
            {bundle.influencers.slice(0, 8).map((inf) => {
              const initial = Array.from(inf.name || "S")[0] || "S";
              return (
                <button
                  key={inf.id}
                  type="button"
                  onClick={() => onOpenProfile(inf.username || inf.id)}
                  className="shrink-0 w-44 text-start rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[var(--gold)] p-3 flex items-center gap-2.5 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-[#D4AE74] bg-[#0E1546] text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                    {inf.avatarUrl && !brokenAvatars[inf.avatarUrl] ? (
                      <img
                        src={resolveAppAssetUrl(inf.avatarUrl)}
                        alt={inf.name}
                        onError={() =>
                          setBrokenAvatars((prev) => ({ ...prev, [inf.avatarUrl!]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{initial}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                        {inf.name}
                      </span>
                      {inf.verified && (
                        <BadgeCheck className="w-3.5 h-3.5 fill-[#2563EB] text-white shrink-0" />
                      )}
                      {inf.isInfluentialVerified && (
                        <Award
                          aria-label={influentialBadgeLabel}
                          className="w-3.5 h-3.5 text-[#C99A5B] shrink-0"
                        />
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      {inf.isInfluentialVerified
                        ? influentialBadgeLabel
                        : inf.badge || inf.university || `@${inf.username}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Subview 1: Feed */}
      {bundle && activeSubView === "feed" && (
        <div className="space-y-3">
          {posts.length === 0 ? (
            <div className="research-card p-8 text-center space-y-3" role="status">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--gold-text)] flex items-center justify-center">
                <MessageSquare className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-[var(--text-secondary)]">
                {copy.emptyFeed}
              </p>
              {(search || kindFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setKindFilter("all");
                  }}
                  className="min-h-[38px] px-4 rounded-xl border border-[var(--gold)]/55 bg-[var(--tag-bg)] text-xs font-extrabold text-[var(--tag-text)] hover:border-[var(--gold)] cursor-pointer"
                >
                  {lang === "ar" ? "عرض جميع المنشورات" : lang === "fr" ? "Afficher toutes les publications" : "Show all posts"}
                </button>
              )}
            </div>
          ) : (
            posts.map((post) => {
              const liked = (post.likes || []).includes(actor.id);
              const initial = Array.from(post.authorName || "S")[0] || "S";
              return (
                <article
                  key={post.id}
                  data-community-post-id={post.id}
                  className="research-card p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(post.authorHandle || post.userId)}
                      className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full overflow-hidden border border-[#D4AE74] bg-[#0E1546] text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                        {post.authorAvatarUrl && !brokenAvatars[post.authorAvatarUrl] ? (
                          <img
                            src={resolveAppAssetUrl(post.authorAvatarUrl)}
                            alt={post.authorName}
                            onError={() =>
                              setBrokenAvatars((prev) => ({
                                ...prev,
                                [post.authorAvatarUrl!]: true
                              }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{initial}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-sm font-extrabold text-[var(--text-primary)] truncate hover:underline">
                            {post.authorName}
                          </span>
                          {post.authorVerified && (
                            <BadgeCheck className="w-3.5 h-3.5 fill-[#2563EB] text-white shrink-0" />
                          )}
                          {post.isInfluentialVerified && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#0E1546] text-[#F4D992] border border-[#D4AE74] text-[10px] font-extrabold shrink-0">
                              <Award className="w-2.5 h-2.5 text-[#D4AE74]" />
                              <span>{influentialBadgeLabel}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-secondary)] truncate">
                          @{post.authorHandle}
                          {post.authorUniversity ? ` · ${post.authorUniversity}` : ""}
                        </div>
                      </div>
                    </button>
                    <span className="px-2.5 py-0.5 rounded-lg bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[11px] font-bold text-[var(--tag-text)] shrink-0">
                      {(copy.kinds as Record<string, string>)[post.kind] || post.kind}
                    </span>
                  </div>

                  {post.title && (
                    <h2 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)]">
                      {post.title}
                    </h2>
                  )}
                  {post.body && (
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                      {post.body}
                    </p>
                  )}

                  {post.mediaUrl && post.mediaType === "image" && !brokenMedia[post.id] && (
                    <img
                      src={resolveAppAssetUrl(post.mediaUrl)}
                      alt={post.title || "Campus moment"}
                      loading="lazy"
                      onError={() => setBrokenMedia((prev) => ({ ...prev, [post.id]: true }))}
                      className="w-full max-h-80 object-cover rounded-xl border border-[var(--border-card)]"
                    />
                  )}

                  {REELS_ENABLED && (post.kind === "reel" || post.mediaType === "video") && (
                    <button
                      type="button"
                      onClick={() => setSubView("reels")}
                      className="w-full rounded-xl bg-gradient-to-r from-[#050A2E] via-[#0E1546] to-[#14226B] border border-[#D4AE74]/50 p-3.5 flex items-center justify-between gap-3 text-white cursor-pointer hover:border-[#D4AE74]"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-[#D4AE74]/20 border border-[#D4AE74]/60 text-[#F4D992] flex items-center justify-center shrink-0">
                          <Clapperboard className="w-4 h-4" />
                        </span>
                        <span className="text-xs font-extrabold truncate">
                          {post.title || copy.tabReels}
                        </span>
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#D4AE74] text-[#050A2E] text-[11px] font-extrabold shrink-0">
                        {copy.tabReels}
                      </span>
                    </button>
                  )}

                  {!REELS_ENABLED && post.mediaUrl && post.mediaType === "video" && !brokenMedia[post.id] && (
                    <video
                      src={resolveAppAssetUrl(post.mediaUrl)}
                      controls
                      playsInline
                      preload="metadata"
                      onError={() => setBrokenMedia((prev) => ({ ...prev, [post.id]: true }))}
                      className="w-full max-h-80 object-contain rounded-xl border border-[var(--border-card)] bg-black"
                    />
                  )}

                  <div className="flex items-center gap-2.5 pt-2 border-t border-[var(--border-card)]">
                    <button
                      type="button"
                      onClick={() => void handleToggleLike(post.id)}
                      className={`min-h-[34px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        liked
                          ? "bg-[var(--tag-bg)] border-[var(--gold)] text-[var(--gold-text)]"
                          : "bg-[var(--bg-surface)] border-[var(--border-card)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${liked ? "fill-current" : ""}`} />
                      <span className="tabular-nums">{(post.likes || []).length}</span>
                    </button>
                    <span className="min-h-[34px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs font-bold text-[var(--text-secondary)] inline-flex items-center gap-1.5 tabular-nums">
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{(post.comments || []).length}</span>
                    </span>
                    <span className="min-h-[34px] px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs font-bold text-[var(--text-secondary)] inline-flex items-center gap-1 tabular-nums">
                      <Eye className="w-3.5 h-3.5 opacity-80" />
                      <span>{post.views ?? 0}</span>
                    </span>
                  </div>

                  {(post.comments || []).length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {post.comments.slice(-3).map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] px-3 py-2 text-xs"
                        >
                          <span className="font-extrabold text-[var(--text-primary)]">
                            {c.authorName}:{" "}
                          </span>
                          <span className="text-[var(--text-secondary)]">{c.body}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={commentDrafts[post.id] || ""}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleAddComment(post.id);
                        }
                      }}
                      placeholder={copy.commentPlaceholder}
                       aria-label={copy.commentPlaceholder}
                      className="flex-1 min-h-[36px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddComment(post.id)}
                      className="min-h-[36px] px-3 rounded-xl btn-gold-gradient text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{copy.sendComment}</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Subview 2: Suggested people and researcher directory */}
      {bundle && activeSubView === "researchers" && (
        <section className="space-y-3" aria-labelledby="suggested-people-title">
          <div className="research-card p-4 sm:p-5">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-9 h-9 rounded-xl bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--gold-text)] flex items-center justify-center shrink-0">
                <Users className="w-4.5 h-4.5" aria-hidden="true" />
              </div>
              <h2 id="suggested-people-title" className="text-base font-extrabold text-[var(--text-primary)]">
                {copy.suggestedPeopleTitle}
              </h2>
            </div>
            <p className="text-xs leading-6 text-[var(--text-secondary)]">
              {copy.suggestedPeopleSubtitle}
            </p>
          </div>
          {researchers.length === 0 ? (
            <div className="research-card p-8 text-center text-sm font-semibold text-[var(--text-secondary)]">
              {copy.emptyResearchers}
            </div>
          ) : (
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
              {researchers.map((person) => {
                const initial = Array.from(person.name || "S")[0] || "S";
                const isSent = Boolean(sentConnections[person.id]);
                return (
                  <article
                    key={person.id}
                    className="research-card overflow-hidden flex flex-col min-w-0"
                  >
                    <div className="h-16 bg-[var(--tag-bg)] border-b border-[var(--tag-border)] relative">
                      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[var(--gold)] to-transparent opacity-80" />
                    </div>
                    <div className="px-3 pb-3 -mt-10 flex flex-col items-center text-center flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(person.username || person.id)}
                        aria-label={person.name}
                        className="w-[76px] h-[76px] rounded-full overflow-hidden border-4 border-[var(--bg-surface)] bg-[#0E1546] text-white font-extrabold text-xl flex items-center justify-center shadow-md cursor-pointer"
                      >
                        {person.avatarUrl && !brokenAvatars[person.avatarUrl] ? (
                          <img
                            src={resolveAppAssetUrl(person.avatarUrl)}
                            alt=""
                            onError={() =>
                              setBrokenAvatars((prev) => ({ ...prev, [person.avatarUrl!]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{initial}</span>
                        )}
                      </button>
                      <div className="mt-2 min-w-0 w-full">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(person.username || person.id)}
                          className="inline-flex max-w-full items-center justify-center gap-1 text-sm font-extrabold text-[var(--text-primary)] hover:underline cursor-pointer"
                        >
                          <span className="truncate">{person.name}</span>
                          {person.verified && (
                            <BadgeCheck className="w-3.5 h-3.5 fill-[#2563EB] text-white shrink-0" aria-label={lang === "ar" ? "حساب موثّق" : lang === "fr" ? "Compte vérifié" : "Verified account"} />
                          )}
                          {person.isProfessor && (
                            <GraduationCap className="w-3.5 h-3.5 text-[#C99A5B] shrink-0" aria-label={lang === "ar" ? "أستاذ" : lang === "fr" ? "Enseignant" : "Professor"} />
                          )}
                          {person.accountType === "institution" && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#0E1546] text-[#F4D992] border border-[#D4AE74]/70 text-[10px] font-extrabold shrink-0">
                              <Building2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{person.institutionVerified ? copy.institutionLabel : copy.institutionLabel}</span>
                            </span>
                          )}
                          {person.isInfluentialVerified && (
                            <Award className="w-3.5 h-3.5 text-[#C99A5B] shrink-0" aria-label={influentialBadgeLabel} />
                          )}
                        </button>
                        <p className="mt-1 min-h-10 text-xs leading-5 text-[var(--text-secondary)] line-clamp-2">
                          {[person.field, person.university].filter(Boolean).join(" · ") || `@${person.username}`}
                        </p>
                      </div>
                      <div className="mt-auto pt-3 w-full">
                        {person.id !== actor.id ? (
                          <>
                          <div className="grid grid-cols-2 gap-2 w-full">
                          {onOpenChat && (
                            <button
                              type="button"
                              onClick={() => onOpenChat(person.id)}
                              aria-label={copy.messageBtn}
                              title={copy.messageBtn}
                              className="min-h-[40px] px-2 rounded-full border border-[#D4AE74]/70 bg-[#0E1546] text-[#F4D992] hover:bg-[#17215E] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{copy.messageBtn}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isSent || Boolean(connectingPeople[person.id])}
                            onClick={() => void handleConnect(person)}
                            aria-busy={Boolean(connectingPeople[person.id])}
                            className={`w-full min-h-[40px] px-3 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-70 ${
                              isSent
                                ? "bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-secondary)]"
                                : "border border-[var(--gold)] text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--tag-bg)]"
                            }`}
                          >
                            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {isSent
                                ? copy.connectSent
                                : connectingPeople[person.id]
                                  ? (lang === "ar" ? "جارٍ الإرسال…" : lang === "fr" ? "Envoi…" : "Sending…")
                                  : copy.connectBtn}
                            </span>
                          </button>
                          </div>
                          {connectionErrors[person.id] && (
                            <p role="alert" className="mt-2 text-[11px] leading-5 text-red-600">
                              {connectionErrors[person.id]}
                            </p>
                          )}
                          </>
                        ) : (
                          <span className="block min-h-[40px] pt-2 text-xs text-[var(--text-secondary)]">
                            {lang === "ar" ? "ملفك الشخصي" : lang === "fr" ? "Votre profil" : "Your profile"}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Subview 3: Rooms & Groups */}
      {bundle && activeSubView === "rooms" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bundle.rooms.length === 0 && bundle.groups.length === 0 ? (
            <div className="research-card p-6 sm:p-8 text-center col-span-full space-y-3">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--gold-text)] flex items-center justify-center">
                <Users className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-[var(--text-secondary)]">
                {copy.emptyRooms}
              </p>
              <button
                type="button"
                onClick={() => setRoomModalOpen(true)}
                className="btn-gold-gradient min-h-[40px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{copy.newRoomBtn}</span>
              </button>
            </div>
          ) : (
            <>
              {bundle.rooms.map((room) => (
                <article
                  key={room.id}
                  className="research-card p-4 sm:p-5 space-y-3 border border-[var(--border-card)] hover:border-[var(--gold)]/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--status-ok-bg)] text-[var(--status-ok)] text-[11px] font-extrabold">
                      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
                      {copy.liveRoomActive}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs font-bold text-[var(--text-secondary)] tabular-nums">
                      # {room.code}
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--gold-text)] flex items-center justify-center shrink-0">
                      <Video className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] leading-snug break-words">
                        {room.title}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--text-secondary)] break-words">
                        {room.field} · {room.hostName}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[var(--border-card)] flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      {copy.participantsWord}
                    </span>
                    <span className="font-extrabold text-[var(--text-primary)] tabular-nums">
                      {(room.activeParticipants || []).length}
                    </span>
                  </div>
                </article>
              ))}

              {bundle.groups.map((grp) => {
                const isMember =
                  Boolean(joinedGroups[grp.id]) ||
                  Boolean(grp.isVerifiedMember) ||
                  grp.members.some((m) => m.id === actor.id);
                return (
                  <article
                    key={grp.id}
                    className="research-card p-4 sm:p-5 space-y-3 border border-[var(--border-card)] hover:border-[var(--gold)]/60 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-2 text-xs font-extrabold text-[var(--gold-text)]">
                        <span className="w-9 h-9 rounded-xl bg-[var(--tag-bg)] border border-[var(--tag-border)] flex items-center justify-center shrink-0">
                          <GraduationCap className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <span className="break-words">{grp.field || "Academic Group"}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-card)] text-[11px] font-bold text-[var(--text-secondary)] tabular-nums shrink-0">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        {grp.members.length} {copy.membersWord}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] leading-snug break-words">
                        {grp.title}
                      </h3>
                      {grp.description && (
                        <p className="text-xs leading-relaxed text-[var(--text-secondary)] break-words">
                          {grp.description}
                        </p>
                      )}
                    </div>
                    {user?.uid && isMember && !grp.isVerifiedMember && !grp.hasPendingMembershipLinkRequest && (
                      <button
                        type="button"
                        onClick={() => void requestLegacyMembershipLink(grp.id)}
                        className="w-full min-h-[34px] rounded-lg border border-[var(--gold)] px-3 text-[10px] font-extrabold text-[var(--gold-text)]"
                      >
                        {lang === "ar" ? "طلب ربط عضويتي القديمة بحسابي الموثّق" : "Request linking my legacy membership"}
                      </button>
                    )}
                    {user?.uid && grp.hasPendingMembershipLinkRequest && (
                      <p className="text-[10px] text-[var(--text-secondary)]">
                        {lang === "ar" ? "طلب ربط عضويتك قيد مراجعة منشئ المجموعة." : "Your membership link request is awaiting creator review."}
                      </p>
                    )}
                    {membershipLinkErrors[grp.id] ? <p role="status" className="text-[10px] text-[var(--text-secondary)]">{membershipLinkErrors[grp.id]}</p> : null}
                    {user?.uid && grp.isVerifiedCreator && (
                      <div className="rounded-lg border border-[var(--border-card)] p-2 space-y-2">
                        <button type="button" onClick={() => void loadMembershipLinkRequests(grp.id)} className="w-full text-start text-[10px] font-extrabold text-[var(--gold-text)]">
                          {lang === "ar" ? "مراجعة طلبات ربط العضويات القديمة" : "Review legacy membership link requests"}
                        </button>
                        {(membershipLinkRequests[grp.id] || []).map((request) => (
                          <div key={request.id} className="rounded-md bg-[var(--bg-surface)] p-2 space-y-1">
                            <p className="text-[10px] text-[var(--text-primary)]">{request.displayName} — {request.legacyMemberName}</p>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => void reviewMembershipLinkRequest(grp.id, request.id, true)} className="text-[10px] font-bold text-[var(--gold-text)]">{lang === "ar" ? "موافقة" : "Approve"}</button>
                              <button type="button" onClick={() => void reviewMembershipLinkRequest(grp.id, request.id, false)} className="text-[10px] font-bold text-[var(--text-secondary)]">{lang === "ar" ? "رفض" : "Deny"}</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {isMember && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => void toggleGroupTasks(grp.id)}
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center justify-center gap-2 hover:border-[var(--gold)] transition-colors"
                        >
                          <ListTodo className="w-4 h-4 text-[var(--gold-text)]" aria-hidden="true" />
                          {openTaskGroupId === grp.id
                            ? (lang === "ar" ? "إخفاء المهام" : "Hide study tasks")
                            : (lang === "ar" ? "المهام الدراسية الجماعية" : "Group study tasks")}
                        </button>
                        {openTaskGroupId === grp.id && (
                          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 space-y-3">
                            <div className="rounded-lg border border-[var(--border-card)] p-3 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="text-xs font-extrabold text-[var(--text-primary)]">{lang === "ar" ? "🏆 الترتيب الفردي لهذا الأسبوع" : "🏆 Individual weekly leaderboard"}</h4>
                                <button type="button" onClick={() => void loadGroupLeaderboard(grp.id)} className="text-[10px] font-bold text-[var(--gold-text)]">{lang === "ar" ? "تحديث" : "Refresh"}</button>
                              </div>
                              {leaderboardErrors[grp.id] ? <p className="text-[10px] text-[var(--text-secondary)]">{leaderboardErrors[grp.id]}</p> : null}
                              {(groupLeaderboards[grp.id] || []).length ? (groupLeaderboards[grp.id] || []).map((entry) => (
                                <div key={entry.rank + entry.handle} className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="text-[var(--text-primary)]">{entry.rank}. {entry.name}</span>
                                  <span className="font-extrabold text-[var(--gold-text)] tabular-nums">{entry.points} {lang === "ar" ? "نقطة" : "pts"}</span>
                                </div>
                              )) : (!leaderboardErrors[grp.id] ? <p className="text-[10px] text-[var(--text-secondary)]">{lang === "ar" ? "لا توجد إنجازات موثّقة هذا الأسبوع بعد." : "No verified achievements this week yet."}</p> : null)}
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-xs font-extrabold text-[var(--text-primary)]">
                                {lang === "ar" ? "مهام المجموعة" : "Group tasks"}
                              </h4>
                              <p className="text-[11px] text-[var(--text-secondary)]">
                                {lang === "ar"
                                  ? "أضف هدفًا دراسيًا وتابع إنجاز أعضاء المجموعة."
                                  : "Set a study goal and track members' progress."}
                              </p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                value={taskDrafts[grp.id]?.title || ""}
                                onChange={(e) => setTaskDrafts((prev) => ({
                                  ...prev,
                                  [grp.id]: { title: e.target.value, subject: prev[grp.id]?.subject || "", dueAt: prev[grp.id]?.dueAt || "" }
                                }))}
                                maxLength={140}
                                placeholder={lang === "ar" ? "عنوان المهمة الدراسية" : "Study task title"}
                                 aria-label={lang === "ar" ? "عنوان المهمة الدراسية" : "Study task title"}
                                className="sm:col-span-2 w-full min-h-[38px] px-3 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs text-[var(--text-primary)]"
                              />
                              <input
                                value={taskDrafts[grp.id]?.subject || ""}
                                onChange={(e) => setTaskDrafts((prev) => ({
                                  ...prev,
                                  [grp.id]: { title: prev[grp.id]?.title || "", subject: e.target.value, dueAt: prev[grp.id]?.dueAt || "" }
                                }))}
                                maxLength={80}
                                placeholder={lang === "ar" ? "المادة (اختياري)" : "Subject (optional)"}
                                 aria-label={lang === "ar" ? "المادة (اختياري)" : "Subject (optional)"}
                                className="w-full min-h-[38px] px-3 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs text-[var(--text-primary)]"
                              />
                              <input
                                type="date"
                                value={taskDrafts[grp.id]?.dueAt || ""}
                                onChange={(e) => setTaskDrafts((prev) => ({
                                  ...prev,
                                  [grp.id]: { title: prev[grp.id]?.title || "", subject: prev[grp.id]?.subject || "", dueAt: e.target.value }
                                }))}
                                aria-label={lang === "ar" ? "موعد الإنجاز" : "Due date"}
                                className="w-full min-h-[38px] px-3 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs text-[var(--text-primary)]"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={!taskDrafts[grp.id]?.title?.trim() || Boolean(taskSubmitting[grp.id])}
                              onClick={() => void createGroupTask(grp.id)}
                              className="w-full min-h-[38px] rounded-lg btn-gold-gradient text-xs font-extrabold disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {taskSubmitting[grp.id]
                                ? (lang === "ar" ? "جارٍ الإضافة..." : "Adding...")
                                : (lang === "ar" ? "إضافة مهمة" : "Add task")}
                            </button>
                            {taskLoading[grp.id] ? (
                              <p className="text-xs text-[var(--text-secondary)] text-center py-2">
                                {lang === "ar" ? "جارٍ تحميل المهام..." : "Loading tasks..."}
                              </p>
                            ) : (groupTasks[grp.id] || []).length === 0 ? (
                              <p className="text-xs text-[var(--text-secondary)] text-center py-2">
                                {lang === "ar" ? "لا توجد مهام بعد. ابدأوا بأول هدف دراسي." : "No tasks yet. Create your first shared study goal."}
                              </p>
                            ) : (
                              <div className="space-y-2">
                                {(groupTasks[grp.id] || []).map((task) => {
                                  const done = task.completedBy.includes(actor.id);
                                  const progress = grp.members.length
                                    ? Math.round((task.completedBy.length / grp.members.length) * 100)
                                    : 0;
                                  return (
                                    <div key={task.id} className="rounded-lg border border-[var(--border-card)] p-3 space-y-2">
                                      <div className="flex items-start gap-2">
                                        <button
                                          type="button"
                                          onClick={() => void toggleTaskProgress(grp.id, task)}
                                          aria-label={done ? (lang === "ar" ? "إلغاء إتمام المهمة" : "Mark task incomplete") : (lang === "ar" ? "إتمام المهمة" : "Mark task complete")}
                                          className="mt-0.5 shrink-0 text-[var(--gold-text)]"
                                        >
                                          <CheckCircle2 className={`w-5 h-5 ${done ? "fill-current" : ""}`} aria-hidden="true" />
                                        </button>
                                        <div className="min-w-0 flex-1">
                                          <p className={`text-xs font-bold break-words ${done ? "line-through text-[var(--text-secondary)]" : "text-[var(--text-primary)]"}`}>
                                            {task.title}
                                          </p>
                                          {(task.subject || task.dueAt) && (
                                            <p className="mt-1 text-[11px] text-[var(--text-secondary)] inline-flex flex-wrap items-center gap-2">
                                              {task.subject && <span>{task.subject}</span>}
                                              {task.dueAt && <span className="inline-flex items-center gap-1"><CalendarDays className="w-3 h-3" aria-hidden="true" />{task.dueAt}</span>}
                                            </p>
                                          )}
                                        </div>
                                        <span className="text-[10px] font-extrabold text-[var(--gold-text)] tabular-nums shrink-0">{progress}%</span>
                                      </div>
                                      <div className="h-1.5 rounded-full bg-[var(--border-card)] overflow-hidden">
                                        <div className="h-full rounded-full bg-[var(--gold)] transition-all" style={{ width: `${progress}%` }} />
                                      </div>
                                      <p className="text-[10px] text-[var(--text-secondary)]">
                                        {task.completedBy.length} / {grp.members.length} {lang === "ar" ? "أعضاء أتموا المهمة" : "members completed"}
                                      </p>
                                      {task.challenge ? (
                                        <button
                                          type="button"
                                          disabled={!user?.uid || Boolean(task.verifiedCompletedByMe) || Boolean(task.challengeCreatedByMe)}
                                          onClick={() => answerTaskChallenge(task)}
                                          className="w-full min-h-[32px] rounded-lg border border-[var(--gold)] px-2 text-[10px] font-extrabold text-[var(--gold-text)] disabled:opacity-40 disabled:cursor-not-allowed"
                                        >
                                          {task.verifiedCompletedByMe
                                            ? (lang === "ar" ? "✓ حصلت على نقاط هذه المهمة" : "✓ Points earned for this task")
                                            : task.challengeCreatedByMe
                                              ? (lang === "ar" ? "أنت صاحب السؤال" : "You created this question")
                                              : (lang === "ar" ? "حل سؤال التحدي · 10 نقاط" : "Answer challenge · 10 points")}
                                        </button>
                                      ) : task.isTaskCreator ? (
                                        <button
                                          type="button"
                                          disabled={!user?.uid}
                                          onClick={() => void createTaskChallenge(grp.id, task)}
                                          className="w-full min-h-[32px] rounded-lg border border-[var(--border-card)] px-2 text-[10px] font-bold text-[var(--text-secondary)] disabled:opacity-40 disabled:cursor-not-allowed"
                                        >
                                          {lang === "ar" ? "＋ أضف سؤال فهم لمهمتك" : "＋ Add an understanding question"}
                                        </button>
                                      ) : (
                                        <p className="text-[10px] text-[var(--text-secondary)]">
                                          {lang === "ar" ? "ينتظر سؤال الفهم من صاحب المهمة." : "Waiting for the task creator to add a question."}
                                        </p>
                                      )}
                                      {challengeComposerTaskId === task.id && (
                                        <div className="mt-3 rounded-xl border border-[var(--gold)]/40 bg-[var(--bg-surface)] p-3 space-y-2" dir={lang === "ar" ? "rtl" : "ltr"}>
                                          <p className="text-xs font-extrabold text-[var(--text-primary)]">{lang === "ar" ? "إنشاء سؤال فهم" : "Create an understanding question"}</p>
                                          <input value={challengeDrafts[task.id]?.question || ""} onChange={(event) => setChallengeDrafts((prev) => ({ ...prev, [task.id]: { ...(prev[task.id] || { question: "", options: ["", ""], correctOptionIndex: 0 }), question: event.target.value } }))} placeholder={lang === "ar" ? "اكتب السؤال هنا" : "Write the question"} className="w-full min-h-[40px] rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)]" />
                                          {(challengeDrafts[task.id]?.options || ["", ""]).map((option, index) => (
                                            <div key={index} className="flex items-center gap-2">
                                              <input type="radio" name={`correct-${task.id}`} checked={(challengeDrafts[task.id]?.correctOptionIndex ?? 0) === index} onChange={() => setChallengeDrafts((prev) => ({ ...prev, [task.id]: { ...(prev[task.id] || { question: "", options: ["", ""], correctOptionIndex: 0 }), correctOptionIndex: index } }))} aria-label={lang === "ar" ? "تحديد الإجابة الصحيحة" : "Mark correct answer"} />
                                              <input value={option} onChange={(event) => setChallengeDrafts((prev) => { const current = prev[task.id] || { question: "", options: ["", ""], correctOptionIndex: 0 }; const options = [...current.options]; options[index] = event.target.value; return { ...prev, [task.id]: { ...current, options } }; })} placeholder={lang === "ar" ? `الخيار ${index + 1}` : `Choice ${index + 1}`} className="min-w-0 flex-1 min-h-[38px] rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)]" />
                                              {index >= 2 && <button type="button" onClick={() => setChallengeDrafts((prev) => { const current = prev[task.id]; if (!current) return prev; const options = current.options.filter((_, itemIndex) => itemIndex !== index); return { ...prev, [task.id]: { ...current, options, correctOptionIndex: current.correctOptionIndex >= options.length ? 0 : current.correctOptionIndex > index ? current.correctOptionIndex - 1 : current.correctOptionIndex } }; })} className="text-xs text-[var(--text-secondary)]" aria-label={lang === "ar" ? "حذف الخيار" : "Remove choice"}>×</button>}
                                            </div>
                                          ))}
                                          {(challengeDrafts[task.id]?.options.length || 2) < 4 && <button type="button" onClick={() => setChallengeDrafts((prev) => { const current = prev[task.id] || { question: "", options: ["", ""], correctOptionIndex: 0 }; return { ...prev, [task.id]: { ...current, options: [...current.options, ""] } }; })} className="text-[11px] font-bold text-[var(--gold-text)]">＋ {lang === "ar" ? "إضافة خيار" : "Add choice"}</button>}
                                          <p className="text-[10px] text-[var(--text-secondary)]">{lang === "ar" ? "اختر الدائرة بجانب الإجابة الصحيحة؛ لن تظهر للطلاب." : "Select the radio beside the correct answer; it stays hidden from students."}</p>
                                          {challengeFeedback[task.id] && <p role="alert" className="text-[11px] text-red-500">{challengeFeedback[task.id]}</p>}
                                          <div className="flex gap-2">
                                            <button type="button" disabled={Boolean(challengeSubmitting[task.id])} onClick={() => void submitTaskChallenge(grp.id, task)} className="flex-1 min-h-[38px] rounded-lg btn-gold-gradient text-xs font-extrabold disabled:opacity-50">{challengeSubmitting[task.id] ? (lang === "ar" ? "جارٍ الحفظ..." : "Saving...") : (lang === "ar" ? "حفظ السؤال" : "Save question")}</button>
                                            <button type="button" onClick={() => setChallengeComposerTaskId(null)} className="px-3 min-h-[38px] rounded-lg border border-[var(--border-card)] text-xs">{lang === "ar" ? "إلغاء" : "Cancel"}</button>
                                          </div>
                                        </div>
                                      )}
                                      {challengeAnswerTaskId === task.id && task.challenge && (
                                        <div className="mt-3 rounded-xl border border-[var(--gold)]/40 bg-[var(--bg-surface)] p-3 space-y-2" dir={lang === "ar" ? "rtl" : "ltr"}>
                                          <p className="text-xs font-extrabold text-[var(--text-primary)]">{task.challenge.question}</p>
                                          {task.challenge.options.map((option, index) => (
                                            <label key={index} className="flex items-center gap-2 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] p-2 text-xs text-[var(--text-primary)]">
                                              <input type="radio" name={`answer-${task.id}`} checked={challengeAnswers[task.id] === index} onChange={() => setChallengeAnswers((prev) => ({ ...prev, [task.id]: index }))} />
                                              <span>{option}</span>
                                            </label>
                                          ))}
                                          {challengeFeedback[task.id] && <p role="status" className="text-[11px] text-[var(--text-secondary)]">{challengeFeedback[task.id]}</p>}
                                          <div className="flex gap-2">
                                            <button type="button" disabled={Boolean(challengeSubmitting[task.id])} onClick={() => void submitTaskChallengeAnswer(grp.id, task)} className="flex-1 min-h-[38px] rounded-lg btn-gold-gradient text-xs font-extrabold disabled:opacity-50">{challengeSubmitting[task.id] ? (lang === "ar" ? "جارٍ الإرسال..." : "Submitting...") : (lang === "ar" ? "تأكيد الإجابة" : "Submit answer")}</button>
                                            <button type="button" onClick={() => setChallengeAnswerTaskId(null)} className="px-3 min-h-[38px] rounded-lg border border-[var(--border-card)] text-xs">{lang === "ar" ? "إغلاق" : "Close"}</button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={isMember}
                      aria-label={isMember ? copy.joinedGroupBtn : copy.joinGroupBtn}
                      onClick={() => void handleJoinGroup(grp.id)}
                      className={`w-full min-h-[40px] px-4 rounded-xl text-xs font-extrabold cursor-pointer transition-colors disabled:cursor-default ${
                        isMember
                          ? "bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-secondary)]"
                          : "btn-gold-gradient"
                      }`}
                    >
                      {isMember ? copy.joinedGroupBtn : copy.joinGroupBtn}
                    </button>
                  </article>
                );
              })}
            </>
          )}
        </div>
      )}

      {/* Compose Post Modal */}
      {composeOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            dir={lang === "ar" ? "rtl" : "ltr"}
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-[#050A2E]/78 flex items-center justify-center p-3"
            onClick={(e) => {
              if (e.target === e.currentTarget) setComposeOpen(false);
            }}
          >
            <form
              onSubmit={handlePublishPost}
              className="w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-contain rounded-[22px] bg-[var(--bg-card)] border border-[var(--border-card)] shadow-2xl p-5 space-y-3.5"
            >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                {copy.composeTitle}
              </h3>
              <button
                type="button"
                aria-label={copy.closeBtn}
                onClick={() => setComposeOpen(false)}
                className="w-8 h-8 rounded-full border border-[var(--border-card)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["post", "moment", "question", "research"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPostKind(k)}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                    postKind === k
                      ? "bg-[#0E1546] text-[#F7EEDD] border-[#D4AE74]"
                      : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-card)]"
                  }`}
                >
                  {copy.kinds[k]}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder={copy.postTitlePh}
              aria-label={copy.postTitlePh}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={postField}
              onChange={(e) => setPostField(e.target.value)}
              placeholder={copy.postFieldPh}
              aria-label={copy.postFieldPh}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
            />
            <textarea
              rows={4}
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder={copy.postBodyPh}
              aria-label={copy.postBodyPh}
              className="w-full p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
            />
            <button
              type="submit"
              disabled={submittingPost}
              className="btn-gold-gradient w-full min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-60"
            >
              {copy.publishBtn}
            </button>
          </form>
        </div>,
        document.body
      )}

      {/* Create Room Modal */}
      {roomModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            dir={lang === "ar" ? "rtl" : "ltr"}
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-[#050A2E]/78 flex items-center justify-center p-3"
            onClick={(e) => {
              if (e.target === e.currentTarget) setRoomModalOpen(false);
            }}
          >
            <form
              onSubmit={handleCreateRoom}
              className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-[22px] bg-[var(--bg-card)] border border-[var(--border-card)] shadow-2xl p-5 space-y-3.5"
            >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                {copy.roomModalTitle}
              </h3>
              <button
                type="button"
                aria-label={copy.closeBtn}
                onClick={() => setRoomModalOpen(false)}
                className="w-8 h-8 rounded-full border border-[var(--border-card)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={roomTitle}
              onChange={(e) => setRoomTitle(e.target.value)}
              placeholder={copy.roomTitlePh}
              aria-label={copy.roomTitlePh}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={roomField}
              onChange={(e) => setRoomField(e.target.value)}
              placeholder={copy.roomFieldPh}
              aria-label={copy.roomFieldPh}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-sm text-[var(--text-primary)]"
            />
            <button
              type="submit"
              disabled={creatingRoom}
              className="btn-gold-gradient w-full min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-60"
            >
              {copy.createRoomBtn}
            </button>
          </form>
        </div>,
        document.body
      )}
    </div>
  );
};
