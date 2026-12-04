import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Eye,
  GraduationCap,
  Image as ImageIcon,
  Moon,
  Sparkles,
  Sun,
  User
} from "lucide-react";
import { splitBio } from "./bioUtils";
import {
  DEMO_CUSTOM_COVER_SVG,
  DEMO_FOLLOWERS,
  DEMO_FOLLOWING,
  DEMO_POSTS,
  DEMO_PROFILE
} from "./demoProfile";
import { PROFILE_I18N } from "./i18n";
import type { Language, ProfilePost, ThemeMode, UserProfile } from "./types";
import { ProfileCover } from "./components/ProfileCover";
import { ProfileAvatar } from "./components/ProfileAvatar";
import { ProfileHeader } from "./components/ProfileHeader";
import { ProfileStats } from "./components/ProfileStats";
import { ProfileActions } from "./components/ProfileActions";
import { IdentityTiles } from "./components/IdentityTiles";
import { AboutBlock } from "./components/AboutBlock";
import { InterestTags } from "./components/InterestTags";
import { EditProfileSheet } from "./components/EditProfileSheet";
import { FollowersModal } from "./components/FollowersModal";
import { ProfilePosts } from "./components/ProfilePosts";

export function ProfilePage() {
  const [lang, setLang] = useState<Language>("ar");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [viewMode, setViewMode] = useState<"owner" | "visitor">("owner");
  const [profile, setProfile] = useState<UserProfile>(() => ({ ...DEMO_PROFILE }));
  const [posts, setPosts] = useState<ProfilePost[]>(() => DEMO_POSTS.map((p) => ({ ...p })));
  const [simulateEmpty, setSimulateEmpty] = useState(false);

  // Visitor interaction states
  const [isFollowingProfile, setIsFollowingProfile] = useState(false);
  const [connectSent, setConnectSent] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [isReported, setIsReported] = useState(false);

  // Modals / Toasts
  const [editOpen, setEditOpen] = useState(false);
  const [followModal, setFollowModal] = useState<"followers" | "following" | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const copy = PROFILE_I18N[lang];
  const isOwner = viewMode === "owner";

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = copy.dir;
  }, [lang, copy.dir]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const activeProfile = useMemo<UserProfile>(() => {
    if (!simulateEmpty) return profile;
    return {
      ...profile,
      major: "",
      university: "",
      bio: "",
      coverUrl: undefined
    };
  }, [profile, simulateEmpty]);

  const { text: bioText, tags: interestTags } = useMemo(
    () => splitBio(activeProfile.bio),
    [activeProfile.bio]
  );

  const visitorShowAbout = Boolean(bioText.trim());
  const visitorShowInterests = interestTags.length > 0;
  const spanAboutFull = !isOwner && !visitorShowInterests;
  const spanInterestsFull = !isOwner && !visitorShowAbout;

  const displayedFollowersCount =
    activeProfile.stats.followers + (isFollowingProfile ? 1 : 0);

  const handleToggleCoverPreview = () => {
    setSimulateEmpty(false);
    setProfile((prev) => ({
      ...prev,
      coverUrl: prev.coverUrl ? undefined : DEMO_CUSTOM_COVER_SVG
    }));
  };

  const handleSaveProfile = (updated: Partial<UserProfile>) => {
    setSimulateEmpty(false);
    setProfile((prev) => ({
      ...prev,
      ...updated
    }));
    setEditOpen(false);
    showToast(copy.savedToast);
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // Safe fallback in sandboxed previews
    }
    showToast(copy.linkCopied);
  };

  const handleTogglePostLike = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const nextLiked = !post.liked;
        return {
          ...post,
          liked: nextLiked,
          likes: post.likes + (nextLiked ? 1 : -1)
        };
      })
    );
  };

  const handleTogglePostSave = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) => (post.id === postId ? { ...post, saved: !post.saved } : post))
    );
  };

  return (
    <div
      dir={copy.dir}
      className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] pb-14 transition-colors duration-200"
    >
      {/* Preview Toolbar (Top of preview as requested) */}
      <div className="border-b border-[var(--border-card)] bg-[var(--bg-card)]/95 backdrop-blur-md">
        <div className="max-w-[1000px] mx-auto px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Brand mark */}
            <div className="flex items-center gap-2 pe-1">
              <span className="w-8 h-8 rounded-lg bg-[#050A2E] border border-[#D4AE74]/70 text-[#D4AE74] font-extrabold text-sm flex items-center justify-center shrink-0">
                7S
              </span>
              <span className="font-extrabold text-[15px] tracking-tight whitespace-nowrap">
                7SALAH
              </span>
            </div>

            {/* Owner / Visitor Segmented Switch */}
            <div
              role="group"
              aria-label={copy.previewBarLabel}
              className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)]"
            >
              <button
                type="button"
                onClick={() => setViewMode("owner")}
                aria-pressed={isOwner}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  isOwner
                    ? "bg-[#050A2E] text-[#F7EEDD] dark:bg-[#D4AE74] dark:text-[#050A2E]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <User className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.viewAsOwner}</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("visitor")}
                aria-pressed={!isOwner}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  !isOwner
                    ? "bg-[#050A2E] text-[#F7EEDD] dark:bg-[#D4AE74] dark:text-[#050A2E]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.viewAsVisitor}</span>
              </button>
            </div>
          </div>

          {/* State & Theme Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setProfile((p) => ({ ...p, isVerified: !p.isVerified }))
              }
              aria-pressed={profile.isVerified}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                profile.isVerified
                  ? "bg-[var(--tag-bg)] border-[var(--tag-border)] text-[var(--tag-text)]"
                  : "bg-[var(--bg-card)] border-[var(--border-card)] text-[var(--text-secondary)]"
              }`}
            >
              <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.verifiedToggle}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setProfile((p) => ({ ...p, isProfessor: !p.isProfessor }))
              }
              aria-pressed={profile.isProfessor}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                profile.isProfessor
                  ? "bg-[var(--tag-bg)] border-[var(--tag-border)] text-[var(--tag-text)]"
                  : "bg-[var(--bg-card)] border-[var(--border-card)] text-[var(--text-secondary)]"
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.professorToggle}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleCoverPreview}
              aria-pressed={Boolean(activeProfile.coverUrl)}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                activeProfile.coverUrl
                  ? "bg-[var(--tag-bg)] border-[var(--tag-border)] text-[var(--tag-text)]"
                  : "bg-[var(--bg-card)] border-[var(--border-card)] text-[var(--text-secondary)]"
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.customCoverToggle}</span>
            </button>

            <button
              type="button"
              onClick={() => setSimulateEmpty((v) => !v)}
              aria-pressed={simulateEmpty}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                simulateEmpty
                  ? "bg-[var(--tag-bg)] border-[var(--tag-border)] text-[var(--tag-text)]"
                  : "bg-[var(--bg-card)] border-[var(--border-card)] text-[var(--text-secondary)]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.emptyStateToggle}</span>
            </button>

            {/* Theme Switch */}
            <button
              type="button"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              aria-label={theme === "dark" ? copy.lightMode : copy.darkMode}
              title={theme === "dark" ? copy.lightMode : copy.darkMode}
              className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {theme === "dark" ? (
                <Sun className="w-3.5 h-3.5 text-[#D4AE74]" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#0E1546]" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {theme === "dark" ? copy.lightMode : copy.darkMode}
              </span>
            </button>

            {/* Language Readiness Switch */}
            <div className="inline-flex rounded-lg border border-[var(--border-card)] overflow-hidden">
              {(["ar", "en", "fr"] as Language[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`min-h-[36px] px-2 text-xs font-bold uppercase cursor-pointer transition-colors ${
                    lang === code
                      ? "bg-[#050A2E] text-[#D4AE74] dark:bg-[#D4AE74] dark:text-[#050A2E]"
                      : "bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Centered Profile Shell (max-w 1000px on desktop, full width on mobile) */}
      <main className="max-w-[1000px] mx-auto px-0 sm:px-4 sm:pt-5">
        {/* Hero Profile Card */}
        <article className="bg-[var(--bg-card)] sm:border sm:border-[var(--border-card)] sm:rounded-[18px] shadow-[var(--card-shadow)] overflow-hidden">
          <ProfileCover
            coverUrl={activeProfile.coverUrl}
            userName={activeProfile.name}
            isOwner={isOwner}
            editLabel={copy.uploadCover}
            onEditCover={() => setEditOpen(true)}
          />

          <ProfileAvatar
            name={activeProfile.name}
            avatarUrl={activeProfile.avatarUrl}
            avatarEmoji={activeProfile.avatarEmoji}
            isOwner={isOwner}
            editAvatarLabel={copy.uploadAvatar}
            onEditAvatar={() => setEditOpen(true)}
          />

          <ProfileHeader
            name={activeProfile.name}
            username={activeProfile.username}
            researcherUid={activeProfile.researcherUid}
            major={activeProfile.major}
            level={activeProfile.level}
            isVerified={activeProfile.isVerified}
            isProfessor={activeProfile.isProfessor}
            copy={copy}
            onCopyUid={() => showToast(copy.uidCopied)}
          />

          <ProfileStats
            posts={posts.length}
            followers={displayedFollowersCount}
            following={activeProfile.stats.following}
            copy={copy}
            onPostsClick={() => {
              document
                .getElementById("profile-posts-section")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
            onFollowersClick={() => setFollowModal("followers")}
            onFollowingClick={() => setFollowModal("following")}
          />

          <ProfileActions
            isOwner={isOwner}
            isFollowing={isFollowingProfile}
            connectSent={connectSent}
            isBlocked={isBlocked}
            isReported={isReported}
            copy={copy}
            onEdit={() => setEditOpen(true)}
            onShare={handleShare}
            onToggleFollow={() => setIsFollowingProfile((v) => !v)}
            onMessage={() => showToast(copy.actionFeedbackMessage)}
            onConnectRequest={() => setConnectSent((v) => !v)}
            onVideoCall={() => showToast(copy.actionFeedbackVideo)}
            onVoiceCall={() => showToast(copy.actionFeedbackVoice)}
            onToggleBlock={() => {
              setIsBlocked((prev) => {
                const next = !prev;
                showToast(next ? copy.actionFeedbackBlock : copy.actionFeedbackUnblock);
                return next;
              });
            }}
            onToggleReport={() => {
              setIsReported((prev) => {
                const next = !prev;
                if (next) showToast(copy.actionFeedbackReport);
                return next;
              });
            }}
          />
        </article>

        {/* Body Sections: Identity (full width), About & Interests (2 cols >=900px), Posts */}
        <div className="px-3 sm:px-0 mt-4 sm:mt-5 grid grid-cols-1 min-[900px]:grid-cols-2 gap-4 sm:gap-5">
          <IdentityTiles
            level={activeProfile.level}
            major={activeProfile.major}
            university={activeProfile.university}
            isOwner={isOwner}
            copy={copy}
            onEditClick={() => setEditOpen(true)}
          />

          <AboutBlock
            text={bioText}
            isOwner={isOwner}
            spanFullWidth={spanAboutFull}
            copy={copy}
            onEditClick={() => setEditOpen(true)}
          />

          <InterestTags
            tags={interestTags}
            isOwner={isOwner}
            spanFullWidth={spanInterestsFull}
            copy={copy}
            onEditClick={() => setEditOpen(true)}
          />

          <ProfilePosts
            posts={posts}
            copy={copy}
            onToggleLike={handleTogglePostLike}
            onToggleSave={handleTogglePostSave}
          />
        </div>
      </main>

      {/* Edit Profile Sheet */}
      <EditProfileSheet
        open={editOpen}
        profile={activeProfile}
        copy={copy}
        onClose={() => setEditOpen(false)}
        onSave={handleSaveProfile}
      />

      {/* Followers / Following Modal */}
      <FollowersModal
        open={followModal !== null}
        mode={followModal || "followers"}
        people={followModal === "following" ? DEMO_FOLLOWING : DEMO_FOLLOWERS}
        copy={copy}
        onClose={() => setFollowModal(null)}
      />

      {/* Floating Feedback Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 inset-x-4 sm:inset-x-auto sm:start-1/2 sm:-translate-x-1/2 rtl:sm:translate-x-1/2 z-50 max-w-md mx-auto px-4 py-3 rounded-2xl bg-[#050A2E] text-[#F7EEDD] border border-[#D4AE74] shadow-xl text-sm font-bold text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
