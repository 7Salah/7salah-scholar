import type { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";

/**
 * Feature flag: guards stay dormant until the quota migration is applied,
 * SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY are set, and clients send auth.
 * Set AI_QUOTA_GUARDS_ENABLED=true to enforce authentication + quota.
 */
export function aiQuotaGuardsEnabled(): boolean {
  return (process.env.AI_QUOTA_GUARDS_ENABLED || "").trim().toLowerCase() === "true";
}

type QuotaReservation = {
  allowed: boolean;
  allocation: "trial" | "daily" | null;
  remaining_today: number;
  trial_available: boolean;
  reason: string;
};

async function quotaRpc(functionName: "reserve_ai_request" | "settle_ai_request", args: Record<string, unknown>): Promise<any> {
  const baseUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!baseUrl || !serviceRoleKey) throw new Error("AI_QUOTA_STORAGE_UNAVAILABLE");

  const response = await fetch(`${baseUrl}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(args)
  });
  if (!response.ok) {
    throw new Error(`AI_QUOTA_RPC_FAILED_${functionName}_${response.status}`);
  }
  return response.json();
}

export interface AiQuotaRequest extends Request {
  user?: { uid?: string };
  aiQuotaRequestId?: string;
}

/**
 * Reserve one AI unit against the verified Firebase UID.
 * The database RPC is the enforcement boundary; never accept a UID from request data.
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must target the shared quota project.
 * Keep the service-role key server-only and fail closed if either value is unavailable.
 */
export async function reserveAiRequest(
  firebaseUid: string,
  feature: string,
  requestId: string = randomUUID()
): Promise<{ requestId: string; reservation: QuotaReservation }> {
  const result = await quotaRpc("reserve_ai_request", {
    p_firebase_uid: firebaseUid,
    p_request_id: requestId,
    p_feature: feature.slice(0, 64)
  });
  const reservation = (Array.isArray(result) ? result[0] : result) as QuotaReservation | undefined;
  if (!reservation) throw new Error("AI_QUOTA_STORAGE_UNAVAILABLE");
  return { requestId, reservation };
}

export async function settleAiRequest(
  firebaseUid: string,
  requestId: string,
  success: boolean
): Promise<void> {
  let lastError: unknown;
  // Settlement is idempotent in PostgreSQL; retry transient RPC/network failures.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await quotaRpc("settle_ai_request", {
        p_firebase_uid: firebaseUid,
        p_request_id: requestId,
        p_success: success
      });
      return;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("AI_QUOTA_SETTLEMENT_FAILED");
}

/**
 * Must be mounted after requireAuth. Reserves before downstream code can call a provider.
 * Successful HTTP responses commit the unit; failed responses release it.
 */
export function requireAiQuota(feature: string) {
  return async (req: AiQuotaRequest, res: Response, next: NextFunction) => {
    if (!aiQuotaGuardsEnabled()) return next();
    const uid = req.user?.uid;
    if (!uid) return res.status(401).json({ code: "AUTH_REQUIRED" });

    let reservation: Awaited<ReturnType<typeof reserveAiRequest>>;
    try {
      const suppliedKey = req.get("X-Idempotency-Key")?.trim();
      const requestId = suppliedKey && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(suppliedKey)
        ? suppliedKey
        : randomUUID();
      reservation = await reserveAiRequest(uid, feature, requestId);
    } catch (error) {
      console.error("[ai-quota] reservation failed:", error);
      return res.status(503).json({ code: "AI_QUOTA_UNAVAILABLE" });
    }

    if (!reservation.reservation.allowed) {
      return res.status(429).json({
        code: "AI_QUOTA_EXHAUSTED",
        reason: reservation.reservation.reason,
        remaining: reservation.reservation.remaining_today
      });
    }

    req.aiQuotaRequestId = reservation.requestId;
    let settled = false;
    res.once("finish", () => {
      if (settled) return;
      settled = true;
      void settleAiRequest(uid, reservation.requestId, res.statusCode >= 200 && res.statusCode < 300)
        .catch((error) => console.error("[ai-quota] settlement failed:", error));
    });
    res.once("close", () => {
      if (settled || res.writableEnded) return;
      settled = true;
      void settleAiRequest(uid, reservation.requestId, false)
        .catch((error) => console.error("[ai-quota] release after close failed:", error));
    });

    return next();
  };
}
