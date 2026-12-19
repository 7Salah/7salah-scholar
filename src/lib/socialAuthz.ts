import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";
import { readMediaManifestStrict } from "./mediaUploadSecurity.ts";

export interface VerifiedActor {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
  isAdmin: boolean;
  isModerator: boolean;
  isBanned: boolean;
}

export interface AuthResolution {
  actor: VerifiedActor | null;
  status?: 401 | 403;
  code?: "UNAUTHORIZED" | "INVALID_TOKEN" | "DISPOSABLE_EMAIL" | "USER_BANNED";
  error?: string;
}

export interface DecodedTokenLike {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

export interface SocialProfileLookup {
  isModerator?: boolean;
  banned?: boolean;
}

export interface SocialAuthDeps {
  verifyIdToken: (token: string) => Promise<DecodedTokenLike>;
  isDisposableEmail: (email: string) => boolean;
  isAdminEmail: (email: string | undefined, emailVerified?: boolean) => boolean;
  getProfile: (uid: string) => SocialProfileLookup | undefined;
}

/**
 * Policy for privileged moderation actions (documented for audit):
 * - Room deletion: room host (verified uid === room.hostId) OR verified Admin.
 * - Post deletion: post author (verified uid === post.userId) OR verified Admin
 *   OR active verified Moderator (profile.isModerator === true && !profile.banned).
 * - Client-supplied userId / peerId / hostId / fromId / creatorId are NEVER trusted as identity.
 */
export function createSocialAuthResolver(deps: SocialAuthDeps) {
  const resolveOptionalActor = async (req: Request): Promise<AuthResolution> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return { actor: null };
    }
    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      return {
        actor: null,
        status: 401,
        code: "INVALID_TOKEN",
        error: "Invalid authentication token."
      };
    }
    try {
      const decoded = await deps.verifyIdToken(token);
      if (!decoded || !decoded.uid || typeof decoded.uid !== "string") {
        return {
          actor: null,
          status: 401,
          code: "INVALID_TOKEN",
          error: "Invalid authentication token."
        };
      }
      if (decoded.email && deps.isDisposableEmail(decoded.email)) {
        return {
          actor: null,
          status: 403,
          code: "DISPOSABLE_EMAIL",
          error: "Temporary or disposable email addresses are not permitted."
        };
      }
      const profile = deps.getProfile(decoded.uid);
      const isAdmin = deps.isAdminEmail(decoded.email, decoded.email_verified);
      const isBanned = Boolean(profile?.banned) && !isAdmin;
      const isModerator = Boolean(profile?.isModerator) && !isBanned;
      return {
        actor: {
          uid: decoded.uid,
          email: decoded.email,
          emailVerified: Boolean(decoded.email_verified),
          name: typeof decoded.name === "string" ? decoded.name : undefined,
          isAdmin,
          isModerator,
          isBanned
        }
      };
    } catch {
      return {
        actor: null,
        status: 401,
        code: "INVALID_TOKEN",
        error: "Invalid or expired authentication token."
      };
    }
  };

  const requireActor = async (
    req: Request,
    res: Response,
    options: { rejectBanned?: boolean } = {}
  ): Promise<VerifiedActor | null> => {
    const result = await resolveOptionalActor(req);
    if (!result.actor) {
      const status = result.status || 401;
      res.status(status).json({
        code: result.code || "UNAUTHORIZED",
        error: result.error || "Authentication required."
      });
      return null;
    }
    if (options.rejectBanned !== false && result.actor.isBanned) {
      res.status(403).json({
        code: "USER_BANNED",
        error: "This account has been restricted by administration."
      });
      return null;
    }
    return result.actor;
  };

  return { resolveOptionalActor, requireActor };
}

export function canDeleteRoom(actor: VerifiedActor, hostId: string): boolean {
  if (!actor || !actor.uid || actor.isBanned) return false;
  if (actor.isAdmin) return true;
  return Boolean(hostId) && actor.uid === hostId;
}

export function canDeletePost(actor: VerifiedActor, authorUid: string): boolean {
  if (!actor || !actor.uid || actor.isBanned) return false;
  if (actor.isAdmin || actor.isModerator) return true;
  return Boolean(authorUid) && actor.uid === authorUid;
}

export function canAccessPrivateRoom(actor: VerifiedActor | null, hostId: string): boolean {
  if (!actor || !actor.uid || actor.isBanned) return false;
  if (actor.isAdmin) return true;
  return Boolean(hostId) && actor.uid === hostId;
}

export function canAccessPrivateGroup(
  actor: VerifiedActor | null,
  group: { creatorId: string; members: Array<{ id: string }> }
): boolean {
  if (!actor || !actor.uid || actor.isBanned) return false;
  if (actor.isAdmin) return true;
  if (group.creatorId === actor.uid) return true;
  return Array.isArray(group.members) && group.members.some((m) => m.id === actor.uid);
}

/**
 * Returns true if the client attempted to pass a conflicting identity field
 * (prevents impersonation attempts via body/query IDs).
 */
export function hasIdentityMismatch(suppliedId: unknown, verifiedUid: string): boolean {
  const s = typeof suppliedId === "string" ? suppliedId.trim() : "";
  if (!s) return false;
  return s !== verifiedUid;
}

export function timingSafeCodeMatch(expected: string, supplied: string): boolean {
  const a = Buffer.from(expected.trim().toUpperCase(), "utf8");
  const b = Buffer.from(supplied.trim().toUpperCase(), "utf8");
  if (!a.length || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function extractLocalUploadFilename(mediaUrl: string | undefined): string | null {
  if (!mediaUrl || typeof mediaUrl !== "string") return null;
  const trimmed = mediaUrl.trim();
  const normalized = trimmed.startsWith("/7salah-scholar/uploads/")
    ? trimmed.slice("/7salah-scholar".length)
    : trimmed;
  const match = normalized.match(/^\/uploads\/([a-zA-Z0-9_.-]+)$/);
  if (!match) return null;
  const name = match[1];
  if (!name || name.startsWith(".") || name.includes("..")) return null;
  return name;
}

export interface MediaOwnershipCheck {
  allowed: boolean;
  code?: "MEDIA_NOT_OWNED" | "MEDIA_MANIFEST_UNAVAILABLE" | "MEDIA_NOT_ACTIVE";
  error?: string;
}

/**
 * Ensures a user attaching a local `/uploads/<filename>` file to a post actually owns it
 * (admins may reference any active asset; fail-closed if manifest is corrupt).
 */
export function verifyLocalMediaAttachmentOwnership(params: {
  manifestPath: string;
  mediaUrl: string | undefined;
  actor: VerifiedActor;
}): MediaOwnershipCheck {
  const filename = extractLocalUploadFilename(params.mediaUrl);
  if (!filename) {
    return { allowed: true };
  }
  let manifest: ReturnType<typeof readMediaManifestStrict>;
  try {
    manifest = readMediaManifestStrict(params.manifestPath);
  } catch {
    return {
      allowed: false,
      code: "MEDIA_MANIFEST_UNAVAILABLE",
      error: "Media ownership manifest is unavailable."
    };
  }
  const entry = manifest.find((item) => item.filename === filename);
  if (!entry) {
    return {
      allowed: false,
      code: "MEDIA_NOT_OWNED",
      error: "Only owned media uploads recorded in the manifest may be attached."
    };
  }
  if (entry.retentionStatus && entry.retentionStatus !== "active" && !params.actor.isAdmin) {
    return {
      allowed: false,
      code: "MEDIA_NOT_ACTIVE",
      error: "This media asset is not active and cannot be attached."
    };
  }
  if (entry.ownerUid !== params.actor.uid && !params.actor.isAdmin) {
    return {
      allowed: false,
      code: "MEDIA_NOT_OWNED",
      error: "You do not own this uploaded media file."
    };
  }
  return { allowed: true };
}

/**
 * Guards static `/uploads/<filename>` serving:
 * - Blocks dotfiles, JSON metadata, and path traversal.
 * - Fails closed on corrupt manifest.
 * - Blocks non-active (e.g., quarantined / pending_policy_review) files unless caller is owner or admin.
 * - Sets X-Content-Type-Options: nosniff.
 */
export function createUploadsAccessGuard(params: {
  uploadsDir: string;
  manifestPath: string;
  resolveOptionalActor: (req: Request) => Promise<AuthResolution>;
}) {
  const resolvedRoot = path.resolve(params.uploadsDir) + path.sep;
  const ALLOWED_EXT_RE = /\.(jpg|jpeg|png|webp|gif|mp4|webm|mov)$/i;

  return async (req: Request, res: Response, next: () => void) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method === "OPTIONS") {
      next();
      return;
    }
    let decodedPath = "";
    try {
      decodedPath = decodeURIComponent(req.path || "");
    } catch {
      res.status(400).json({ error: "Invalid upload path." });
      return;
    }
    const cleanRel = decodedPath.replace(/^\/+/, "");
    if (
      !cleanRel ||
      cleanRel.includes("/") ||
      cleanRel.includes("\\") ||
      cleanRel.startsWith(".") ||
      cleanRel.includes("..") ||
      !ALLOWED_EXT_RE.test(cleanRel)
    ) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const targetPath = path.resolve(params.uploadsDir, cleanRel);
    if (!targetPath.startsWith(resolvedRoot)) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    // Check manifest retention status for known files.
    let manifest: ReturnType<typeof readMediaManifestStrict>;
    try {
      manifest = readMediaManifestStrict(params.manifestPath);
    } catch {
      res.status(503).json({ error: "Media access temporarily unavailable." });
      return;
    }
    const entry = manifest.find((item) => item.filename === cleanRel);
    if (entry && entry.retentionStatus && entry.retentionStatus !== "active") {
      const authRes = await params.resolveOptionalActor(req);
      const actor = authRes.actor;
      if (!actor || actor.isBanned || (!actor.isAdmin && actor.uid !== entry.ownerUid)) {
        res.status(403).json({ error: "This media file is restricted." });
        return;
      }
    }
    if (!fs.existsSync(targetPath)) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    next();
  };
}
