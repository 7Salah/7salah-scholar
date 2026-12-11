export const MAX_DAILY_XP = 150;
export const INFLUENTIAL_VERIFIED_MIN_SCORE = 25;
export const INFLUENTIAL_VERIFIED_MIN_XP = 30;
export const MAX_STORED_VIEWERS_PER_POST = 5000;

export type XpActivityKind =
  | "search"
  | "save"
  | "cite"
  | "rem"
  | "cal"
  | "review"
  | "quiz"
  | "deck"
  | "chal"
  | "perfect"
  | "post"
  | "moment"
  | "reel"
  | "reelWatch"
  | "comment"
  | "room";

export const XP_ACTIVITY_RULES: Record<XpActivityKind, { points: number; dailyCountCap: number }> = {
  search: { points: 2, dailyCountCap: 5 },
  save: { points: 5, dailyCountCap: 6 },
  cite: { points: 3, dailyCountCap: 5 },
  rem: { points: 5, dailyCountCap: 2 },
  cal: { points: 5, dailyCountCap: 2 },
  review: { points: 1, dailyCountCap: 100 },
  quiz: { points: 15, dailyCountCap: 6 },
  deck: { points: 8, dailyCountCap: 3 },
  chal: { points: 20, dailyCountCap: 3 },
  perfect: { points: 25, dailyCountCap: 2 },
  post: { points: 10, dailyCountCap: 3 },
  moment: { points: 15, dailyCountCap: 3 },
  reel: { points: 15, dailyCountCap: 3 },
  reelWatch: { points: 2, dailyCountCap: 10 },
  comment: { points: 3, dailyCountCap: 10 },
  room: { points: 15, dailyCountCap: 2 }
};

export interface InfluentialEligibilityInput {
  verified?: boolean;
  banned?: boolean;
  influentialVerified?: boolean | null;
  score?: number;
  xp?: number;
}

/**
 * Single source of truth for the "Verified Influential Student" badge
 * ("الطالب المؤثر الموثّق") shared across server API, ProfilePage, Influential Scholars rail,
 * and AdminDashboard.
 * - Banned users are never eligible.
 * - Explicit admin grant (influentialVerified === true) activates the badge immediately.
 * - Explicit admin revocation (influentialVerified === false) suppresses automatic grant.
 * - Otherwise verified users who reach real scholarly/community thresholds unlock it automatically.
 */
export function computeInfluentialVerifiedStatus(input: InfluentialEligibilityInput): boolean {
  if (input.banned) return false;
  if (input.influentialVerified === true) return true;
  if (input.influentialVerified === false) return false;
  const verified = Boolean(input.verified);
  const score = Number(input.score) || 0;
  const xp = Number(input.xp) || 0;
  return verified && (score >= INFLUENTIAL_VERIFIED_MIN_SCORE || xp >= INFLUENTIAL_VERIFIED_MIN_XP);
}

export function getInfluentialVerifiedLabel(lang: "ar" | "en" | "fr"): string {
  if (lang === "ar") return "الطالب المؤثر الموثّق";
  if (lang === "fr") return "Étudiant influent vérifié";
  return "Verified Influential Student";
}

export function utcDayKey(ts = Date.now()): string {
  return new Date(ts).toISOString().slice(0, 10);
}

export interface ServerContributionSample {
  userId: string;
  posts: Array<{ kind: string; createdAt: number; likesCount: number; viewsCount: number }>;
  comments: Array<{ createdAt: number }>;
  rooms: Array<{ createdAt: number }>;
}

export interface ComputedServerXp {
  totalXp: number;
  dailyXp: number;
  dailyLimit: number;
  impactScore: number;
}

/**
 * Deterministic daily-capped XP & impact computation from verified server contributions.
 * Prevents post/comment/view farming by applying per-activity daily caps AND a hard MAX_DAILY_XP ceiling per UTC day.
 */
export function computeCappedServerXp(
  sample: ServerContributionSample,
  todayKey = utcDayKey()
): ComputedServerXp {
  const perDayCounts = new Map<
    string,
    { post: number; moment: number; reel: number; comment: number; room: number; xp: number }
  >();
  const getDayBucket = (day: string) => {
    let b = perDayCounts.get(day);
    if (!b) {
      b = { post: 0, moment: 0, reel: 0, comment: 0, room: 0, xp: 0 };
      perDayCounts.set(day, b);
    }
    return b;
  };

  let totalXp = 0;
  let likeXpTotal = 0;
  let viewXpTotal = 0;
  let impactPosts = 0;
  let impactMoments = 0;
  let impactReels = 0;
  let impactLikes = 0;
  let impactComments = 0;
  let impactViews = 0;
  let impactRooms = 0;

  for (const post of sample.posts) {
    const day = utcDayKey(post.createdAt || Date.now());
    const b = getDayBucket(day);
    const isReel = post.kind === "reel";
    const isMoment = post.kind === "moment";
    if (isReel) {
      impactReels += 1;
      if (b.reel < XP_ACTIVITY_RULES.reel.dailyCountCap && b.xp < MAX_DAILY_XP) {
        const gain = Math.min(XP_ACTIVITY_RULES.reel.points, MAX_DAILY_XP - b.xp);
        b.reel += 1;
        b.xp += gain;
        totalXp += gain;
      }
    } else if (isMoment) {
      impactMoments += 1;
      if (b.moment < XP_ACTIVITY_RULES.moment.dailyCountCap && b.xp < MAX_DAILY_XP) {
        const gain = Math.min(XP_ACTIVITY_RULES.moment.points, MAX_DAILY_XP - b.xp);
        b.moment += 1;
        b.xp += gain;
        totalXp += gain;
      }
    } else {
      impactPosts += 1;
      if (b.post < XP_ACTIVITY_RULES.post.dailyCountCap && b.xp < MAX_DAILY_XP) {
        const gain = Math.min(XP_ACTIVITY_RULES.post.points, MAX_DAILY_XP - b.xp);
        b.post += 1;
        b.xp += gain;
        totalXp += gain;
      }
    }
    // Engagement quality bonus (capped per post to resist coordinated spikes)
    const safeLikes = Math.max(0, Number(post.likesCount) || 0);
    const safeViews = Math.max(0, Number(post.viewsCount) || 0);
    impactLikes += safeLikes;
    impactViews += safeViews;
    likeXpTotal += Math.min(40, safeLikes * 4);
    viewXpTotal += Math.min(25, Math.floor(safeViews / 5));
  }

  for (const cmt of sample.comments) {
    impactComments += 1;
    const day = utcDayKey(cmt.createdAt || Date.now());
    const b = getDayBucket(day);
    if (b.comment < XP_ACTIVITY_RULES.comment.dailyCountCap && b.xp < MAX_DAILY_XP) {
      const gain = Math.min(XP_ACTIVITY_RULES.comment.points, MAX_DAILY_XP - b.xp);
      b.comment += 1;
      b.xp += gain;
      totalXp += gain;
    }
  }

  for (const room of sample.rooms) {
    impactRooms += 1;
    const day = utcDayKey(room.createdAt || Date.now());
    const b = getDayBucket(day);
    if (b.room < XP_ACTIVITY_RULES.room.dailyCountCap && b.xp < MAX_DAILY_XP) {
      const gain = Math.min(XP_ACTIVITY_RULES.room.points, MAX_DAILY_XP - b.xp);
      b.room += 1;
      b.xp += gain;
      totalXp += gain;
    }
  }

  totalXp += likeXpTotal + viewXpTotal;
  const dailyXp = Math.min(MAX_DAILY_XP, perDayCounts.get(todayKey)?.xp || 0);
  const impactScore =
    impactReels * 15 +
    impactMoments * 15 +
    impactPosts * 10 +
    impactLikes * 4 +
    impactComments * 5 +
    Math.floor(impactViews / 5) +
    impactRooms * 12;

  return {
    totalXp,
    dailyXp,
    dailyLimit: MAX_DAILY_XP,
    impactScore
  };
}

// ---- Client-side Daily XP Tracker (`7s_game`) & View Deduplication ----

interface ClientGameState {
  pts: number;
  counts: Record<string, number>;
  daily: Record<string, Record<string, number>>;
  active: Record<string, number>;
  badges: Record<string, string>;
  xpd: Record<string, number>;
}

const GAME_STORAGE_KEY = "7s_game";
const VIEW_CACHE_PREFIX = "7s_viewed_posts_v1_";

function readClientGameState(): ClientGameState {
  const empty: ClientGameState = { pts: 0, counts: {}, daily: {}, active: {}, badges: {}, xpd: {} };
  if (typeof window === "undefined") return empty;
  try {
    const raw = window.localStorage.getItem(GAME_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<ClientGameState> | null;
    if (!parsed || typeof parsed !== "object") return empty;
    return {
      pts: typeof parsed.pts === "number" ? parsed.pts : 0,
      counts: parsed.counts && typeof parsed.counts === "object" ? parsed.counts : {},
      daily: parsed.daily && typeof parsed.daily === "object" ? parsed.daily : {},
      active: parsed.active && typeof parsed.active === "object" ? parsed.active : {},
      badges: parsed.badges && typeof parsed.badges === "object" ? parsed.badges : {},
      xpd: parsed.xpd && typeof parsed.xpd === "object" ? parsed.xpd : {}
    };
  } catch {
    return empty;
  }
}

export function getClientXpSummary(): {
  totalXp: number;
  dailyXp: number;
  dailyLimit: number;
} {
  const g = readClientGameState();
  const key = utcDayKey();
  return {
    totalXp: g.pts,
    dailyXp: Math.min(MAX_DAILY_XP, Number(g.xpd[key]) || 0),
    dailyLimit: MAX_DAILY_XP
  };
}

export function awardClientDailyXp(kind: XpActivityKind): {
  gained: number;
  totalXp: number;
  dailyXp: number;
  capped: boolean;
} {
  const rule = XP_ACTIVITY_RULES[kind];
  const g = readClientGameState();
  const key = utcDayKey();
  const dayCounts = (g.daily[key] = g.daily[key] || {});
  const curActionCount = Number(dayCounts[kind]) || 0;
  const curDayXp = Number(g.xpd[key]) || 0;

  if (!rule || curActionCount >= rule.dailyCountCap || curDayXp >= MAX_DAILY_XP) {
    return {
      gained: 0,
      totalXp: g.pts,
      dailyXp: Math.min(MAX_DAILY_XP, curDayXp),
      capped: true
    };
  }

  const gain = Math.min(rule.points, MAX_DAILY_XP - curDayXp);
  dayCounts[kind] = curActionCount + 1;
  g.counts[kind] = (Number(g.counts[kind]) || 0) + 1;
  g.pts += gain;
  g.xpd[key] = curDayXp + gain;
  g.active[key] = 1;

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(g));
    } catch {
      // Ignore quota errors
    }
  }

  return {
    gained: gain,
    totalXp: g.pts,
    dailyXp: g.xpd[key],
    capped: gain <= 0
  };
}

export function hasRecordedPostView(viewerId: string, postId: string): boolean {
  if (typeof window === "undefined" || !viewerId || !postId) return false;
  try {
    const raw = window.sessionStorage.getItem(`${VIEW_CACHE_PREFIX}${viewerId}`);
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(postId);
  } catch {
    return false;
  }
}

export function markPostViewRecorded(viewerId: string, postId: string): void {
  if (typeof window === "undefined" || !viewerId || !postId) return;
  try {
    const key = `${VIEW_CACHE_PREFIX}${viewerId}`;
    const raw = window.sessionStorage.getItem(key);
    const list = raw ? (JSON.parse(raw) as unknown[]) : [];
    const next = Array.isArray(list) ? list.map(String) : [];
    if (!next.includes(postId)) {
      next.push(postId);
      if (next.length > 500) next.shift();
      window.sessionStorage.setItem(key, JSON.stringify(next));
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}
