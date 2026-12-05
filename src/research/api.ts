import { getFreshIdToken } from "../lib/firebase";
import { getStrings } from "./i18n";
import { validateBriefQuality } from "./quality";
import {
  AdminMetrics,
  BriefLanguage,
  ExplanationLevel,
  FeedbackRating,
  FollowUpMessage,
  LevelVariant,
  LinkReportReason,
  PriceChoice,
  QuotaStatus,
  ResearchBrief,
  ResearchRequestPayload,
  StudyPlan
} from "./types";

export class FriendlyResearchError extends Error {
  code?: string;
  status?: number;
  quota?: QuotaStatus;
  constructor(message: string, status?: number, code?: string, quota?: QuotaStatus) {
    super(message);
    this.status = status;
    this.code = code;
    this.quota = quota;
  }
}

async function buildHeaders(includeJson = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJson) headers["Content-Type"] = "application/json";
  const token = await getFreshIdToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

async function requestJson<T>(
  url: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body: unknown,
  lang: BriefLanguage
): Promise<T> {
  const t = getStrings(lang);

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new FriendlyResearchError(t.offlineError, 0, "OFFLINE");
  }

  const headers = await buildHeaders(method !== "GET" && method !== "DELETE");
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      ...(method !== "GET" && method !== "DELETE" && body !== undefined
        ? { body: JSON.stringify(body) }
        : {})
    });
  } catch {
    throw new FriendlyResearchError(t.offlineError, 0, "NETWORK_ERROR");
  }

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const serverMessage =
      typeof data?.error === "string" && data.error.trim() ? data.error.trim() : t.genericError;
    throw new FriendlyResearchError(serverMessage, response.status, data?.code, data?.quota);
  }

  return data as T;
}

export async function fetchResearchBrief(
  payload: ResearchRequestPayload,
  uiLang: BriefLanguage
): Promise<{ brief: ResearchBrief; quota?: QuotaStatus }> {
  const res = await requestJson<{ brief: ResearchBrief; quota?: QuotaStatus }>(
    "/api/research/brief",
    "POST",
    payload,
    uiLang
  );
  return {
    brief: validateBriefQuality(res.brief),
    quota: res.quota
  };
}

export async function rewriteBriefLevel(
  brief: ResearchBrief,
  targetLevel: ExplanationLevel,
  uiLang: BriefLanguage
): Promise<LevelVariant> {
  return requestJson<LevelVariant>(
    "/api/research/rewrite-level",
    "POST",
    { brief, targetLevel },
    uiLang
  );
}

export async function askFollowUpQuestion(
  brief: ResearchBrief,
  question: string,
  history: FollowUpMessage[],
  uiLang: BriefLanguage
): Promise<{
  answer: string;
  foundInBrief: boolean;
  suggestedNewSearchQuery: string;
  citedSourceIds: string[];
}> {
  const compactHistory = history.slice(-6).map((m) => ({
    role: m.role,
    text: m.text
  }));
  return requestJson(
    "/api/research/followup",
    "POST",
    { brief, question, history: compactHistory },
    uiLang
  );
}

export async function generateStudyPlan(
  brief: ResearchBrief,
  uiLang: BriefLanguage
): Promise<StudyPlan> {
  const res = await requestJson<{ plan: StudyPlan }>(
    "/api/research/study-plan",
    "POST",
    { brief },
    uiLang
  );
  return res.plan;
}

export async function fetchQuotaStatus(
  uiLang: BriefLanguage
): Promise<{ quota: QuotaStatus; isAdmin: boolean }> {
  return requestJson("/api/account/quota", "GET", undefined, uiLang);
}

export async function syncAccountSession(
  uiLang: BriefLanguage
): Promise<{ ok: boolean; quota: QuotaStatus; isAdmin: boolean }> {
  return requestJson("/api/account/sync", "POST", {}, uiLang);
}

export async function checkEmailBeforeLink(
  email: string,
  uiLang: BriefLanguage
): Promise<{ allowed: boolean }> {
  return requestJson("/api/auth/check-email", "POST", { email, lang: uiLang }, uiLang);
}

export async function deleteServerAccountData(uiLang: BriefLanguage): Promise<void> {
  await requestJson("/api/account/me", "DELETE", undefined, uiLang);
}

export async function fetchWaitlistStatusApi(
  uiLang: BriefLanguage,
  email?: string
): Promise<{ joined: boolean; priceChoice?: PriceChoice; createdAt?: string }> {
  const qs = email ? `?email=${encodeURIComponent(email)}` : "";
  return requestJson(`/api/waitlist/status${qs}`, "GET", undefined, uiLang);
}

export async function joinWaitlistApi(
  email: string,
  uiLang: BriefLanguage
): Promise<{
  ok: boolean;
  alreadyJoined: boolean;
  entry: { priceChoice: PriceChoice; createdAt: string };
}> {
  return requestJson("/api/waitlist", "POST", { email, lang: uiLang }, uiLang);
}

export async function updateWaitlistPriceApi(
  priceChoice: Exclude<PriceChoice, "unanswered">,
  uiLang: BriefLanguage,
  email?: string
): Promise<{ ok: boolean; priceChoice: PriceChoice }> {
  return requestJson("/api/waitlist/price", "PATCH", { priceChoice, email }, uiLang);
}

export async function submitBriefFeedbackApi(
  payload: { topic: string; language: BriefLanguage; rating: FeedbackRating; comment: string },
  uiLang: BriefLanguage
): Promise<{ ok: boolean; id: string }> {
  return requestJson("/api/feedback", "POST", payload, uiLang);
}

export async function submitLinkReportApi(
  payload: {
    topic: string;
    sourceTitle: string;
    sourceUrl: string;
    reason: LinkReportReason;
    note: string;
    language: BriefLanguage;
  },
  uiLang: BriefLanguage
): Promise<{ ok: boolean; id: string }> {
  return requestJson("/api/report-link", "POST", payload, uiLang);
}

export async function fetchAdminMetricsApi(
  days: 7 | 30,
  uiLang: BriefLanguage
): Promise<AdminMetrics> {
  const res = await requestJson<{ metrics: AdminMetrics }>(
    `/api/admin/metrics?days=${days}`,
    "GET",
    undefined,
    uiLang
  );
  return res.metrics;
}
