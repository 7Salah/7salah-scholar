import type { Express, Request, Response } from "express";
import type { DecodedIdToken } from "firebase-admin/auth";
import { eq, sql } from "drizzle-orm";
import { adminAuth } from "./lib/firebase-admin.ts";
import { isDisposableEmail, isValidEmailFormat, normalizeEmail } from "./lib/disposable-emails.ts";
import { db } from "./db/index.ts";
import {
  institutionMembers,
  institutions,
  users as sqlUsers
} from "./db/schema.ts";
import {
  addFeedbackRecord,
  addLinkReportRecord,
  checkIpRateLimit,
  computeAdminMetrics,
  deleteUserAnalyticsData,
  extractClientIp,
  getDailyQuotaStatus,
  getWaitlistStatus,
  touchSignedInUser,
  updateWaitlistPriceChoice,
  upsertWaitlistEntry,
  type FeedbackRating,
  type LinkReportReason,
  type PriceChoice
} from "./usage-analytics.ts";

export interface OptionalAuthResult {
  user: DecodedIdToken | null;
  invalidToken: boolean;
  disposableEmail: boolean;
}

export async function resolveOptionalAuth(req: Request): Promise<OptionalAuthResult> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { user: null, invalidToken: false, disposableEmail: false };
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return { user: null, invalidToken: true, disposableEmail: false };
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (decoded.email && isDisposableEmail(decoded.email)) {
      return { user: null, invalidToken: false, disposableEmail: true };
    }
    return { user: decoded, invalidToken: false, disposableEmail: false };
  } catch {
    return { user: null, invalidToken: true, disposableEmail: false };
  }
}

const DEFAULT_ADMIN_EMAILS = ["208sportiv@gmail.com"];

export function isConfiguredAdminEmail(email: string | undefined, emailVerified?: boolean): boolean {
  if (!email || emailVerified !== true) return false;
  const rawAdmin = (process.env.ADMIN_EMAILS || process.env.ADMIN_EMAIL || "").trim();
  const allowed = new Set<string>([
    ...DEFAULT_ADMIN_EMAILS,
    ...rawAdmin
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  ]);
  return allowed.has(email.trim().toLowerCase());
}

function cleanStr(val: unknown, max = 300): string {
  return String(val ?? "")
    .replace(/[\u0000-\u001F]/g, " ")
    .trim()
    .slice(0, max);
}

function safeHttpUrl(raw: unknown): string {
  const s = String(raw ?? "").trim();
  if (!s || s.length > 1000) return "";
  try {
    const u = new URL(s);
    if (u.protocol === "http:" || u.protocol === "https:") return u.toString();
  } catch {
    return "";
  }
  return "";
}

function parseLang(raw: unknown): "ar" | "en" {
  return raw === "en" ? "en" : "ar";
}

function getClientIpOrRateLimit(req: Request, res: Response, bucket: string, maxReq = 35): string | null {
  const ip = extractClientIp(req);
  const rl = checkIpRateLimit(ip, bucket, maxReq, 60_000);
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfterSec));
    res.status(429).json({
      code: "RATE_LIMIT_IP",
      error: "Too many requests from this IP. Please try again in a minute."
    });
    return null;
  }
  return ip;
}

export interface AccountRoutesDeps {
  onPurgeNetworkUser?: (uid: string) => {
    markedPendingPolicyCount: number;
    quarantinedFilenames: string[];
    txId: string;
  };
}

export function registerAccountRoutes(app: Express, deps: AccountRoutesDeps = {}) {
  // Check if an email is valid and non-disposable before Firebase Email Link sign-in
  app.post("/api/auth/check-email", (req, res) => {
    const ip = getClientIpOrRateLimit(req, res, "auth_check_email", 20);
    if (!ip) return;

    const email = normalizeEmail(req.body?.email);
    const lang = parseLang(req.body?.lang);
    if (!isValidEmailFormat(email)) {
      res.status(400).json({
        code: "INVALID_EMAIL",
        error: lang === "ar" ? "يرجى إدخال بريد إلكتروني صحيح." : "Please enter a valid email address."
      });
      return;
    }
    if (isDisposableEmail(email)) {
      res.status(403).json({
        code: "DISPOSABLE_EMAIL",
        error:
          lang === "ar"
            ? "عذراً، لا يُسمح باستخدام عناوين البريد الإلكتروني المؤقتة."
            : "Temporary or disposable email addresses are not allowed."
      });
      return;
    }
    res.json({ allowed: true });
  });

  // Get current user/guest daily quota status
  app.get("/api/account/quota", async (req, res) => {
    const ip = getClientIpOrRateLimit(req, res, "account_quota", 60);
    if (!ip) return;

    const authRes = await resolveOptionalAuth(req);
    if (authRes.disposableEmail) {
      res.status(403).json({
        code: "DISPOSABLE_EMAIL",
        error: "Disposable email addresses are not permitted."
      });
      return;
    }
    if (authRes.invalidToken) {
      res.status(401).json({ code: "INVALID_TOKEN", error: "Invalid authentication token." });
      return;
    }

    const uid = authRes.user?.uid || null;
    if (uid) {
      touchSignedInUser(uid);
    }
    const quota = getDailyQuotaStatus(uid, ip);
    const isAdmin = isConfiguredAdminEmail(authRes.user?.email, authRes.user?.email_verified);
    res.json({ quota, isAdmin });
  });

  // Sync signed-in user presence & check disposable email
  app.post("/api/account/sync", async (req, res) => {
    const ip = getClientIpOrRateLimit(req, res, "account_sync", 30);
    if (!ip) return;

    const authRes = await resolveOptionalAuth(req);
    if (authRes.disposableEmail) {
      res.status(403).json({
        code: "DISPOSABLE_EMAIL",
        error: "Temporary or disposable email addresses are not allowed."
      });
      return;
    }
    if (authRes.invalidToken || !authRes.user) {
      res.status(401).json({ code: "UNAUTHORIZED", error: "Authentication required." });
      return;
    }

    touchSignedInUser(authRes.user.uid);
    const quota = getDailyQuotaStatus(authRes.user.uid, ip);
    const isAdmin = isConfiguredAdminEmail(authRes.user.email, authRes.user.email_verified);
    res.json({ ok: true, quota, isAdmin });
  });

  // Delete user's server-side data (transactional SQL identity + memberships first, analytics second)
  app.delete("/api/account/me", async (req, res) => {
    const ip = getClientIpOrRateLimit(req, res, "account_delete", 10);
    if (!ip) return;

    const authRes = await resolveOptionalAuth(req);
    if (authRes.invalidToken || !authRes.user) {
      res.status(401).json({ code: "UNAUTHORIZED", error: "Authentication required." });
      return;
    }

    const uid = authRes.user.uid;
    const email = authRes.user.email;

    try {
      const removedMemberships = await db.transaction(async (tx) => {
        // institution_members.member_key has no FK to users.uid, so remove explicitly inside the same tx.
        const deletedRows = await tx
          .delete(institutionMembers)
          .where(eq(institutionMembers.memberKey, uid))
          .returning({ institutionId: institutionMembers.institutionId });

        const countsByInstitution = new Map<number, number>();
        for (const row of deletedRows) {
          countsByInstitution.set(
            row.institutionId,
            (countsByInstitution.get(row.institutionId) || 0) + 1
          );
        }

        for (const [institutionId, decrementBy] of countsByInstitution.entries()) {
          await tx
            .update(institutions)
            .set({
              memberCount: sql`GREATEST(0, ${institutions.memberCount} - ${decrementBy})`,
              updatedAt: new Date()
            })
            .where(eq(institutions.id, institutionId));
        }

        await tx.delete(sqlUsers).where(eq(sqlUsers.uid, uid));
        return deletedRows.length;
      });

      // Only run JSON/manifest & analytics cleanup after the SQL transaction succeeds.
      const networkCleanup = deps.onPurgeNetworkUser ? deps.onPurgeNetworkUser(uid) : null;
      deleteUserAnalyticsData(uid, email);

      res.json({
        ok: true,
        removedMemberships,
        ...(networkCleanup
          ? {
              networkCleanup: {
                txId: networkCleanup.txId,
                markedPendingPolicyCount: networkCleanup.markedPendingPolicyCount,
                quarantinedFilesCount: networkCleanup.quarantinedFilenames.length
              }
            }
          : {}),
        // Firebase Auth deletion remains client-driven pending project ownership confirmation for Admin SDK IAM.
        authDeletionMode: "client_reauth_required"
      });
    } catch (error) {
      console.error("[account-delete] Transactional server cleanup failed; user may safely retry.", error);
      res.status(503).json({
        code: "ACCOUNT_DELETION_RETRY",
        error: "Account deletion could not be completed on the server. Please retry."
      });
    }
  });

  // ---- Waitlist ("Premium coming soon", zero payment) ----
  app.get("/api/waitlist/status", async (req, res) => {
    const ip = getClientIpOrRateLimit(req, res, "waitlist_status", 40);
    if (!ip) return;

    const authRes = await resolveOptionalAuth(req);
    if (authRes.invalidToken || !authRes.user) {
      res.status(401).json({ code: "UNAUTHORIZED", error: "Sign in with a verified email to view waitlist status." });
      return;
    }
    if (authRes.user.email_verified !== true || !authRes.user.email) {
      res.status(403).json({ code: "EMAIL_VERIFICATION_REQUIRED", error: "Verify your email address to view waitlist status." });
      return;
    }

    // Never look up waitlist membership using an arbitrary caller-supplied email.
    const uid = authRes.user.uid;
    const email = normalizeEmail(authRes.user.email);
    const entry = getWaitlistStatus(uid, email);
    if (!entry) {
      res.json({ joined: false });
      return;
    }
    res.json({
      joined: true,
      priceChoice: entry.priceChoice,
      createdAt: entry.createdAt
    });
  });

  app.post("/api/waitlist", async (req, res) => {
    const ip = getClientIpOrRateLimit(req, res, "waitlist_join", 15);
    if (!ip) return;

    const lang = parseLang(req.body?.lang);
    const authRes = await resolveOptionalAuth(req);
    if (authRes.invalidToken) {
      res.status(401).json({ code: "INVALID_TOKEN", error: "Invalid authentication token." });
      return;
    }

    if (authRes.user && (authRes.user.email_verified !== true || !authRes.user.email)) {
      res.status(403).json({ code: "EMAIL_VERIFICATION_REQUIRED", error: "Verify your email address before joining with your account." });
      return;
    }

    const uid = authRes.user?.uid || null;
    const email = normalizeEmail(authRes.user?.email || req.body?.email);

    if (!isValidEmailFormat(email)) {
      res.status(400).json({
        code: "INVALID_EMAIL",
        error: lang === "ar" ? "يرجى إدخال بريد إلكتروني صحيح." : "Please enter a valid email address."
      });
      return;
    }
    if (isDisposableEmail(email)) {
      res.status(403).json({
        code: "DISPOSABLE_EMAIL",
        error:
          lang === "ar"
            ? "عذراً، لا يُسمح بالبريد المؤقت في قائمة الانتظار."
            : "Temporary or disposable email addresses are not allowed."
      });
      return;
    }

    const result = upsertWaitlistEntry({ uid, email, language: lang });
    res.json({
      ok: true,
      alreadyJoined: result.alreadyJoined,
      entry: {
        priceChoice: result.entry.priceChoice,
        createdAt: result.entry.createdAt
      }
    });
  });

  app.patch("/api/waitlist/price", async (req, res) => {
    const ip = getClientIpOrRateLimit(req, res, "waitlist_price", 20);
    if (!ip) return;

    const authRes = await resolveOptionalAuth(req);
    if (authRes.invalidToken || !authRes.user) {
      res.status(401).json({ code: "UNAUTHORIZED", error: "Sign in with a verified email to update your waitlist choice." });
      return;
    }
    if (authRes.user.email_verified !== true || !authRes.user.email) {
      res.status(403).json({ code: "EMAIL_VERIFICATION_REQUIRED", error: "Verify your email address to update your waitlist choice." });
      return;
    }

    const allowedChoices = new Set<PriceChoice>([
      "nothing",
      "under_2",
      "2_to_5",
      "5_to_10"
    ]);
    const priceChoice = req.body?.priceChoice as PriceChoice;
    if (!allowedChoices.has(priceChoice)) {
      res.status(400).json({ error: "Invalid price choice." });
      return;
    }

    const uid = authRes.user.uid;
    const email = normalizeEmail(authRes.user.email);
    const updated = updateWaitlistPriceChoice({ uid, email, priceChoice });
    if (!updated) {
      res.status(404).json({ error: "Waitlist entry not found. Please join the waitlist first." });
      return;
    }
    res.json({ ok: true, priceChoice: updated.priceChoice });
  });

  // ---- Brief Feedback ----
  app.post("/api/feedback", async (req, res) => {
    const ip = getClientIpOrRateLimit(req, res, "feedback_submit", 25);
    if (!ip) return;

    const authRes = await resolveOptionalAuth(req);
    if (authRes.invalidToken) {
      res.status(401).json({ code: "INVALID_TOKEN", error: "Invalid token." });
      return;
    }

    const rating = req.body?.rating as FeedbackRating;
    if (rating !== "helpful" && rating !== "not_helpful") {
      res.status(400).json({ error: "Rating must be 'helpful' or 'not_helpful'." });
      return;
    }

    const topic = cleanStr(req.body?.topic, 200);
    if (!topic) {
      res.status(400).json({ error: "Topic is required." });
      return;
    }

    const language = parseLang(req.body?.language);
    const comment = cleanStr(req.body?.comment, 280);

    const record = addFeedbackRecord({ topic, language, rating, comment });
    res.json({ ok: true, id: record.id });
  });

  // ---- Broken / Wrong Source Link Report ----
  app.post("/api/report-link", async (req, res) => {
    const ip = getClientIpOrRateLimit(req, res, "report_link", 25);
    if (!ip) return;

    const authRes = await resolveOptionalAuth(req);
    if (authRes.invalidToken) {
      res.status(401).json({ code: "INVALID_TOKEN", error: "Invalid token." });
      return;
    }

    const sourceUrl = safeHttpUrl(req.body?.sourceUrl);
    if (!sourceUrl) {
      res.status(400).json({ error: "Valid HTTP(S) source URL is required." });
      return;
    }

    const allowedReasons = new Set<LinkReportReason>(["broken", "wrong_source", "other"]);
    const reason: LinkReportReason = allowedReasons.has(req.body?.reason)
      ? req.body.reason
      : "broken";

    const topic = cleanStr(req.body?.topic || "General", 200);
    const sourceTitle = cleanStr(req.body?.sourceTitle, 240);
    const note = cleanStr(req.body?.note, 280);
    const language = parseLang(req.body?.language);

    const record = addLinkReportRecord({
      topic,
      sourceTitle,
      sourceUrl,
      reason,
      note,
      language
    });
    res.json({ ok: true, id: record.id });
  });

  // ---- Hidden Admin Dashboard Metrics (strictly checked on server against ADMIN_EMAIL) ----
  app.get("/api/admin/metrics", async (req, res) => {
    const ip = getClientIpOrRateLimit(req, res, "admin_metrics", 40);
    if (!ip) return;

    const authRes = await resolveOptionalAuth(req);
    if (authRes.invalidToken || !authRes.user) {
      res.status(401).json({
        code: "UNAUTHORIZED",
        error: "Sign in with the admin account to view this dashboard."
      });
      return;
    }

    if (!isConfiguredAdminEmail(authRes.user.email, authRes.user.email_verified)) {
      res.status(403).json({
        code: "FORBIDDEN",
        error: "Access denied. This page is restricted to the administrator account."
      });
      return;
    }

    const daysRaw = Number(req.query.days);
    const days = daysRaw === 30 ? 30 : 7;
    const metrics = computeAdminMetrics(days);
    res.json({ metrics });
  });
}
