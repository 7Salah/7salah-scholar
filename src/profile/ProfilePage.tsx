import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  Check,
  ExternalLink,
  FlaskConical,
  GraduationCap,
  LogIn,
  Settings,
  ShieldCheck,
  Sparkles,
  UserPlus
} from "lucide-react";
import { useAppLanguage } from "../lib/languageStore";
import { getClientXpSummary, MAX_DAILY_XP } from "../lib/scholarIntegrity";
import type { HistoryEntry } from "../research/types";
import { splitBio } from "./bioUtils";
import { PROFILE_I18N } from "./i18n";
import {
  buildImmediateOwnerProfile,
  computeRealAchievements,
  createRealPost,
  deleteRealPost,
  fetchOwnerRemoteUpdates,
  fetchVisitorProfileBundle,
  getOrCreatePeerId,
  recordPostView,
  respondRealConnectionRequest,
  saveRealProfile,
  sendRealConnectionRequest,
  toggleRealPostLike,
  toggleSavedPostId,
  addRealPostComment
} from "./profileService";
import type {
  ConnectionsBundle,
  FollowPerson,
  Language,
  PostKind,
  ProfilePost,
  ProfileTab,
  UserProfile
} from "./types";
import { ProfileCover } from "./components/ProfileCover";
import { ProfileAvatar } from "./components/ProfileAvatar";
import { ProfileHeader } from "./components/ProfileHeader";
import { ProfileStats } from "./components/ProfileStats";
import { ProfileActions } from "./components/ProfileActions";
import { AcademicIdentityCard } from "./components/AcademicIdentityCard";
import { InterestTags } from "./components/InterestTags";
import { AchievementsSection } from "./components/AchievementsSection";
import { ProfileTabs } from "./components/ProfileTabs";
import { ProfilePosts } from "./components/ProfilePosts";
import { AboutBlock } from "./components/AboutBlock";
import { EditProfileSheet } from "./components/EditProfileSheet";
import { resolveAppAssetUrl } from "../lib/mediaUrl";
import { FollowersModal } from "./components/FollowersModal";
import { AccountSettingsTab } from "./components/AccountSettingsTab";

export interface ProfilePageProps {
  user?: User | null;
  lang?: Language;
  darkMode?: boolean;
  isAdmin?: boolean;
  history?: HistoryEntry[];
  targetHandle?: string | null;
  onChangeLang?: (next: Language) => void;
  onToggleDarkMode?: (next?: boolean) => void;
  onOpenAuth?: () => void;
  onOpenAdmin?: () => void;
  onOpenResearchEntry?: (entry: HistoryEntry) => void;
  onBackToResearch?: () => void;
  onSelectProfileHandle?: (handle: string | null) => void;
  onOpenChat?: (targetUserId?: string | null) => void;
  onOpenTerms?: () => void;
  onOpenPrivacy?: () => void;
  onAccountDeleted?: () => void;
}

const EMPTY_CONNECTIONS: ConnectionsBundle = {
  connections: [],
  incoming: [],
  outgoing: [],
  accepted: []
};

export function ProfilePage({
  user = null,
  lang: controlledLang,
  darkMode = false,
  isAdmin = false,
  history = [],
  targetHandle = null,
  onChangeLang,
  onToggleDarkMode,
  onOpenAuth,
  onOpenAdmin,
  onOpenResearchEntry,
  onBackToResearch,
  onSelectProfileHandle,
  onOpenChat,
  onOpenTerms,
  onOpenPrivacy,
  onAccountDeleted
}: ProfilePageProps) {
  const [storeLang, setStoreLang] = useAppLanguage();
  const [brokenDirectoryAvatars, setBrokenDirectoryAvatars] = useState<Record<string, boolean>>({});
  const lang = controlledLang ?? storeLang;
  const copy = PROFILE_I18N[lang];

  const handleLanguageChange = (next: Language) => {
    setStoreLang(next);
    if (onChangeLang) onChangeLang(next);
  };

  const handleThemeToggle = (next?: boolean) => {
    if (onToggleDarkMode) {
      onToggleDarkMode(next);
      return;
    }
    if (typeof document !== "undefined") {
      const isCurrentlyDark = document.documentElement.classList.contains("dark");
      const targetDark = typeof next === "boolean" ? next : !isCurrentlyDark;
      document.documentElement.classList.toggle("dark", targetDark);
      document.documentElement.setAttribute("data-theme", targetDark ? "dark" : "light");
      try {
        localStorage.setItem("7s_theme", targetDark ? "dark" : "light");
      } catch {}
    }
  };

  const viewerId = useMemo(() => getOrCreatePeerId(user), [user]);
  const [ownerProfile, setOwnerProfile] = useState<UserProfile>(() =>
    buildImmediateOwnerProfile(user, lang)
  );
  const [displayedProfile, setDisplayedProfile] = useState<UserProfile>(() =>
    buildImmediateOwnerProfile(user, lang)
  );
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [connections, setConnections] = useState<ConnectionsBundle>(EMPTY_CONNECTIONS);
  const [directoryPeers, setDirectoryPeers] = useState<FollowPerson[]>([]);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [visitorNotFound, setVisitorNotFound] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [followModal, setFollowModal] = useState<"followers" | "following" | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const normalizedTarget = (targetHandle || "").trim().replace(/^@+/, "");
  const isOwner =
    !normalizedTarget ||
    normalizedTarget.toLowerCase() === ownerProfile.id.toLowerCase() ||
    normalizedTarget.toLowerCase() === ownerProfile.username.toLowerCase();

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  // Immediately update optimistic owner identity when auth user changes
  useEffect(() => {
    const immediate = buildImmediateOwnerProfile(user, lang);
    setOwnerProfile(immediate);
    if (!normalizedTarget) {
      setDisplayedProfile(immediate);
    }
  }, [user, lang, normalizedTarget]);

  // Background fetch of real profile, posts, connections, and directory peers
  const refreshData = useCallback(async () => {
    const immediateOwner = buildImmediateOwnerProfile(user, lang);
    try {
      if (normalizedTarget &&
          normalizedTarget.toLowerCase() !== immediateOwner.id.toLowerCase() &&
          normalizedTarget.toLowerCase() !== immediateOwner.username.toLowerCase()) {
        const res = await fetchVisitorProfileBundle(normalizedTarget, viewerId, lang);
        setVisitorNotFound(res.notFound);
        if (res.profile) {
          setDisplayedProfile(res.profile);
          setPosts(res.posts);
          setConnections(res.connections);
          setDirectoryPeers(res.directoryPeers);
        }
      } else {
        setVisitorNotFound(false);
        const res = await fetchOwnerRemoteUpdates(user, immediateOwner, lang);
        setOwnerProfile(res.profile);
        setDisplayedProfile(res.profile);
        setPosts(res.posts);
        setConnections(res.connections);
        setDirectoryPeers(res.directoryPeers);
      }
    } catch {
      // Non-blocking: already rendered immediately with local/auth defaults
    }
  }, [user, lang, normalizedTarget, viewerId]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const { text: bioText, tags: interestTags } = useMemo(
    () => splitBio(displayedProfile.bio),
    [displayedProfile.bio]
  );

  const achievements = useMemo(
    () =>
      computeRealAchievements({
        profile: displayedProfile,
        postsCount: posts.length,
        history,
        followersCount: displayedProfile.stats.followers,
        lang
      }),
    [displayedProfile, posts.length, history, lang]
  );

  const visitorConnectionStatus = useMemo<"none" | "pending" | "accepted">(() => {
    if (isOwner) return "none";
    const match = connections.connections.find(
      (c) =>
        (c.fromId === viewerId && c.toId === displayedProfile.id) ||
        (c.toId === viewerId && c.fromId === displayedProfile.id)
    );
    if (!match || match.status === "declined") return "none";
    return match.status === "accepted" ? "accepted" : "pending";
  }, [isOwner, connections.connections, viewerId, displayedProfile.id]);

  const handleSaveProfile = async (updated: Partial<UserProfile>) => {
    const merged: UserProfile = {
      ...ownerProfile,
      ...updated
    };
    setOwnerProfile(merged);
    if (isOwner) setDisplayedProfile(merged);
    setEditOpen(false);
    const { syncedToServer } = await saveRealProfile(user, merged);
    showToast(syncedToServer ? copy.savedToast : copy.saveErrorToast);
    void refreshData();
  };

  const buildShareUrl = useCallback((handleOrId: string) => {
    if (typeof window === "undefined") return "";
    const p = window.location.pathname || "/";
    if (p === "/7salah-scholar" || p.startsWith("/7salah-scholar/")) {
      return `${window.location.origin}/7salah-scholar/?tab=profile&u=${encodeURIComponent(handleOrId)}`;
    }
    return `${window.location.origin}/profile?u=${encodeURIComponent(handleOrId)}`;
  }, []);

  const handleShareProfile = async () => {
    const targetSlug = displayedProfile.username || displayedProfile.id;
    const shareUrl = buildShareUrl(targetSlug);

    if (isOwner) {
      void saveRealProfile(user, ownerProfile);
    }

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: `${displayedProfile.name} — 7Salah`,
          url: shareUrl
        });
        return;
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
    }

    try {
      if (navigator.clipboard?.writeText && shareUrl) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {}
    showToast(copy.linkCopied);
  };

  const handleCreatePost = async (payload: {
    title: string;
    body: string;
    subject: string;
    kind: PostKind;
    doi?: string;
    mediaUrl?: string;
    mediaType?: "image" | "video";
  }) => {
    // Ensure author exists in directory first so visitor links resolve smoothly
    void saveRealProfile(user, ownerProfile);
    const created = await createRealPost({
      profile: ownerProfile,
      title: payload.title,
      body: payload.body,
      subject: payload.subject,
      kind: payload.kind,
      doi: payload.doi,
      mediaUrl: payload.mediaUrl,
      mediaType: payload.mediaType,
      lang
    });
    setPosts((prev) => [created, ...prev]);
    setDisplayedProfile((prev) => ({
      ...prev,
      stats: { ...prev.stats, posts: prev.stats.posts + 1 }
    }));
    showToast(copy.postPublishedToast);
  };

  const handleRecordPostView = useCallback(
    async (postId: string, authorId?: string) => {
      const nextViews = await recordPostView(postId, viewerId, authorId);
      if (typeof nextViews === "number") {
        setPosts((prev) =>
          prev.map((post) => (post.id === postId ? { ...post, views: nextViews } : post))
        );
      }
    },
    [viewerId]
  );

  const handleDeletePost = async (postId: string) => {
    await deleteRealPost(postId, ownerProfile.id);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setDisplayedProfile((prev) => ({
      ...prev,
      stats: { ...prev.stats, posts: Math.max(0, prev.stats.posts - 1) }
    }));
    showToast(copy.postDeletedToast);
  };

  const handleTogglePostLike = async (postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const nextLiked = !post.liked;
        return {
          ...post,
          liked: nextLiked,
          likes: Math.max(0, post.likes + (nextLiked ? 1 : -1))
        };
      })
    );
    try {
      const nextLikes = await toggleRealPostLike(postId, viewerId);
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                likeUserIds: nextLikes,
                likes: nextLikes.length,
                liked: nextLikes.includes(viewerId)
              }
            : post
        )
      );
    } catch {
      // Revert silently if offline
      void refreshData();
    }
  };

  const handleTogglePostSave = (postId: string) => {
    const savedSet = toggleSavedPostId(viewerId, postId);
    setPosts((prev) =>
      prev.map((post) => (post.id === postId ? { ...post, saved: savedSet.has(postId) } : post))
    );
  };

  const handleSharePost = async (post: ProfilePost) => {
    const url = buildShareUrl(post.authorHandle || displayedProfile.username);
    try {
      if (navigator.clipboard?.writeText && url) {
        await navigator.clipboard.writeText(url);
      }
    } catch {}
    showToast(copy.linkCopied);
  };

  const handleAddComment = async (postId: string, body: string) => {
    try {
      const res = await addRealPostComment(postId, ownerProfile, body);
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                commentItems: res.comments || [...post.commentItems, res.comment],
                comments: (res.comments || [...post.commentItems, res.comment]).length
              }
            : post
        )
      );
    } catch (err: any) {
      showToast(err?.message || "Comment failed.");
    }
  };

  const handleConnectPeer = async (person: FollowPerson) => {
    await sendRealConnectionRequest(ownerProfile, {
      id: person.id,
      name: person.name,
      username: person.username,
      major: person.major
    });
    setDirectoryPeers((prev) =>
      prev.map((p) => (p.id === person.id ? { ...p, isFollowing: true } : p))
    );
    showToast(copy.connectSent);
    void refreshData();
  };

  const handleConnectDisplayedProfile = async () => {
    if (isOwner || visitorConnectionStatus !== "none") return;
    await sendRealConnectionRequest(ownerProfile, {
      id: displayedProfile.id,
      name: displayedProfile.name,
      username: displayedProfile.username,
      major: displayedProfile.major
    });
    showToast(copy.connectSent);
    void refreshData();
  };

  const handleRespondConnection = async (connectionId: string, action: "accept" | "decline") => {
    await respondRealConnectionRequest(connectionId, ownerProfile.id, action);
    void refreshData();
  };

  if (visitorNotFound && normalizedTarget) {
    return (
      <div dir={copy.dir} className="max-w-xl mx-auto px-3 py-10">
        <div className="profile-card p-6 sm:p-8 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-[#C99A5B] mx-auto" aria-hidden="true" />
          <h1 className="text-lg font-extrabold text-[var(--text-primary)]">
            {copy.profileNotFoundTitle}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">{copy.profileNotFoundDesc}</p>
          <button
            type="button"
            onClick={() => onSelectProfileHandle?.(null)}
            className="btn-gold-gradient min-h-[42px] px-5 rounded-xl text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            <span>{copy.backToMyProfile}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div dir={copy.dir} className="w-full max-w-5xl mx-auto space-y-3.5 sm:space-y-4">
      {/* Subtle Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          {onBackToResearch && (
            <button
              type="button"
              onClick={onBackToResearch}
              className="min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] hover:border-[#D4AE74] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180 text-[#C99A5B]" aria-hidden="true" />
              <span>{copy.backToResearch}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isOwner && isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[36px] px-3 rounded-xl border border-[#D4AE74] bg-gradient-to-r from-[#D4AE74]/20 to-[#E5C793]/25 text-[#725313] dark:text-[#E5C793] text-xs font-extrabold inline-flex items-center gap-1.5 hover:brightness-95 transition cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.adminDashboardBtn}</span>
            </button>
          )}

          {isOwner && (
            <button
              type="button"
              onClick={() => {
                setActiveTab("settings");
                window.setTimeout(() => {
                  document
                    .getElementById("profile-settings-section")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 60);
              }}
              aria-label={copy.openSettingsLabel}
              title={copy.openSettingsLabel}
              className={`min-h-[36px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === "settings"
                  ? "bg-[#0E1546] text-[#E5C793] border-[#D4AE74]"
                  : "bg-[var(--bg-card)] border-[var(--border-card)] text-[var(--text-primary)] hover:border-[#D4AE74]"
              }`}
            >
              <Settings className="w-3.5 h-3.5 text-[#C99A5B]" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.tabSettings}</span>
            </button>
          )}

          {/* Dedicated AR / EN / FR Selector */}
          <div
            role="group"
            aria-label="Profile language"
            className="inline-flex rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-0.5"
          >
            {(["ar", "en", "fr"] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleLanguageChange(code)}
                className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-extrabold uppercase transition-colors cursor-pointer ${
                  lang === code
                    ? "bg-[#0E1546] text-[#E5C793]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Non-blocking Guest Sign-In Banner when Signed Out */}
      {isOwner && !user && (
        <div className="profile-card px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-[#D4AE74]/55 bg-[var(--tag-bg)]/40">
          <div className="flex items-start gap-2.5 min-w-0">
            <Sparkles className="w-4 h-4 text-[#C99A5B] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                {copy.guestNoticeTitle}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">{copy.guestNoticeDesc}</p>
            </div>
          </div>
          {onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="btn-gold-gradient min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.signInToSyncBtn}</span>
            </button>
          )}
        </div>
      )}

      {/* Hero Profile Card */}
      <article className="profile-hero interactive-card bg-[var(--bg-card)] border border-[var(--border-card)] rounded-[22px] shadow-[var(--card-shadow)] overflow-hidden">
        <ProfileCover
          coverUrl={displayedProfile.coverUrl}
          userName={displayedProfile.name}
          isOwner={isOwner}
          editLabel={copy.uploadCover}
          onEditCover={() => setEditOpen(true)}
        />

        <ProfileAvatar
          name={displayedProfile.name}
          avatarUrl={displayedProfile.avatarUrl}
          avatarEmoji={displayedProfile.avatarEmoji}
          isVerified={displayedProfile.isVerified}
          verifiedLabel={copy.verifiedBadge}
          isOwner={isOwner}
          editAvatarLabel={copy.uploadAvatar}
          onEditAvatar={() => setEditOpen(true)}
        />

        <ProfileHeader
          name={displayedProfile.name}
          username={displayedProfile.username}
          researcherUid={displayedProfile.researcherUid}
          university={displayedProfile.university}
          major={displayedProfile.major}
          level={displayedProfile.level}
          bioLine={bioText}
          accountType={displayedProfile.accountType}
          institutionVerified={displayedProfile.institutionVerified}
          isVerified={displayedProfile.isVerified}
          isProfessor={displayedProfile.isProfessor}
          isInfluentialVerified={Boolean(displayedProfile.isInfluentialVerified)}
          isOwner={isOwner}
          copy={copy}
          onCopyUid={() => showToast(copy.uidCopied)}
          onEditBio={() => setEditOpen(true)}
        />

        <ProfileStats
          posts={posts.length}
          followers={displayedProfile.stats.followers}
          following={displayedProfile.stats.following}
          copy={copy}
          onPostsClick={() => {
            setActiveTab("posts");
            document.getElementById("profile-posts-section")?.scrollIntoView({ behavior: "smooth" });
          }}
          onFollowersClick={() => setFollowModal("followers")}
          onFollowingClick={() => setFollowModal("following")}
        />

        <ProfileActions
          isOwner={isOwner}
          connectionStatus={visitorConnectionStatus}
          copy={copy}
          onEdit={() => setEditOpen(true)}
          onShare={() => void handleShareProfile()}
          onConnectRequest={() => void handleConnectDisplayedProfile()}
          onMessage={!isOwner && onOpenChat ? () => onOpenChat(displayedProfile.id) : undefined}
          onBackToOwner={isOwner ? undefined : () => onSelectProfileHandle?.(null)}
        />
      </article>

      {/* Dark Navy Academic Identity Card */}
      <AcademicIdentityCard
        level={displayedProfile.level}
        university={displayedProfile.university}
        major={displayedProfile.major}
        researchField={displayedProfile.researchField}
        coverUrl={displayedProfile.coverUrl}
        isOwner={isOwner}
        copy={copy}
        onEditClick={() => setEditOpen(true)}
      />

      {/* Interests & Achievements */}
      <InterestTags
        tags={interestTags}
        isOwner={isOwner}
        copy={copy}
        onEditClick={() => setEditOpen(true)}
      />

      <AchievementsSection
        achievements={achievements}
        copy={copy}
        xpSummary={(() => {
          const limit = displayedProfile.dailyLimit ?? MAX_DAILY_XP;
          if (!isOwner) {
            return {
              totalXp: displayedProfile.xp ?? 0,
              dailyXp: Math.min(limit, displayedProfile.dailyXp ?? 0),
              dailyLimit: limit
            };
          }
          const localXp = getClientXpSummary();
          return {
            totalXp: Math.max(displayedProfile.xp ?? 0, localXp.totalXp),
            dailyXp: Math.min(limit, Math.max(displayedProfile.dailyXp ?? 0, localXp.dailyXp)),
            dailyLimit: limit
          };
        })()}
      />

      {/* Profile Tabs (4 for visitors, 5 incl. Settings & Privacy for owner) */}
      <ProfileTabs
        activeTab={!isOwner && activeTab === "settings" ? "posts" : activeTab}
        isOwner={isOwner}
        copy={copy}
        onChange={setActiveTab}
      />

      {/* Active Tab Content */}
      <div className="transition-opacity duration-200">
        {activeTab === "posts" && (
          <ProfilePosts
            posts={posts}
            isOwner={isOwner}
            ownerId={ownerProfile.id}
            viewerId={viewerId}
            ownerMajor={displayedProfile.major || displayedProfile.researchField}
            lang={lang}
            copy={copy}
            onCreatePost={handleCreatePost}
            onDeletePost={handleDeletePost}
            onToggleLike={(id) => void handleTogglePostLike(id)}
            onToggleSave={handleTogglePostSave}
            onSharePost={(post) => void handleSharePost(post)}
            onAddComment={handleAddComment}
            onRecordView={(postId, authorId) => void handleRecordPostView(postId, authorId)}
          />
        )}

        {activeTab === "research" && (
          <section aria-labelledby="profile-research-heading" className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2
                id="profile-research-heading"
                className="text-[16px] sm:text-[17.5px] font-extrabold text-[var(--text-primary)]"
              >
                {copy.researchTabTitle}
              </h2>
              <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-card)] tabular-nums text-[var(--text-secondary)]">
                {history.length}
              </span>
            </div>

            {history.length === 0 ? (
              <div className="profile-card p-6 sm:p-8 text-center space-y-3">
                <FlaskConical className="w-8 h-8 text-[#C99A5B] mx-auto" aria-hidden="true" />
                <p className="text-sm text-[var(--text-secondary)]">{copy.researchTabEmpty}</p>
                {onBackToResearch && (
                  <button
                    type="button"
                    onClick={onBackToResearch}
                    className="btn-gold-gradient min-h-[40px] px-4 rounded-xl text-xs font-extrabold cursor-pointer"
                  >
                    {copy.backToResearch}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {history.filter((entry) => Boolean(entry?.brief?.id)).map((entry) => (
                  <article
                    key={entry.brief.id}
                    className="profile-card p-4 sm:p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold text-[var(--text-secondary)]">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)]">
                          {(entry.brief.sources || []).length} {copy.sourcesCountWord}
                        </span>
                        {entry.studyPlan && (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--status-ok-bg)] text-[var(--status-ok)]">
                            {copy.studyPlanReady}
                          </span>
                        )}
                      </div>
                      <h3 className="text-[15.5px] font-extrabold text-[var(--text-primary)] leading-snug">
                        {entry.brief.topic}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                        {entry.brief.summary}
                      </p>
                    </div>

                    {onOpenResearchEntry && (
                      <button
                        type="button"
                        onClick={() => onOpenResearchEntry(entry)}
                        className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[#D4AE74] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#C99A5B]" aria-hidden="true" />
                        <span>{copy.openResearchBtn}</span>
                        <ExternalLink className="w-3 h-3 opacity-75" aria-hidden="true" />
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "followers" && (
          <section aria-labelledby="profile-network-heading" className="space-y-3">
            <h2
              id="profile-network-heading"
              className="text-[16px] sm:text-[17.5px] font-extrabold text-[var(--text-primary)] px-1"
            >
              {copy.networkTabTitle}
            </h2>

            {/* Incoming Requests (Owner Only) */}
            {isOwner && connections.incoming.length > 0 && (
              <div className="profile-card p-4 space-y-2.5 border-[#D4AE74]/60">
                <h3 className="text-xs font-extrabold text-[var(--gold-text)] uppercase">
                  {copy.incomingRequestsTitle} ({connections.incoming.length})
                </h3>
                <ul className="divide-y divide-[var(--border-card)] m-0 p-0 list-none">
                  {connections.incoming.map((req) => (
                    <li key={req.id} className="py-2.5 flex items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{req.fromName}</div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          @{req.fromHandle}
                          {req.fromField ? ` · ${req.fromField}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleRespondConnection(req.id, "accept")}
                          className="btn-gold-gradient min-h-[34px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{copy.acceptBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRespondConnection(req.id, "decline")}
                          className="min-h-[34px] px-2.5 rounded-xl border border-[var(--border-card)] text-xs font-bold text-[var(--text-secondary)] cursor-pointer"
                        >
                          {copy.declineBtn}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Accepted Connections */}
            <div className="profile-card p-4 space-y-2.5">
              <h3 className="text-xs font-extrabold text-[var(--text-secondary)] uppercase">
                {copy.connectionsTitle} ({connections.accepted.length})
              </h3>
              {connections.accepted.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)] py-2">
                  {copy.noConnectionsYet}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-card)] m-0 p-0 list-none">
                  {connections.accepted.map((c) => {
                    const isFromSelf = c.fromId === displayedProfile.id;
                    const peerName = isFromSelf ? c.toName : c.fromName;
                    const peerHandle = isFromSelf ? c.toHandle : c.fromHandle;
                    const peerField = isFromSelf ? c.toField : c.fromField;
                    return (
                      <li key={c.id} className="py-2.5 flex items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => onSelectProfileHandle?.(peerHandle)}
                          className="text-start min-w-0 hover:underline cursor-pointer"
                        >
                          <div className="font-bold text-sm text-[var(--text-primary)] truncate">
                            {peerName}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] truncate">
                            @{peerHandle}
                            {peerField ? ` · ${peerField}` : ""}
                          </div>
                        </button>
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)] shrink-0">
                          {copy.connectAccepted}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Directory Discovery */}
            <div className="profile-card p-4 space-y-2.5">
              <h3 className="text-xs font-extrabold text-[var(--text-secondary)] uppercase">
                {copy.discoverDirectoryTitle}
              </h3>
              {directoryPeers.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)] py-2">
                  {copy.noDirectoryPeers}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-card)] m-0 p-0 list-none">
                  {directoryPeers.slice(0, 12).map((person) => {
                    const initial = Array.from(person.name || "S")[0] || "S";
                    return (
                      <li key={person.id} className="py-2.5 flex items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => onSelectProfileHandle?.(person.username || person.id)}
                          className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
                        >
                          <div className="w-9 h-9 rounded-full overflow-hidden border border-[#D4AE74] bg-gradient-to-br from-[#0E1546] to-[#14226B] text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                            {person.avatarUrl && !brokenDirectoryAvatars[person.avatarUrl] ? (
                              <img
                                src={resolveAppAssetUrl(person.avatarUrl)}
                                alt={person.name}
                                onError={() =>
                                  setBrokenDirectoryAvatars((prev) => ({
                                    ...prev,
                                    [person.avatarUrl!]: true
                                  }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span>{initial}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="font-bold text-sm truncate hover:underline">
                                {person.name}
                              </span>
                              {person.isVerified && (
                                <BadgeCheck className="w-3.5 h-3.5 fill-[#2563EB] text-white shrink-0" />
                              )}
                              {person.isProfessor && (
                                <GraduationCap className="w-3.5 h-3.5 text-[#C99A5B] shrink-0" />
                              )}
                            </div>
                            <div className="text-xs text-[var(--text-secondary)] truncate">
                              {[person.major, person.university].filter(Boolean).join(" · ") ||
                                `@${person.username}`}
                            </div>
                          </div>
                        </button>

                        {isOwner && (
                          <button
                            type="button"
                            disabled={person.isFollowing}
                            onClick={() => void handleConnectPeer(person)}
                            className={`min-h-[34px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                              person.isFollowing
                                ? "bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-secondary)]"
                                : "btn-gold-gradient"
                            }`}
                          >
                            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {person.isFollowing ? copy.connectSent : copy.connectRequest}
                            </span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        )}

        {activeTab === "about" && (
          <AboutBlock
            profile={displayedProfile}
            bioText={bioText}
            tags={interestTags}
            isOwner={isOwner}
            copy={copy}
            onEditClick={() => setEditOpen(true)}
          />
        )}

        {activeTab === "settings" && isOwner && (
          <AccountSettingsTab
            user={user}
            profile={ownerProfile}
            lang={lang}
            darkMode={darkMode}
            isAdmin={isAdmin}
            copy={copy}
            onChangeLang={handleLanguageChange}
            onToggleDarkMode={handleThemeToggle}
            onEditIdentity={() => setEditOpen(true)}
            onSaveProfile={handleSaveProfile}
            onOpenAuth={onOpenAuth}
            onOpenAdmin={onOpenAdmin}
            onOpenTerms={onOpenTerms}
            onOpenPrivacy={onOpenPrivacy}
            onAccountDeleted={onAccountDeleted}
            onNotify={showToast}
          />
        )}
      </div>

      {/* Edit Profile Sheet */}
      {isOwner && (
        <EditProfileSheet
          open={editOpen}
          lang={lang}
          profile={ownerProfile}
          copy={copy}
          onClose={() => setEditOpen(false)}
          onSave={handleSaveProfile}
        />
      )}

      {/* Followers / Following Modal */}
      <FollowersModal
        open={followModal !== null}
        mode={followModal || "followers"}
        currentProfileId={displayedProfile.id}
        incoming={connections.incoming}
        accepted={connections.accepted}
        outgoing={connections.outgoing}
        directoryPeers={directoryPeers}
        copy={copy}
        onClose={() => setFollowModal(null)}
        onRespond={handleRespondConnection}
        onConnectPeer={handleConnectPeer}
      />

      {/* Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-20 md:bottom-6 inset-x-4 mx-auto w-fit z-50 max-w-md px-4 py-3 rounded-2xl bg-[#050A2E] text-[#F7EEDD] border border-[#D4AE74] shadow-xl text-xs sm:text-sm font-bold text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
