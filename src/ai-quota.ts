import type { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { createPool } from "./db/index.ts";

type QuotaReservation = {
  allowed: boolean;
  allocation: "trial" | "daily" | null;
  remaining_today: number;
  trial_available: boolean;
  reason: string;
};

export interface AiQuotaRequest extends Request {
  user?: { uid?: string };
  aiQuotaRequestId?: string;
}

/**
 * Reserve one AI unit against the verified Firebase UID.
 * The database RPC is the enforcement boundary; never accept a UID from request data.
 * DATABASE_URL must point at a trusted server-side connection with permission to execute
 * the service-only quota functions. Fail closed if it is unavailable.
 */
export async function reserveAiRequest(
  firebaseUid: string,
  feature: string,
  requestId: string = randomUUID()
): Promise<{ requestId: string; reservation: QuotaReservation }> {
  const pool = createPool();
  const result = await pool.query<QuotaReservation>(
    "select * from public.reserve_ai_request($1, $2::uuid, $3)",
    [firebaseUid, requestId, feature.slice(0, 64)]
  );
  const reservation = result.rows[0];
  if (!reservation) throw new Error("AI_QUOTA_STORAGE_UNAVAILABLE");
  return { requestId, reservation };
}

export async function settleAiRequest(
  firebaseUid: string,
  requestId: string,
  success: boolean
): Promise<void> {
  const pool = createPool();
  let lastError: unknown;
  // Settlement is idempotent in PostgreSQL; retry transient connection failures.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await pool.query(
        "select public.settle_ai_request($1, $2::uuid, $3)",
        [firebaseUid, requestId, success]
      );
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
