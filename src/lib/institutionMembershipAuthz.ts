import type { Request, RequestHandler, Response } from "express";

export interface VerifiedMembershipActor {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

export interface MembershipRequest extends Request {
  membershipActor?: VerifiedMembershipActor;
}

export interface InstitutionSummary {
  id: number;
  slug: string;
  nameAr: string;
  nameFr: string;
  memberCount?: number;
  [key: string]: unknown;
}

export interface MembershipJoinInput {
  institution: InstitutionSummary;
  memberKey: string;
  memberName: string;
  memberHandle: string;
  academicLevel: string;
  faculty: string;
  setAsPrimary: boolean;
  actor: VerifiedMembershipActor;
}

export interface MembershipLeaveInput {
  institution: InstitutionSummary;
  memberKey: string;
}

export interface MembershipWriteResult {
  institution: InstitutionSummary;
  memberCount: number;
}

export interface InstitutionMembershipDeps {
  verifyIdToken: (token: string) => Promise<{
    uid?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
  }>;
  isDisposableEmail: (email: string) => boolean;
  findInstitution: (idOrSlug: unknown) => Promise<InstitutionSummary | null>;
  joinInstitution: (input: MembershipJoinInput) => Promise<MembershipWriteResult>;
  leaveInstitution: (input: MembershipLeaveInput) => Promise<MembershipWriteResult>;
  onError?: (res: Response, tag: string, err: unknown, fallbackMessage: string) => void;
}

const IDENTITY_FIELD_NAMES = ["memberKey", "member_key", "userId", "user_id", "uid"] as const;

export function cleanMembershipText(value: unknown, max = 300): string {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim()
    .slice(0, max);
}

/**
 * Checks whether a caller supplied any identity claim in body or query
 * that conflicts with the server-verified Firebase UID.
 */
export function hasMembershipIdentityMismatch(
  verifiedUid: string,
  body: Record<string, unknown> | undefined,
  query: Record<string, unknown> | undefined
): boolean {
  const safeUid = cleanMembershipText(verifiedUid, 128);
  if (!safeUid) return true;

  for (const field of IDENTITY_FIELD_NAMES) {
    const bodyVal = body?.[field];
    if (bodyVal !== undefined && bodyVal !== null && String(bodyVal).trim() !== "") {
      if (cleanMembershipText(bodyVal, 128) !== safeUid) return true;
    }
    const queryVal = query?.[field];
    const normalizedQuery = Array.isArray(queryVal) ? queryVal[0] : queryVal;
    if (
      normalizedQuery !== undefined &&
      normalizedQuery !== null &&
      String(normalizedQuery).trim() !== ""
    ) {
      if (cleanMembershipText(normalizedQuery, 128) !== safeUid) return true;
    }
  }

  return false;
}

export function extractBearerToken(authHeader: unknown): string | null {
  if (typeof authHeader !== "string") return null;
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  return token ? token : null;
}

export function createInstitutionMembershipHandlers(deps: InstitutionMembershipDeps): {
  requireVerifiedMember: RequestHandler;
  handleJoin: RequestHandler;
  handleLeave: RequestHandler;
} {
  const handleError =
    deps.onError ||
    ((res: Response, tag: string, err: unknown, fallbackMessage: string) => {
      console.error(tag, err);
      res.status(500).json({ error: fallbackMessage });
    });

  const requireVerifiedMember: RequestHandler = async (
    req: MembershipRequest,
    res: Response,
    next
  ) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      res.status(401).json({ error: "Unauthorized: Missing token" });
      return;
    }

    try {
      const decoded = await deps.verifyIdToken(token);
      const uid = cleanMembershipText(decoded?.uid, 128);
      if (!uid) {
        res.status(401).json({ error: "Unauthorized: Invalid token identity" });
        return;
      }
      const email = cleanMembershipText(decoded?.email, 160).toLowerCase();
      if (email && deps.isDisposableEmail(email)) {
        res.status(403).json({
          error: "Disposable email addresses cannot manage institution memberships.",
          code: "DISPOSABLE_EMAIL"
        });
        return;
      }
      req.membershipActor = {
        uid,
        email,
        emailVerified: decoded?.email_verified === true,
        name: cleanMembershipText(decoded?.name, 80) || undefined
      };
      next();
    } catch {
      res.status(401).json({ error: "Unauthorized: Invalid token" });
    }
  };

  const handleJoin: RequestHandler = async (req: MembershipRequest, res: Response) => {
    try {
      const actor = req.membershipActor;
      if (!actor?.uid) {
        res.status(401).json({ error: "Unauthorized: Authentication required" });
        return;
      }

      const body =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : {};
      const query =
        req.query && typeof req.query === "object"
          ? (req.query as Record<string, unknown>)
          : {};

      if (hasMembershipIdentityMismatch(actor.uid, body, query)) {
        res.status(403).json({
          error: "Forbidden: Cannot manage another user's institution membership.",
          code: "IDENTITY_MISMATCH"
        });
        return;
      }

      const inst = await deps.findInstitution(req.params.idOrSlug);
      if (!inst) {
        res.status(404).json({ error: "Institution not found" });
        return;
      }

      // Identity and role are ALWAYS derived on the server — never trust client role/memberKey/count.
      const memberName =
        cleanMembershipText(body.memberName || actor.name || "Scholar", 80) || "Scholar";
      const memberHandle =
        cleanMembershipText(body.memberHandle || "scholar", 40).toLowerCase() || "scholar";
      const academicLevel = cleanMembershipText(body.academicLevel || "", 32);
      const faculty = cleanMembershipText(body.faculty || "", 140);
      const setAsPrimary = body.setAsPrimary !== false;

      const result = await deps.joinInstitution({
        institution: inst,
        memberKey: actor.uid,
        memberName,
        memberHandle,
        academicLevel,
        faculty,
        setAsPrimary,
        actor
      });

      res.json({
        institution: { ...result.institution, joined: true },
        memberCount: result.memberCount
      });
    } catch (err) {
      handleError(res, "[institutions:join]", err, "Unable to join institution.");
    }
  };

  const handleLeave: RequestHandler = async (req: MembershipRequest, res: Response) => {
    try {
      const actor = req.membershipActor;
      if (!actor?.uid) {
        res.status(401).json({ error: "Unauthorized: Authentication required" });
        return;
      }

      const body =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : {};
      const query =
        req.query && typeof req.query === "object"
          ? (req.query as Record<string, unknown>)
          : {};

      if (hasMembershipIdentityMismatch(actor.uid, body, query)) {
        res.status(403).json({
          error: "Forbidden: Cannot remove another user's institution membership.",
          code: "IDENTITY_MISMATCH"
        });
        return;
      }

      const inst = await deps.findInstitution(req.params.idOrSlug);
      if (!inst) {
        res.status(404).json({ error: "Institution not found" });
        return;
      }

      const result = await deps.leaveInstitution({
        institution: inst,
        memberKey: actor.uid
      });

      res.json({
        institution: { ...result.institution, joined: false },
        memberCount: result.memberCount
      });
    } catch (err) {
      handleError(res, "[institutions:leave]", err, "Unable to leave institution.");
    }
  };

  return { requireVerifiedMember, handleJoin, handleLeave };
}
