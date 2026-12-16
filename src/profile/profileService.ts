import type { User } from "firebase/auth";
import campusCoverDefault from "../assets/images/university_campus_cover_1796661331595.jpg";
import { getFreshIdToken } from "../lib/firebase";
import {
  awardClientDailyXp,
  computeInfluentialVerifiedStatus,
  getClientXpSummary,
  hasRecordedPostView,
  markPostViewRecorded,
  MAX_DAILY_XP
} from "../lib/scholarIntegrity";
import {
  API_BASE,
  ApiHttpError,
  fetchJsonWithTimeout,
  hasConfiguredApiBackend,
  isStaticHostingEnv,
  resolveApiUrl
} from "../lib/swrFetch";
import type { HistoryEntry } from "../research/types";
import { splitBio } from "./bioUtils";
import { PROFILE_I18N } from "./i18n";
import type {
  AcademicInstitution,
  ConnectionsBundle,
  FollowPerson,
  Language,
  PostKind,
  ProfileAchievement,
  ProfilePost,
  UserProfile
} from "./types";

const PROFILE_STORAGE_PREFIX = "7s_profile_v2_";
const PEER_ID_KEY = "7s_peer_id";
const SAVED_POSTS_PREFIX = "7s_saved_posts_";

export const DEFAULT_CAMPUS_COVER_URL = campusCoverDefault;

async function requireFirebaseAuthHeaders(): Promise<Record<string, string>> {
  const token = await getFreshIdToken();
  if (!token) throw new Error("يجب تسجيل الدخول لتنفيذ هذا الإجراء.");
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

let institutionsCache: AcademicInstitution[] | null = null;
let institutionsPromise: Promise<AcademicInstitution[]> | null = null;

export function getOrCreatePeerId(user: User | null): string {
  if (user?.uid) return user.uid;
  if (typeof window === "undefined") return "guest_scholar";
  try {
    const existing = window.localStorage.getItem(PEER_ID_KEY);
    if (existing && existing.trim()) return existing.trim();
    const randomPart =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 12)
        : Math.random().toString(36).slice(2, 12);
    const created = `peer_${randomPart}`;
    window.localStorage.setItem(PEER_ID_KEY, created);
    return created;
  } catch {
    return "guest_scholar";
  }
}

export function deriveResearcherUid(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash + id.charCodeAt(i)) | 0;
  }
  const hex = Math.abs(hash).toString(16).toUpperCase().padStart(6, "0").slice(0, 6);
  const year = new Date().getFullYear();
  return `7S-${year}-${hex}`;
}

export function deriveUsername(user: User | null, id: string, stored?: string): string {
  const clean = (val: string) =>
    val
      .toLowerCase()
      .replace(/^@+/, "")
      .replace(/[^a-z0-9_.-]/g, "")
      .slice(0, 28);

  if (stored && clean(stored)) return clean(stored);
  if (user?.email) {
    const localPart = clean(user.email.split("@")[0] || "");
    if (localPart.length >= 2) return localPart;
  }
  if (user?.displayName) {
    const slug = clean(user.displayName.replace(/\s+/g, "_"));
    if (slug.length >= 2) return slug;
  }
  return `scholar_${clean(id).slice(-6) || "user"}`;
}

export function readStoredProfile(id: string): Partial<UserProfile> | null {
  if (typeof window === "undefined" || !id) return null;
  try {
    const raw = window.localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function writeStoredProfile(profile: UserProfile): void {
  if (typeof window === "undefined" || !profile.id) return;
  try {
    window.localStorage.setItem(`${PROFILE_STORAGE_PREFIX}${profile.id}`, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function getSavedPostIds(actorId: string): Set<string> {
  if (typeof window === "undefined" || !actorId) return new Set();
  try {
    const raw = window.localStorage.getItem(`${SAVED_POSTS_PREFIX}${actorId}`);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

export function toggleSavedPostId(actorId: string, postId: string): Set<string> {
  const next = getSavedPostIds(actorId);
  if (next.has(postId)) next.delete(postId);
  else next.add(postId);
  if (typeof window !== "undefined" && actorId) {
    try {
      window.localStorage.setItem(`${SAVED_POSTS_PREFIX}${actorId}`, JSON.stringify([...next]));
    } catch {}
  }
  return next;
}

export function buildImmediateOwnerProfile(user: User | null, lang: Language): UserProfile {
  const id = getOrCreatePeerId(user);
  const stored = readStoredProfile(id);
  const copy = PROFILE_I18N[lang];
  const fallbackName =
    stored?.name ||
    user?.displayName ||
    (user?.email ? user.email.split("@")[0] : "") ||
    copy.guestNameFallback;

  return {
    id,
    name: fallbackName,
    username: deriveUsername(user, id, stored?.username),
    researcherUid: stored?.researcherUid || deriveResearcherUid(id),
    avatarUrl: stored?.avatarUrl || user?.photoURL || undefined,
    avatarEmoji: stored?.avatarEmoji || undefined,
    coverUrl: stored?.coverUrl || undefined,
    major: stored?.major || "",
    researchField: stored?.researchField || "",
    level: stored?.level || "",
    university: stored?.university || "",
    institutionId: stored?.institutionId ?? null,
    institutionSlug: stored?.institutionSlug || "",
    faculty: stored?.faculty || "",
    academicTitle: stored?.academicTitle || "",
    bio: stored?.bio || "",
    // Privileged institution status is populated only from the authenticated server response.
    accountType: "student",
    institutionCategory: undefined,
    institutionVerified: false,
    isVerified: Boolean(stored?.isVerified ?? user?.emailVerified),
    isProfessor: Boolean(stored?.isProfessor),
    isInfluentialVerified: Boolean(stored?.isInfluentialVerified),
    xp: typeof stored?.xp === "number" ? stored.xp : getClientXpSummary().totalXp,
    dailyXp: typeof stored?.dailyXp === "number" ? stored.dailyXp : getClientXpSummary().dailyXp,
    dailyLimit: typeof stored?.dailyLimit === "number" ? stored.dailyLimit : MAX_DAILY_XP,
    isGuest: !user,
    stats: {
      posts: stored?.stats?.posts || 0,
      followers: stored?.stats?.followers || 0,
      following: stored?.stats?.following || 0
    }
  };
}

export async function fetchInstitutionsCatalog(): Promise<AcademicInstitution[]> {
  if (institutionsCache) return institutionsCache;
  if (!institutionsPromise) {
    institutionsPromise = (async () => {
      if (hasConfiguredApiBackend()) {
        try {
          const res = await fetchJsonWithTimeout<{ institutions?: AcademicInstitution[] }>(
            "/api/institutions",
            undefined,
            3500
          );
          if (Array.isArray(res.institutions) && res.institutions.length > 0) {
            institutionsCache = res.institutions;
            return institutionsCache;
          }
        } catch {
          // Fallback to bundled static dataset (works offline & on GitHub Pages)
        }
      }

      try {
        const base = import.meta.env.BASE_URL || "/";
        const normalizedBase = base.endsWith("/") ? base : `${base}/`;
        const fallbackRes = await fetchJsonWithTimeout<AcademicInstitution[]>(
          `${normalizedBase}data/algerian-institutions.json`
        );
        institutionsCache = Array.isArray(fallbackRes)
          ? fallbackRes.map((item, idx) => ({ ...item, id: item.id || idx + 1 }))
          : [];
        return institutionsCache;
      } catch {
        institutionsPromise = null;
        return [];
      }
    })();
  }
  return institutionsPromise;
}

export function formatRelativeTime(createdAt: number, lang: Language): string {
  const copy = PROFILE_I18N[lang];
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAt) / 1000));
  if (diffSec < 60) return copy.relativeJustNow;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return copy.relativeMinutesAgo.replace("{n}", String(diffMin));
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return copy.relativeHoursAgo.replace("{n}", String(diffHr));
  const diffDays = Math.floor(diffHr / 24);
  return copy.relativeDaysAgo.replace("{n}", String(diffDays));
}

interface RawServerPost {
  id: string;
  userId: string;
  authorName: string;
  authorHandle: string;
  authorField?: string;
  authorUniversity?: string;
  authorAvatar?: string;
  authorAvatarUrl?: string;
  authorVerified?: boolean;
  isInfluentialVerified?: boolean;
  kind?: PostKind;
  field?: string;
  title?: string;
  body?: string;
  doi?: string;
  videoUrl?: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
  views?: number;
  pinned?: boolean;
  likes?: string[];
  comments?: Array<{
    id: string;
    userId: string;
    authorName: string;
    authorHandle: string;
    body: string;
    createdAt: number;
  }>;
  createdAt?: number;
}

export function mapServerPost(
  raw: RawServerPost,
  viewerId: string,
  lang: Language,
  savedSet: Set<string>,
  authorAvatarUrl?: string,
  authorVerified?: boolean,
  isInfluentialVerified?: boolean
): ProfilePost {
  const likeIds = Array.isArray(raw.likes) ? raw.likes : [];
  const commentItems = Array.isArray(raw.comments) ? raw.comments : [];
  const createdAt = Number(raw.createdAt) || Date.now();
  return {
    id: raw.id,
    userId: raw.userId,
    authorName: raw.authorName || PROFILE_I18N[lang].guestNameFallback,
    authorHandle: raw.authorHandle || "scholar",
    authorUniversity: raw.authorUniversity || "",
    authorAvatar: raw.authorAvatar || undefined,
    authorAvatarUrl: authorAvatarUrl || raw.authorAvatarUrl,
    authorVerified: Boolean(authorVerified ?? raw.authorVerified),
    isInfluentialVerified: Boolean(isInfluentialVerified ?? raw.isInfluentialVerified),
    kind: raw.kind || "post",
    title: raw.title || "",
    excerpt: raw.body || "",
    subject: raw.field || raw.authorField || "",
    doi: raw.doi,
    videoUrl: raw.videoUrl,
    mediaUrl: raw.mediaUrl,
    mediaType: raw.mediaType,
    views: Number(raw.views) || 0,
    pinned: Boolean(raw.pinned),
    createdAt,
    publishedAt: formatRelativeTime(createdAt, lang),
    likes: likeIds.length,
    likeUserIds: likeIds,
    comments: commentItems.length,
    commentItems,
    liked: likeIds.includes(viewerId),
    saved: savedSet.has(raw.id)
  };
}

export async function fetchOwnerRemoteUpdates(
  user: User | null,
  currentProfile: UserProfile,
  lang: Language
): Promise<{
  profile: UserProfile;
  posts: ProfilePost[];
  connections: ConnectionsBundle;
  directoryPeers: FollowPerson[];
}> {
  const viewerId = currentProfile.id;
  const savedSet = getSavedPostIds(viewerId);

  const sqlTask = (async () => {
    if (!user) return null;
    const token = await getFreshIdToken();
    if (!token) return null;
    return fetchJsonWithTimeout<{
      user?: { displayName?: string; email?: string; isVerifiedScholar?: boolean };
      profile?: {
        name?: string;
        field?: string;
        university?: string;
        institutionId?: number | null;
        faculty?: string;
        academicLevel?: string;
        academicTitle?: string;
        bio?: string;
      };
      memory?: {
        field?: string;
        university?: string;
        institutionId?: number | null;
        faculty?: string;
        academicLevel?: string;
      };
    }>("/api/sql/me", {
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => null);
  })();

  const dirSelfTask = fetchJsonWithTimeout<{ profile?: Record<string, any> }>(
    `/api/directory/${encodeURIComponent(viewerId)}`
  ).catch(() => null);

  const feedTask = fetchJsonWithTimeout<{ posts?: RawServerPost[] }>("/api/community/feed").catch(
    () => ({ posts: [] })
  );

  const connTask = (async () => {
    const token = user ? await getFreshIdToken() : null;
    if (!token) return { connections: [], incoming: [], outgoing: [], accepted: [] };
    return fetchJsonWithTimeout<ConnectionsBundle>(
      "/api/connections",
      { headers: { Authorization: `Bearer ${token}` } }
    );
  })().catch(() => ({ connections: [], incoming: [], outgoing: [], accepted: [] }));

  const directoryTask = fetchJsonWithTimeout<{ profiles?: Array<Record<string, any>> }>(
    "/api/directory"
  ).catch(() => ({ profiles: [] }));

  const [sqlRes, dirSelfRes, feedRes, connRes, dirAllRes] = await Promise.all([
    sqlTask,
    dirSelfTask,
    feedTask,
    connTask,
    directoryTask
  ]);

  const sqlProf = sqlRes?.profile;
  const sqlMem = sqlRes?.memory;
  const dirSelf = dirSelfRes?.profile;

  const merged: UserProfile = {
    ...currentProfile,
    name: sqlProf?.name || dirSelf?.name || currentProfile.name,
    username: dirSelf?.username || currentProfile.username,
    major: sqlProf?.field || sqlMem?.field || dirSelf?.field || currentProfile.major,
    researchField:
      dirSelf?.researchField || currentProfile.researchField || sqlProf?.academicTitle || "",
    level:
      sqlProf?.academicLevel ||
      sqlMem?.academicLevel ||
      dirSelf?.level ||
      currentProfile.level,
    university:
      sqlProf?.university ||
      sqlMem?.university ||
      dirSelf?.university ||
      currentProfile.university,
    institutionId:
      sqlProf?.institutionId ??
      sqlMem?.institutionId ??
      dirSelf?.institutionId ??
      currentProfile.institutionId ??
      null,
    institutionSlug: dirSelf?.institutionSlug || currentProfile.institutionSlug || "",
    faculty: sqlProf?.faculty || sqlMem?.faculty || dirSelf?.faculty || currentProfile.faculty || "",
    academicTitle:
      sqlProf?.academicTitle || dirSelf?.academicTitle || currentProfile.academicTitle || "",
    bio: sqlProf?.bio || dirSelf?.bio || currentProfile.bio || "",
    avatarUrl: currentProfile.avatarUrl || dirSelf?.avatarUrl || user?.photoURL || undefined,
    coverUrl: currentProfile.coverUrl || dirSelf?.coverUrl || undefined,
    accountType: dirSelf?.accountType === "institution" ? "institution" : currentProfile.accountType || "student",
    institutionCategory:
      typeof dirSelf?.institutionCategory === "string"
        ? dirSelf.institutionCategory
        : currentProfile.institutionCategory,
    institutionVerified: Boolean(dirSelf?.institutionVerified ?? currentProfile.institutionVerified),
    isVerified: Boolean(
      user?.emailVerified || sqlRes?.user?.isVerifiedScholar || dirSelf?.verified || currentProfile.isVerified
    ),
    isProfessor: Boolean(
      dirSelf?.isProfessor ||
        currentProfile.isProfessor ||
        /professor|professeur|أستاذ/i.test(
          `${sqlProf?.academicLevel || ""} ${sqlProf?.academicTitle || ""}`
        )
    ),
    isInfluentialVerified:
      typeof dirSelf?.isInfluentialVerified === "boolean"
        ? dirSelf.isInfluentialVerified
        : computeInfluentialVerifiedStatus({
            verified: Boolean(
              user?.emailVerified ||
                sqlRes?.user?.isVerifiedScholar ||
                dirSelf?.verified ||
                currentProfile.isVerified
            ),
            influentialVerified: dirSelf?.influentialVerified,
            xp: typeof dirSelf?.xp === "number" ? dirSelf.xp : currentProfile.xp
          }),
    xp: typeof dirSelf?.xp === "number" ? dirSelf.xp : currentProfile.xp,
    dailyXp: typeof dirSelf?.dailyXp === "number" ? dirSelf.dailyXp : currentProfile.dailyXp,
    dailyLimit: typeof dirSelf?.dailyLimit === "number" ? dirSelf.dailyLimit : MAX_DAILY_XP,
    isGuest: !user
  };

  const allFeed = Array.isArray(feedRes.posts) ? feedRes.posts : [];
  const minePosts = allFeed
    .filter(
      (p) =>
        p.userId === merged.id ||
        (merged.username && p.authorHandle?.toLowerCase() === merged.username.toLowerCase())
    )
    .map((p) =>
      mapServerPost(
        p,
        viewerId,
        lang,
        savedSet,
        merged.avatarUrl,
        merged.isVerified,
        merged.isInfluentialVerified
      )
    )
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt);

  const followersCount =
    (connRes.accepted?.length || 0) + (connRes.incoming?.length || 0);
  const followingCount =
    (connRes.accepted?.length || 0) + (connRes.outgoing?.length || 0);

  merged.stats = {
    posts: minePosts.length,
    followers: followersCount,
    following: followingCount
  };

  writeStoredProfile(merged);

  const connectedPeerIds = new Set<string>();
  for (const c of [...(connRes.accepted || []), ...(connRes.outgoing || [])]) {
    if (c.fromId && c.fromId !== viewerId) connectedPeerIds.add(c.fromId);
    if (c.toId && c.toId !== viewerId) connectedPeerIds.add(c.toId);
  }

  const directoryPeers: FollowPerson[] = (dirAllRes.profiles || [])
    .filter((p) => p.id && p.id !== merged.id)
    .map((p) => ({
      id: String(p.id),
      name: String(p.name || ""),
      username: String(p.username || ""),
      major: String(p.field || ""),
      level: String(p.level || ""),
      university: String(p.university || ""),
      avatarUrl: p.avatarUrl || undefined,
      avatarEmoji: p.avatar || undefined,
      accountType: p.accountType === "institution" ? "institution" : "student",
      institutionCategory: typeof p.institutionCategory === "string" ? p.institutionCategory : undefined,
      institutionVerified: Boolean(p.institutionVerified),
      isVerified: Boolean(p.verified),
      isProfessor: Boolean(p.isProfessor),
      isInfluentialVerified: Boolean(p.isInfluentialVerified),
      xp: typeof p.xp === "number" ? p.xp : undefined,
      isFollowing: connectedPeerIds.has(String(p.id)),
      online: Boolean(p.online)
    }));

  return {
    profile: merged,
    posts: minePosts,
    connections: connRes,
    directoryPeers
  };
}

export async function fetchVisitorProfileBundle(
  handleOrId: string,
  viewerId: string,
  lang: Language
): Promise<{
  notFound: boolean;
  profile: UserProfile | null;
  posts: ProfilePost[];
  connections: ConnectionsBundle;
  directoryPeers: FollowPerson[];
}> {
  const savedSet = getSavedPostIds(viewerId);
  let target: Record<string, any> | null = null;
  try {
    // The API returns daily progress only when this verified token belongs to the profile owner.
    const token = await getFreshIdToken().catch(() => null);
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetchJsonWithTimeout<{ profile?: Record<string, any> }>(
      `/api/directory/${encodeURIComponent(handleOrId)}`,
      { headers }
    );
    target = res.profile || null;
  } catch {
    target = null;
  }

  if (!target) {
    return {
      notFound: true,
      profile: null,
      posts: [],
      connections: { connections: [], incoming: [], outgoing: [], accepted: [] },
      directoryPeers: []
    };
  }

  const targetId = String(target.id);
  const [feedRes, connRes, dirAllRes] = await Promise.all([
    fetchJsonWithTimeout<{ posts?: RawServerPost[] }>("/api/community/feed").catch(() => ({
      posts: []
    })),
    targetId === viewerId
      ? (async () => {
          const token = await getFreshIdToken();
          return token
            ? fetchJsonWithTimeout<ConnectionsBundle>("/api/connections", {
                headers: { Authorization: `Bearer ${token}` }
              })
            : { connections: [], incoming: [], outgoing: [], accepted: [] };
        })().catch(() => ({ connections: [], incoming: [], outgoing: [], accepted: [] }))
      : Promise.resolve({ connections: [], incoming: [], outgoing: [], accepted: [] }),
    fetchJsonWithTimeout<{ profiles?: Array<Record<string, any>> }>("/api/directory").catch(
      () => ({ profiles: [] })
    )
  ]);

  const targetProfile: UserProfile = {
    id: targetId,
    name: String(target.name || PROFILE_I18N[lang].guestNameFallback),
    username: String(target.username || "scholar"),
    researcherUid: deriveResearcherUid(targetId),
    avatarUrl: target.avatarUrl || undefined,
    avatarEmoji: target.avatar || undefined,
    coverUrl: target.coverUrl || undefined,
    major: String(target.field || ""),
    researchField: String(target.researchField || target.academicTitle || ""),
    level: String(target.level || ""),
    university: String(target.university || ""),
    institutionId: target.institutionId ?? null,
    institutionSlug: String(target.institutionSlug || ""),
    faculty: String(target.faculty || ""),
    academicTitle: String(target.academicTitle || ""),
    bio: String(target.bio || ""),
    accountType: target.accountType === "institution" ? "institution" : "student",
    institutionCategory:
      typeof target.institutionCategory === "string" ? target.institutionCategory : undefined,
    institutionVerified: Boolean(target.institutionVerified),
    isVerified: Boolean(target.verified),
    isProfessor: Boolean(target.isProfessor),
    isInfluentialVerified:
      typeof target.isInfluentialVerified === "boolean"
        ? target.isInfluentialVerified
        : computeInfluentialVerifiedStatus({
            verified: Boolean(target.verified),
            influentialVerified: target.influentialVerified,
            xp: typeof target.xp === "number" ? target.xp : 0
          }),
    xp: typeof target.xp === "number" ? target.xp : 0,
    dailyXp: typeof target.dailyXp === "number" ? target.dailyXp : 0,
    dailyLimit: typeof target.dailyLimit === "number" ? target.dailyLimit : MAX_DAILY_XP,
    isGuest: false,
    stats: {
      posts: 0,
      followers: (connRes.accepted?.length || 0) + (connRes.incoming?.length || 0),
      following: (connRes.accepted?.length || 0) + (connRes.outgoing?.length || 0)
    }
  };

  const posts = (feedRes.posts || [])
    .filter(
      (p) =>
        p.userId === targetId ||
        (targetProfile.username &&
          p.authorHandle?.toLowerCase() === targetProfile.username.toLowerCase())
    )
    .map((p) =>
      mapServerPost(
        p,
        viewerId,
        lang,
        savedSet,
        targetProfile.avatarUrl,
        targetProfile.isVerified,
        targetProfile.isInfluentialVerified
      )
    )
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt);

  targetProfile.stats.posts = posts.length;

  const directoryPeers: FollowPerson[] = (dirAllRes.profiles || [])
    .filter((p) => p.id && p.id !== targetId)
    .map((p) => ({
      id: String(p.id),
      name: String(p.name || ""),
      username: String(p.username || ""),
      major: String(p.field || ""),
      level: String(p.level || ""),
      university: String(p.university || ""),
      avatarUrl: p.avatarUrl || undefined,
      avatarEmoji: p.avatar || undefined,
      accountType: p.accountType === "institution" ? "institution" : "student",
      institutionCategory: typeof p.institutionCategory === "string" ? p.institutionCategory : undefined,
      institutionVerified: Boolean(p.institutionVerified),
      isVerified: Boolean(p.verified),
      isProfessor: Boolean(p.isProfessor),
      isInfluentialVerified: Boolean(p.isInfluentialVerified),
      xp: typeof p.xp === "number" ? p.xp : undefined,
      online: Boolean(p.online)
    }));

  return {
    notFound: false,
    profile: targetProfile,
    posts,
    connections: connRes,
    directoryPeers
  };
}

export async function saveRealProfile(
  user: User | null,
  profile: UserProfile
): Promise<{ syncedToServer: boolean }> {
  writeStoredProfile(profile);

  let dirOk = false;
  let sqlOk = !user;

  const token = user ? await getFreshIdToken().catch(() => null) : null;

  try {
    const dirHeaders: Record<string, string> = { "Content-Type": "application/json" };
    if (token) dirHeaders.Authorization = `Bearer ${token}`;
    await fetchJsonWithTimeout("/api/directory/upsert", {
      method: "POST",
      headers: dirHeaders,
      body: JSON.stringify({
        id: profile.id,
        username: profile.username,
        name: profile.name,
        field: profile.major,
        researchField: profile.researchField,
        university: profile.university,
        institutionId: profile.institutionId ?? null,
        institutionSlug: profile.institutionSlug || "",
        faculty: profile.faculty || "",
        level: profile.level,
        academicTitle: profile.researchField || profile.academicTitle || "",
        bio: profile.bio,
        avatar: profile.avatarEmoji || "🎓",
        avatarUrl: profile.avatarUrl ?? null,
        coverUrl: profile.coverUrl ?? null
      })
    });
    dirOk = true;
  } catch {
    dirOk = false;
  }

  if (user) {
    try {
      const token = await getFreshIdToken();
      if (token) {
        await fetchJsonWithTimeout("/api/sql/profile", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            name: profile.name,
            field: profile.major,
            university: profile.university,
            institutionId: profile.institutionId ?? undefined,
            faculty: profile.faculty || "",
            academicLevel: profile.level,
            academicTitle: profile.researchField || profile.academicTitle || "",
            bio: profile.bio
          })
        });
        sqlOk = true;
      }
    } catch {
      sqlOk = false;
    }
  }

  if (profile.institutionSlug) {
    try {
      await fetchJsonWithTimeout(
        `/api/institutions/${encodeURIComponent(profile.institutionSlug)}/join`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            memberKey: profile.id,
            displayName: profile.name,
            handle: profile.username,
            faculty: profile.faculty || "",
            level: profile.level || ""
          })
        }
      );
    } catch {
      // Non-fatal
    }
  }

  return { syncedToServer: dirOk && sqlOk };
}

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_UPLOAD_BYTES = 22 * 1024 * 1024;
export const DEFAULT_IMAGE_MAX_DIMENSION = 1600;
export const DEFAULT_IMAGE_QUALITY = 0.78;

export function getImageSizeLimitError(lang: Language): string {
  if (lang === "ar") {
    return "حجم الصورة يتجاوز الحد الأقصى المسموح (5 ميجابايت قبل الضغط). يرجى اختيار صورة أصغر.";
  }
  if (lang === "fr") {
    return "L'image dépasse la taille maximale autorisée (5 Mo avant compression). Veuillez choisir un fichier plus léger.";
  }
  return "Image exceeds the 5 MB maximum limit before compression. Please choose a smaller file.";
}

export function formatFileSize(bytes: number, lang: Language = "ar"): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return lang === "ar" ? "0 ك.ب" : lang === "fr" ? "0 Ko" : "0 KB";
  }
  if (bytes < 1024 * 1024) {
    const kb = Math.max(1, Math.round(bytes / 1024));
    return lang === "ar" ? `${kb} ك.ب` : lang === "fr" ? `${kb} Ko` : `${kb} KB`;
  }
  const mb = (bytes / (1024 * 1024)).toFixed(2);
  return lang === "ar" ? `${mb} م.ب` : lang === "fr" ? `${mb} Mo` : `${mb} MB`;
}

function inferMediaMimeFromName(fileName: string): string {
  const lower = (fileName || "").toLowerCase();
  if (lower.endsWith(".mp4") || lower.endsWith(".m4v")) return "video/mp4";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return "";
}

function createAbortError(): Error {
  try {
    return new DOMException("Operation aborted", "AbortError");
  } catch {
    const err = new Error("Operation aborted");
    err.name = "AbortError";
    return err;
  }
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw createAbortError();
  }
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function replaceFileExtension(fileName: string, ext: string): string {
  const base = (fileName || "image").replace(/\.[a-z0-9]+$/i, "");
  return `${base || "image"}${ext}`;
}

async function decodeImageOriented(
  file: File,
  signal?: AbortSignal
): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  throwIfAborted(signal);
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      if (signal?.aborted) {
        bitmap.close();
        throw createAbortError();
      }
      return {
        source: bitmap,
        width: bitmap.width || 1,
        height: bitmap.height || 1,
        cleanup: () => {
          try {
            bitmap.close();
          } catch {}
        }
      };
    } catch (err: any) {
      if (err?.name === "AbortError") throw err;
      // Fall back to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      const onAbort = () => reject(createAbortError());
      if (signal) {
        if (signal.aborted) {
          reject(createAbortError());
          return;
        }
        signal.addEventListener("abort", onAbort, { once: true });
      }
      el.onload = () => {
        if (signal) signal.removeEventListener("abort", onAbort);
        resolve(el);
      };
      el.onerror = () => {
        if (signal) signal.removeEventListener("abort", onAbort);
        reject(new Error("Image failed to decode"));
      };
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width || 1,
      height: img.naturalHeight || img.height || 1,
      cleanup: () => URL.revokeObjectURL(objectUrl)
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export interface CompressedImageResult {
  file: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
  wasCompressed: boolean;
  width: number;
  height: number;
}

export async function compressImageForUpload(
  file: File,
  options?: {
    maxDimension?: number;
    quality?: number;
    lang?: Language;
    signal?: AbortSignal;
  }
): Promise<CompressedImageResult> {
  const lang = options?.lang ?? "ar";
  const signal = options?.signal;
  throwIfAborted(signal);

  if (!file || file.size <= 0) {
    throw new Error("Could not read media file.");
  }

  const effectiveMime = (file.type || inferMediaMimeFromName(file.name)).toLowerCase();
  if (effectiveMime.startsWith("video/")) {
    return {
      file,
      previewUrl: URL.createObjectURL(file),
      originalBytes: file.size,
      compressedBytes: file.size,
      wasCompressed: false,
      width: 0,
      height: 0
    };
  }

  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error(getImageSizeLimitError(lang));
  }

  // Never compress animated GIFs
  if (effectiveMime === "image/gif") {
    return {
      file,
      previewUrl: URL.createObjectURL(file),
      originalBytes: file.size,
      compressedBytes: file.size,
      wasCompressed: false,
      width: 0,
      height: 0
    };
  }

  const decoded = await decodeImageOriented(file, signal);
  try {
    throwIfAborted(signal);
    const maxDim = Math.min(
      DEFAULT_IMAGE_MAX_DIMENSION,
      Math.max(1, options?.maxDimension ?? DEFAULT_IMAGE_MAX_DIMENSION)
    );
    const longest = Math.max(decoded.width, decoded.height);
    const scale = longest > maxDim ? maxDim / longest : 1;
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas unavailable");
    }
    ctx.drawImage(decoded.source, 0, 0, width, height);

    const quality = Math.min(0.8, Math.max(0.7, options?.quality ?? DEFAULT_IMAGE_QUALITY));
    const preferWebp = effectiveMime === "image/webp" || effectiveMime === "image/png";
    let targetMime = preferWebp ? "image/webp" : "image/jpeg";
    let blob = await canvasToBlobAsync(canvas, targetMime, quality);
    throwIfAborted(signal);

    if (targetMime === "image/webp" && (!blob || blob.type !== "image/webp")) {
      targetMime = "image/jpeg";
      blob = await canvasToBlobAsync(canvas, targetMime, quality);
      throwIfAborted(signal);
    }

    if (!blob || blob.size <= 0) {
      throw new Error("Could not compress image.");
    }

    const useOriginal =
      longest <= maxDim &&
      blob.size >= file.size &&
      (effectiveMime === "image/jpeg" || effectiveMime === "image/webp");

    const finalMime = blob.type || targetMime;
    const ext = finalMime === "image/webp" ? ".webp" : ".jpg";
    const outputFile = useOriginal
      ? file
      : new File([blob], replaceFileExtension(file.name, ext), {
          type: finalMime,
          lastModified: Date.now()
        });

    return {
      file: outputFile,
      previewUrl: URL.createObjectURL(outputFile),
      originalBytes: file.size,
      compressedBytes: outputFile.size,
      wasCompressed: !useOriginal,
      width,
      height
    };
  } finally {
    decoded.cleanup();
  }
}

export async function uploadMomentMedia(
  file: File,
  userId: string,
  signal?: AbortSignal,
  lang: Language = "ar"
): Promise<{ mediaUrl: string; mediaType: "image" | "video" }> {
  throwIfAborted(signal);
  if (!file || file.size <= 0) {
    throw new Error("Could not read media file.");
  }
  const effectiveMime = (file.type || inferMediaMimeFromName(file.name)).toLowerCase();
  const isVideo = effectiveMime.startsWith("video/");
  const maxBytes = isVideo ? MAX_VIDEO_UPLOAD_BYTES : MAX_IMAGE_UPLOAD_BYTES;
  if (file.size > maxBytes) {
    throw new Error(isVideo ? "Video exceeds 22MB limit." : getImageSizeLimitError(lang));
  }

  let dataUrl = await new Promise<string>((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }
    const reader = new FileReader();
    const onAbort = () => {
      try {
        reader.abort();
      } catch {}
      reject(createAbortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    reader.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      if (typeof reader.result === "string" && reader.result.length > 0) {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read media file."));
      }
    };
    reader.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Could not read media file."));
    };
    reader.readAsDataURL(file);
  });

  throwIfAborted(signal);

  if (
    effectiveMime &&
    /^data:(?:application\/octet-stream|);base64,/i.test(dataUrl)
  ) {
    dataUrl = dataUrl.replace(
      /^data:(?:application\/octet-stream|);base64,/i,
      `data:${effectiveMime};base64,`
    );
  }

  if (!API_BASE && isStaticHostingEnv()) {
    throw new ApiHttpError(
      "Media upload requires a connected backend API server (VITE_API_BASE is unset on static host).",
      405,
      "STATIC_NO_API_BASE"
    );
  }

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const timer = window.setTimeout(() => controller.abort(), 45000);
  try {
    const headers = await requireFirebaseAuthHeaders();
    const res = await fetch(resolveApiUrl("/api/community/media"), {
      method: "POST",
      headers,
      body: JSON.stringify({
        userId,
        fileName: file.name,
        mimeType: effectiveMime || file.type,
        dataUrl
      }),
      signal: controller.signal
    });
    const text = await res.text();
    let data: Record<string, unknown> = {};
    const trimmed = text.trim();
    if (trimmed) {
      if (trimmed.startsWith("<")) {
        throw new ApiHttpError(
          `Upload failed (${res.status}) — backend media endpoint unavailable`,
          res.status,
          "STATIC_HTML_RESPONSE",
          true
        );
      }
      try {
        data = JSON.parse(trimmed) as Record<string, unknown>;
      } catch {
        data = {};
      }
    }
    if (!res.ok || !data?.mediaUrl) {
      throw new ApiHttpError(
        String(data?.error || `Upload failed (${res.status})`),
        res.status,
        typeof data?.code === "string" ? data.code : `HTTP_${res.status}`
      );
    }
    return {
      mediaUrl: String(data.mediaUrl),
      mediaType: data.mediaType === "video" ? "video" : "image"
    };
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}

export async function recordPostView(
  postId: string,
  viewerId: string,
  authorId?: string
): Promise<number | null> {
  if (!postId || !viewerId) return null;
  if (authorId && authorId === viewerId) return null;
  if (hasRecordedPostView(viewerId, postId)) return null;
  try {
    const res = await fetchJsonWithTimeout<{ views?: number }>(
      `/api/community/posts/${encodeURIComponent(postId)}/view`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ viewerId })
      }
    );
    markPostViewRecorded(viewerId, postId);
    return typeof res.views === "number" ? res.views : null;
  } catch {
    return null;
  }
}

export async function createRealPost(params: {
  profile: UserProfile;
  title: string;
  body: string;
  subject: string;
  kind: PostKind;
  doi?: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
  lang: Language;
}): Promise<ProfilePost> {
  const { profile, title, body, subject, kind, doi, mediaUrl, mediaType, lang } = params;
  const res = await fetchJsonWithTimeout<{ post: RawServerPost }>("/api/community/posts", {
    method: "POST",
    headers: await requireFirebaseAuthHeaders(),
    body: JSON.stringify({
      userId: profile.id,
      authorName: profile.name,
      authorHandle: profile.username,
      authorField: profile.major,
      authorUniversity: profile.university,
      authorAvatar: profile.avatarEmoji || "🎓",
      kind,
      field: subject || profile.major || profile.researchField,
      title,
      body,
      doi: doi || undefined,
      mediaUrl: mediaUrl || undefined,
      mediaType: mediaType || undefined
    })
  });
  awardClientDailyXp(kind === "reel" ? "reel" : kind === "moment" ? "moment" : "post");
  return mapServerPost(
    res.post,
    profile.id,
    lang,
    getSavedPostIds(profile.id),
    profile.avatarUrl,
    profile.isVerified,
    profile.isInfluentialVerified
  );
}

export async function toggleRealPostLike(postId: string, actorId: string): Promise<string[]> {
  const res = await fetchJsonWithTimeout<{ likes: string[] }>(
    `/api/community/posts/${encodeURIComponent(postId)}/like`,
    {
      method: "POST",
      headers: await requireFirebaseAuthHeaders(),
      body: JSON.stringify({ userId: actorId })
    }
  );
  return Array.isArray(res.likes) ? res.likes : [];
}

export async function addRealPostComment(
  postId: string,
  actor: Pick<UserProfile, "id" | "name" | "username">,
  body: string
) {
  const res = await fetchJsonWithTimeout<{
    comment: ProfilePost["commentItems"][number];
    comments: ProfilePost["commentItems"];
  }>(`/api/community/posts/${encodeURIComponent(postId)}/comments`, {
    method: "POST",
    headers: await requireFirebaseAuthHeaders(),
    body: JSON.stringify({
      userId: actor.id,
      authorName: actor.name,
      authorHandle: actor.username,
      body
    })
  });
  awardClientDailyXp("comment");
  return res;
}

export async function deleteRealPost(postId: string, actorId: string): Promise<void> {
  await fetchJsonWithTimeout(
    `/api/community/posts/${encodeURIComponent(postId)}?userId=${encodeURIComponent(actorId)}`,
    { method: "DELETE", headers: await requireFirebaseAuthHeaders() }
  );
}

export async function sendRealConnectionRequest(
  fromProfile: UserProfile,
  toPerson: { id: string; name: string; username: string; major?: string }
) {
  return fetchJsonWithTimeout("/api/connections/request", {
    method: "POST",
    headers: await requireFirebaseAuthHeaders(),
    body: JSON.stringify({
      fromId: fromProfile.id,
      fromName: fromProfile.name,
      fromHandle: fromProfile.username,
      fromField: fromProfile.major,
      fromUniversity: fromProfile.university,
      toId: toPerson.id,
      toName: toPerson.name,
      toHandle: toPerson.username,
      toField: toPerson.major || ""
    })
  });
}

export async function respondRealConnectionRequest(
  connectionId: string,
  peerId: string,
  action: "accept" | "decline"
) {
  return fetchJsonWithTimeout("/api/connections/respond", {
    method: "POST",
    headers: await requireFirebaseAuthHeaders(),
    body: JSON.stringify({
      id: connectionId,
      peerId,
      action
    })
  });
}

export async function compressImageFileToDataUrl(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = DEFAULT_IMAGE_QUALITY,
  lang: Language = "ar",
  signal?: AbortSignal
): Promise<{ dataUrl: string; compressedBytes: number; originalBytes: number }> {
  throwIfAborted(signal);
  if (!file || file.size <= 0) {
    throw new Error("Could not read media file.");
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error(getImageSizeLimitError(lang));
  }

  const effectiveMime = (file.type || inferMediaMimeFromName(file.name)).toLowerCase();
  if (effectiveMime === "image/gif") {
    const gifUrl = await new Promise<string>((resolve, reject) => {
      if (signal?.aborted) {
        reject(createAbortError());
        return;
      }
      const reader = new FileReader();
      const onAbort = () => {
        try {
          reader.abort();
        } catch {}
        reject(createAbortError());
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      reader.onload = () => {
        signal?.removeEventListener("abort", onAbort);
        if (typeof reader.result === "string" && reader.result.length > 0) {
          resolve(reader.result);
        } else {
          reject(new Error("Could not read image."));
        }
      };
      reader.onerror = () => {
        signal?.removeEventListener("abort", onAbort);
        reject(new Error("Could not read image."));
      };
      reader.readAsDataURL(file);
    });
    return {
      dataUrl: gifUrl,
      compressedBytes: file.size,
      originalBytes: file.size
    };
  }

  const maxDim = Math.min(
    DEFAULT_IMAGE_MAX_DIMENSION,
    Math.max(maxWidth, maxHeight, 1)
  );
  const compressed = await compressImageForUpload(file, {
    maxDimension: maxDim,
    quality: Math.min(0.8, Math.max(0.7, quality)),
    lang,
    signal
  });
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      if (signal?.aborted) {
        reject(createAbortError());
        return;
      }
      const reader = new FileReader();
      const onAbort = () => {
        try {
          reader.abort();
        } catch {}
        reject(createAbortError());
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      reader.onload = () => {
        signal?.removeEventListener("abort", onAbort);
        if (typeof reader.result === "string" && reader.result.length > 0) {
          resolve(reader.result);
        } else {
          reject(new Error("Could not encode compressed image."));
        }
      };
      reader.onerror = () => {
        signal?.removeEventListener("abort", onAbort);
        reject(new Error("Could not encode compressed image."));
      };
      reader.readAsDataURL(compressed.file);
    });
    return {
      dataUrl,
      compressedBytes: compressed.compressedBytes,
      originalBytes: compressed.originalBytes
    };
  } finally {
    URL.revokeObjectURL(compressed.previewUrl);
  }
}

export function computeRealAchievements(params: {
  profile: UserProfile;
  postsCount: number;
  history: HistoryEntry[];
  followersCount: number;
  lang: Language;
}): ProfileAchievement[] {
  const { profile, postsCount, history, followersCount, lang } = params;
  const { text: bioText, tags } = splitBio(profile.bio);

  const identityChecklist = [
    Boolean(profile.name.trim()),
    Boolean(profile.university.trim()),
    Boolean(profile.major.trim()),
    Boolean(profile.level.trim()),
    Boolean(profile.researchField.trim()),
    Boolean(bioText.trim() || tags.length > 0)
  ];
  const completedIdentity = identityChecklist.filter(Boolean).length;
  const identityPct = Math.round((completedIdentity / identityChecklist.length) * 100);

  const hasUniversity = Boolean(profile.university.trim());
  const studyPlansCount = history.filter((h) => Boolean(h.studyPlan?.steps?.length)).length;
  const researchCount = history.length;

  if (lang === "ar") {
    return [
      {
        id: "academic-identity",
        iconKey: "star",
        title: "هوية أكاديمية مكتملة",
        subtitle: "استكمال البيانات الجامعية والنبذة والاهتمامات",
        unlocked: completedIdentity === identityChecklist.length,
        progressText: `${completedIdentity}/${identityChecklist.length}`,
        progressPercent: identityPct
      },
      {
        id: "university-affiliate",
        iconKey: "certificate",
        title: "انتماء جامعي رسمي",
        subtitle: hasUniversity ? profile.university : "اربط حسابك بمؤسستك الجامعية",
        unlocked: hasUniversity,
        progressText: hasUniversity ? "1/1" : "0/1",
        progressPercent: hasUniversity ? 100 : 0
      },
      {
        id: "community-posts",
        iconKey: "posts",
        title: "مساهم نشط في المجتمع",
        subtitle: "نشر مشاركات وأسئلة علمية في 7Salah",
        unlocked: postsCount >= 1,
        progressText: `${postsCount} منشور`,
        progressPercent: Math.min(100, postsCount * 20)
      },
      {
        id: "research-briefs",
        iconKey: "research",
        title: "باحث موثّق المصادر",
        subtitle: `${researchCount} ملخص بحثي · ${studyPlansCount} خطة دراسة`,
        unlocked: researchCount >= 1,
        progressText: `${researchCount} بحث`,
        progressPercent: Math.min(100, researchCount * 25)
      },
      {
        id: "scholar-network",
        iconKey: "community",
        title: "شبكة التواصل العلمي",
        subtitle: "بناء علاقات بحثية مع طلبة وأساتذة",
        unlocked: followersCount >= 1,
        progressText: `${followersCount} تواصل`,
        progressPercent: Math.min(100, followersCount * 25)
      }
    ];
  }

  if (lang === "fr") {
    return [
      {
        id: "academic-identity",
        iconKey: "star",
        title: "Identité académique complète",
        subtitle: "Université, spécialité, niveau et bio renseignés",
        unlocked: completedIdentity === identityChecklist.length,
        progressText: `${completedIdentity}/${identityChecklist.length}`,
        progressPercent: identityPct
      },
      {
        id: "university-affiliate",
        iconKey: "certificate",
        title: "Affiliation universitaire",
        subtitle: hasUniversity ? profile.university : "Liez votre établissement officiel",
        unlocked: hasUniversity,
        progressText: hasUniversity ? "1/1" : "0/1",
        progressPercent: hasUniversity ? 100 : 0
      },
      {
        id: "community-posts",
        iconKey: "posts",
        title: "Contributeur scientifique",
        subtitle: "Partage de notes et publications sur 7Salah",
        unlocked: postsCount >= 1,
        progressText: `${postsCount} pub.`,
        progressPercent: Math.min(100, postsCount * 20)
      },
      {
        id: "research-briefs",
        iconKey: "research",
        title: "Chercheur actif",
        subtitle: `${researchCount} synthèses · ${studyPlansCount} plans d'étude`,
        unlocked: researchCount >= 1,
        progressText: `${researchCount} rech.`,
        progressPercent: Math.min(100, researchCount * 25)
      },
      {
        id: "scholar-network",
        iconKey: "community",
        title: "Réseau académique",
        subtitle: "Connexions avec d'autres chercheurs",
        unlocked: followersCount >= 1,
        progressText: `${followersCount} liens`,
        progressPercent: Math.min(100, followersCount * 25)
      }
    ];
  }

  return [
    {
      id: "academic-identity",
      iconKey: "star",
      title: "Complete Academic Identity",
      subtitle: "University, major, level, bio & interests filled",
      unlocked: completedIdentity === identityChecklist.length,
      progressText: `${completedIdentity}/${identityChecklist.length}`,
      progressPercent: identityPct
    },
    {
      id: "university-affiliate",
      iconKey: "certificate",
      title: "Verified Campus Affiliation",
      subtitle: hasUniversity ? profile.university : "Link your official university",
      unlocked: hasUniversity,
      progressText: hasUniversity ? "1/1" : "0/1",
      progressPercent: hasUniversity ? 100 : 0
    },
    {
      id: "community-posts",
      iconKey: "posts",
      title: "Active Community Contributor",
      subtitle: "Sharing scholarly posts & questions in 7Salah",
      unlocked: postsCount >= 1,
      progressText: `${postsCount} posts`,
      progressPercent: Math.min(100, postsCount * 20)
    },
    {
      id: "research-briefs",
      iconKey: "research",
      title: "Evidence-First Researcher",
      subtitle: `${researchCount} briefs saved · ${studyPlansCount} study plans`,
      unlocked: researchCount >= 1,
      progressText: `${researchCount} briefs`,
      progressPercent: Math.min(100, researchCount * 25)
    },
    {
      id: "scholar-network",
      iconKey: "community",
      title: "Scholarly Network Builder",
      subtitle: "Connecting with fellow students & researchers",
      unlocked: followersCount >= 1,
      progressText: `${followersCount} links`,
      progressPercent: Math.min(100, followersCount * 25)
    }
  ];
}
