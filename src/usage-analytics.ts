import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import type { Request } from "express";
import { normalizeEmail } from "./lib/disposable-emails.ts";
import { writeJsonAtomic } from "./lib/mediaUploadSecurity.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(
  process.env.DATA_DIR?.trim() || path.join(__dirname, "..", ".data")
);
const USAGE_PATH = path.join(DATA_DIR, "7salah-usage.json");

export const GUEST_DAILY_LIMIT = 2;
export const USER_DAILY_LIMIT = 5;
const TOPIC_RETENTION_DAYS = 30;
const QUOTA_RETENTION_DAYS = 3;

export type PriceChoice = "unanswered" | "nothing" | "under_2" | "2_to_5" | "5_to_10";
export type FeedbackRating = "helpful" | "not_helpful";
export type LinkReportReason = "broken" | "wrong_source" | "other";

export interface UserActivityRecord {
  uid: string;
  createdDay: string;
  activeDays: string[];
  totalSearches: number;
  lastSeenAt: number;
}

export interface TopicSearchRecord {
  day: string;
  topicKey: string;
  topicDisplay: string;
  language: "ar" | "en";
  isGuest: boolean;
  ts: number;
}

export interface WaitlistRecord {
  key: string;
  uid?: string;
  email: string;
  language: "ar" | "en";
  priceChoice: PriceChoice;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackRecord {
  id: string;
  topic: string;
  language: "ar" | "en";
  rating: FeedbackRating;
  comment: string;
  day: string;
  ts: number;
}

export interface LinkReportRecord {
  id: string;
  topic: string;
  sourceTitle: string;
  sourceUrl: string;
  reason: LinkReportReason;
  note: string;
  language: "ar" | "en";
  day: string;
  ts: number;
}

interface UsageStore {
  users: Record<string, UserActivityRecord>;
  dailyQuota: Record<string, Record<string, number>>;
  searches: TopicSearchRecord[];
  waitlist: Record<string, WaitlistRecord>;
  feedback: FeedbackRecord[];
  linkReports: LinkReportRecord[];
}

function emptyUsageStore(): UsageStore {
  return {
    users: {},
    dailyQuota: {},
    searches: [],
    waitlist: {},
    feedback: [],
    linkReports: []
  };
}

function loadUsageStore(): UsageStore {
  try {
    if (!fs.existsSync(USAGE_PATH)) return emptyUsageStore();
    const raw = JSON.parse(fs.readFileSync(USAGE_PATH, "utf8"));
    return {
      ...emptyUsageStore(),
      ...(raw && typeof raw === "object" ? raw : {})
    };
  } catch {
    return emptyUsageStore();
  }
}

const usageStore: UsageStore = loadUsageStore();
let persistTimer: NodeJS.Timeout | null = null;

function flushUsageStoreNow(throwOnError = false) {
  try {
    writeJsonAtomic(USAGE_PATH, usageStore);
  } catch (err) {
    console.error("[usage-analytics] persist failed:", err);
    if (throwOnError) throw err;
  }
}

function scheduleUsageSave() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    flushUsageStoreNow();
  }, 150);
}

export function utcDayString(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function daysAgoDayString(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return utcDayString(d);
}

function nextUtcMidnightIso(): string {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.toISOString();
}

function pruneOldRecords() {
  const topicCutoff = daysAgoDayString(TOPIC_RETENTION_DAYS);
  if (usageStore.searches.length > 0) {
    usageStore.searches = usageStore.searches.filter((s) => s.day >= topicCutoff);
  }
  const quotaCutoff = daysAgoDayString(QUOTA_RETENTION_DAYS);
  for (const day of Object.keys(usageStore.dailyQuota)) {
    if (day < quotaCutoff) {
      delete usageStore.dailyQuota[day];
    }
  }
}

export function extractClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim().slice(0, 128);
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return String(forwarded[0]).split(",")[0].trim().slice(0, 128);
  }
  return String(req.ip || req.socket?.remoteAddress || "unknown").trim().slice(0, 128);
}

function hashKey(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 24);
}

// ---- Per-IP Sliding Window Rate Limiter ----
const ipRequestBuckets = new Map<string, number[]>();

export function checkIpRateLimit(
  ip: string,
  bucketPrefix = "api",
  maxRequests = 30,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const key = `${bucketPrefix}:${ip || "unknown"}`;
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (ipRequestBuckets.get(key) || []).filter((ts) => ts > cutoff);
  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    ipRequestBuckets.set(key, timestamps);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  ipRequestBuckets.set(key, timestamps);
  if (ipRequestBuckets.size > 5000) {
    const firstKey = ipRequestBuckets.keys().next().value;
    if (firstKey) ipRequestBuckets.delete(firstKey);
  }
  return { allowed: true, retryAfterSec: 0 };
}

// ---- User Activity & Daily Quota ----
export function touchSignedInUser(uid: string): UserActivityRecord {
  const today = utcDayString();
  let rec = usageStore.users[uid];
  if (!rec) {
    rec = {
      uid,
      createdDay: today,
      activeDays: [today],
      totalSearches: 0,
      lastSeenAt: Date.now()
    };
    usageStore.users[uid] = rec;
    scheduleUsageSave();
    return rec;
  }
  if (!rec.activeDays.includes(today)) {
    rec.activeDays.push(today);
    if (rec.activeDays.length > 180) {
      rec.activeDays = rec.activeDays.slice(-180);
    }
  }
  rec.lastSeenAt = Date.now();
  scheduleUsageSave();
  return rec;
}

export function getDailyQuotaStatus(uid: string | null, ip: string) {
  const today = utcDayString();
  const isGuest = !uid;
  const dailyLimit = isGuest ? GUEST_DAILY_LIMIT : USER_DAILY_LIMIT;
  const actorKey = uid ? `uid:${uid}` : `ip:${hashKey(ip || "unknown")}`;
  const usedToday = usageStore.dailyQuota[today]?.[actorKey] || 0;
  return {
    isGuest,
    dailyLimit,
    usedToday,
    remainingToday: Math.max(0, dailyLimit - usedToday),
    resetAtUtc: nextUtcMidnightIso()
  };
}

export function tryConsumeSearchQuota(
  uid: string | null,
  ip: string,
  topic: string,
  language: "ar" | "en"
): {
  allowed: boolean;
  isGuest: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  resetAtUtc: string;
} {
  pruneOldRecords();
  const today = utcDayString();
  const isGuest = !uid;
  const dailyLimit = isGuest ? GUEST_DAILY_LIMIT : USER_DAILY_LIMIT;
  const actorKey = uid ? `uid:${uid}` : `ip:${hashKey(ip || "unknown")}`;

  if (!usageStore.dailyQuota[today]) {
    usageStore.dailyQuota[today] = {};
  }
  const currentUsed = usageStore.dailyQuota[today][actorKey] || 0;
  if (currentUsed >= dailyLimit) {
    return {
      allowed: false,
      isGuest,
      dailyLimit,
      usedToday: currentUsed,
      remainingToday: 0,
      resetAtUtc: nextUtcMidnightIso()
    };
  }

  const nextUsed = currentUsed + 1;
  usageStore.dailyQuota[today][actorKey] = nextUsed;

  if (uid) {
    const userRec = touchSignedInUser(uid);
    userRec.totalSearches = (userRec.totalSearches || 0) + 1;
  }

  // Store only short-lived topic metadata (30-day retention, no user ID attached)
  const cleanTopic = String(topic || "").trim().slice(0, 140);
  if (cleanTopic) {
    usageStore.searches.push({
      day: today,
      topicKey: cleanTopic.toLowerCase().replace(/\s+/g, " "),
      topicDisplay: cleanTopic,
      language,
      isGuest,
      ts: Date.now()
    });
    if (usageStore.searches.length > 10000) {
      usageStore.searches = usageStore.searches.slice(-10000);
    }
  }

  scheduleUsageSave();
  return {
    allowed: true,
    isGuest,
    dailyLimit,
    usedToday: nextUsed,
    remainingToday: Math.max(0, dailyLimit - nextUsed),
    resetAtUtc: nextUtcMidnightIso()
  };
}

// ---- Waitlist ----
function waitlistKeyFor(uid: string | null, email: string): string {
  const norm = normalizeEmail(email);
  if (uid) return `uid:${uid}`;
  return `email:${hashKey(norm)}`;
}

function findWaitlistEntry(uid: string | null, email?: string): WaitlistRecord | null {
  if (uid && usageStore.waitlist[`uid:${uid}`]) {
    return usageStore.waitlist[`uid:${uid}`];
  }
  const norm = normalizeEmail(email || "");
  if (norm) {
    for (const entry of Object.values(usageStore.waitlist)) {
      if (entry.email === norm) return entry;
    }
  }
  return null;
}

export function getWaitlistStatus(uid: string | null, email?: string): WaitlistRecord | null {
  return findWaitlistEntry(uid, email);
}

export function upsertWaitlistEntry(params: {
  uid: string | null;
  email: string;
  language: "ar" | "en";
}): { alreadyJoined: boolean; entry: WaitlistRecord } {
  const normEmail = normalizeEmail(params.email);
  const existing = findWaitlistEntry(params.uid, normEmail);
  if (existing) {
    if (params.uid && !existing.uid) {
      existing.uid = params.uid;
      scheduleUsageSave();
    }
    return { alreadyJoined: true, entry: existing };
  }

  const key = waitlistKeyFor(params.uid, normEmail);
  const nowIso = new Date().toISOString();
  const entry: WaitlistRecord = {
    key,
    ...(params.uid ? { uid: params.uid } : {}),
    email: normEmail,
    language: params.language,
    priceChoice: "unanswered",
    createdAt: nowIso,
    updatedAt: nowIso
  };
  usageStore.waitlist[key] = entry;
  scheduleUsageSave();
  return { alreadyJoined: false, entry };
}

export function updateWaitlistPriceChoice(params: {
  uid: string | null;
  email?: string;
  priceChoice: PriceChoice;
}): WaitlistRecord | null {
  const existing = findWaitlistEntry(params.uid, params.email);
  if (!existing) return null;
  existing.priceChoice = params.priceChoice;
  existing.updatedAt = new Date().toISOString();
  scheduleUsageSave();
  return existing;
}

// ---- Feedback & Broken Link Reports ----
export function addFeedbackRecord(params: {
  topic: string;
  language: "ar" | "en";
  rating: FeedbackRating;
  comment: string;
}): FeedbackRecord {
  const rec: FeedbackRecord = {
    id: `fb_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    topic: String(params.topic || "").trim().slice(0, 200),
    language: params.language,
    rating: params.rating,
    comment: String(params.comment || "").trim().slice(0, 280),
    day: utcDayString(),
    ts: Date.now()
  };
  usageStore.feedback.unshift(rec);
  if (usageStore.feedback.length > 2000) {
    usageStore.feedback.length = 2000;
  }
  scheduleUsageSave();
  return rec;
}

export function addLinkReportRecord(params: {
  topic: string;
  sourceTitle: string;
  sourceUrl: string;
  reason: LinkReportReason;
  note: string;
  language: "ar" | "en";
}): LinkReportRecord {
  const rec: LinkReportRecord = {
    id: `rpt_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    topic: String(params.topic || "").trim().slice(0, 200),
    sourceTitle: String(params.sourceTitle || "").trim().slice(0, 240),
    sourceUrl: String(params.sourceUrl || "").trim().slice(0, 1000),
    reason: params.reason,
    note: String(params.note || "").trim().slice(0, 280),
    language: params.language,
    day: utcDayString(),
    ts: Date.now()
  };
  usageStore.linkReports.unshift(rec);
  if (usageStore.linkReports.length > 2000) {
    usageStore.linkReports.length = 2000;
  }
  scheduleUsageSave();
  return rec;
}

// ---- Account Deletion Purge ----
export function deleteUserAnalyticsData(uid: string, email?: string) {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  const prevUser = usageStore.users[uid];
  const prevQuotaByDay: Array<[string, number]> = [];
  const prevWaitlist: Array<[string, WaitlistRecord]> = [];

  delete usageStore.users[uid];
  for (const day of Object.keys(usageStore.dailyQuota)) {
    const qKey = `uid:${uid}`;
    if (usageStore.dailyQuota[day] && Object.prototype.hasOwnProperty.call(usageStore.dailyQuota[day], qKey)) {
      prevQuotaByDay.push([day, usageStore.dailyQuota[day][qKey]]);
      delete usageStore.dailyQuota[day][qKey];
    }
  }
  const norm = normalizeEmail(email || "");
  for (const [k, v] of Object.entries(usageStore.waitlist)) {
    if (v.uid === uid || k === `uid:${uid}` || (norm && v.email === norm)) {
      prevWaitlist.push([k, v]);
      delete usageStore.waitlist[k];
    }
  }

  try {
    flushUsageStoreNow(true);
  } catch (err) {
    // Roll back in-memory state if atomic disk write failed so runtime and disk remain consistent.
    if (prevUser !== undefined) usageStore.users[uid] = prevUser;
    for (const [day, count] of prevQuotaByDay) {
      usageStore.dailyQuota[day] = usageStore.dailyQuota[day] || {};
      usageStore.dailyQuota[day][`uid:${uid}`] = count;
    }
    for (const [k, v] of prevWaitlist) {
      usageStore.waitlist[k] = v;
    }
    throw err;
  }
}

// ---- Admin Metrics Aggregation ----
export function computeAdminMetrics(daysParam: number) {
  pruneOldRecords();
  const days = daysParam === 30 ? 30 : 7;
  const dateLabels: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    dateLabels.push(daysAgoDayString(i));
  }
  const startDay = dateLabels[0];

  const allUsers = Object.values(usageStore.users);
  const totalUsers = allUsers.length;
  const returningUsers = allUsers.filter((u) => Array.isArray(u.activeDays) && u.activeDays.length >= 2).length;
  const totalUserSearchesLifetime = allUsers.reduce((acc, u) => acc + (u.totalSearches || 0), 0);
  const avgSearchesPerUser =
    totalUsers > 0 ? Number((totalUserSearchesLifetime / totalUsers).toFixed(2)) : 0;

  const newUsersMap = new Map<string, number>(dateLabels.map((d) => [d, 0]));
  for (const u of allUsers) {
    if (u.createdDay >= startDay && newUsersMap.has(u.createdDay)) {
      newUsersMap.set(u.createdDay, (newUsersMap.get(u.createdDay) || 0) + 1);
    }
  }

  const searchesMap = new Map<string, number>(dateLabels.map((d) => [d, 0]));
  const topicCounts = new Map<string, { topic: string; count: number; language: "ar" | "en" }>();
  let totalSearchesInWindow = 0;

  for (const s of usageStore.searches) {
    if (s.day < startDay) continue;
    totalSearchesInWindow++;
    if (searchesMap.has(s.day)) {
      searchesMap.set(s.day, (searchesMap.get(s.day) || 0) + 1);
    }
    const existingTopic = topicCounts.get(s.topicKey);
    if (existingTopic) {
      existingTopic.count++;
    } else {
      topicCounts.set(s.topicKey, {
        topic: s.topicDisplay,
        count: 1,
        language: s.language
      });
    }
  }

  const topTopics = Array.from(topicCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const feedbackInWindow = usageStore.feedback.filter((f) => f.day >= startDay);
  let helpfulCount = 0;
  let notHelpfulCount = 0;
  for (const f of feedbackInWindow) {
    if (f.rating === "helpful") helpfulCount++;
    else if (f.rating === "not_helpful") notHelpfulCount++;
  }

  const waitlistEntries = Object.values(usageStore.waitlist);
  const waitlistPriceBreakdown: Record<PriceChoice, number> = {
    unanswered: 0,
    nothing: 0,
    under_2: 0,
    "2_to_5": 0,
    "5_to_10": 0
  };
  for (const w of waitlistEntries) {
    const choice = w.priceChoice in waitlistPriceBreakdown ? w.priceChoice : "unanswered";
    waitlistPriceBreakdown[choice]++;
  }

  const reportsInWindow = usageStore.linkReports.filter((r) => r.day >= startDay);

  return {
    days,
    totalUsers,
    returningUsers,
    avgSearchesPerUser,
    totalSearchesInWindow,
    helpfulCount,
    notHelpfulCount,
    waitlistCount: waitlistEntries.length,
    waitlistPriceBreakdown,
    reportedLinksCount: reportsInWindow.length,
    newUsersPerDay: dateLabels.map((date) => ({ date, count: newUsersMap.get(date) || 0 })),
    searchesPerDay: dateLabels.map((date) => ({ date, count: searchesMap.get(date) || 0 })),
    topTopics,
    recentFeedback: feedbackInWindow.slice(0, 15).map((f) => ({
      id: f.id,
      topic: f.topic,
      language: f.language,
      rating: f.rating,
      comment: f.comment,
      day: f.day
    })),
    recentLinkReports: reportsInWindow.slice(0, 15).map((r) => ({
      id: r.id,
      topic: r.topic,
      sourceTitle: r.sourceTitle,
      sourceUrl: r.sourceUrl,
      reason: r.reason,
      note: r.note,
      day: r.day
    }))
  };
}
