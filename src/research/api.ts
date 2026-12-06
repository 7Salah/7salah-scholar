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

const STARTUP_API_TIMEOUT_MS = 8000;
const RESEARCH_API_TIMEOUT_MS = 45000;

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
  lang: BriefLanguage,
  timeoutMs = STARTUP_API_TIMEOUT_MS
): Promise<T> {
  const t = getStrings(lang);

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new FriendlyResearchError(t.offlineError, 0, "OFFLINE");
  }

  const headers = await buildHeaders(method !== "GET" && method !== "DELETE");
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  if (controller) {
    timer = setTimeout(() => controller.abort(), timeoutMs);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      signal: controller?.signal,
      ...(method !== "GET" && method !== "DELETE" && body !== undefined
        ? { body: JSON.stringify(body) }
        : {})
    });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new FriendlyResearchError(
        lang === "ar" ? "انتهت مهلة الاتصال بالخادم." : "Request timed out.",
        408,
        "TIMEOUT"
      );
    }
    throw new FriendlyResearchError(t.offlineError, 0, "NETWORK_ERROR");
  } finally {
    if (timer) clearTimeout(timer);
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
    uiLang,
    RESEARCH_API_TIMEOUT_MS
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
    {
      brief,
      targetLevel,
      uiLang
    },
    uiLang,
    RESEARCH_API_TIMEOUT_MS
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
  return requestJson(
    "/api/research/followup",
    "POST",
    {
      brief,
      question,
      history: history.map((m) => ({ role: m.role, text: m.text })),
      uiLang
    },
    uiLang,
    RESEARCH_API_TIMEOUT_MS
  );
}

export async function generateStudyPlan(
  brief: ResearchBrief,
  uiLang: BriefLanguage
): Promise<StudyPlan> {
  return requestJson<StudyPlan>(
    "/api/research/study-plan",
    "POST",
    { brief, uiLang },
    uiLang,
    RESEARCH_API_TIMEOUT_MS
  );
}

export async function fetchQuotaStatus(
  uiLang: BriefLanguage
): Promise<{ quota: QuotaStatus; isAdmin: boolean }> {
  return requestJson("/api/account/quota", "GET", undefined, uiLang, STARTUP_API_TIMEOUT_MS);
}

export async function syncAccountSession(
  uiLang: BriefLanguage
): Promise<{ ok: boolean; quota: QuotaStatus; isAdmin: boolean }> {
  return requestJson("/api/account/sync", "POST", {}, uiLang, STARTUP_API_TIMEOUT_MS);
}

export async function checkEmailBeforeLink(
  email: string,
  uiLang: BriefLanguage
): Promise<{ allowed: boolean }> {
  return requestJson("/api/auth/check-email", "POST", { email, lang: uiLang }, uiLang, STARTUP_API_TIMEOUT_MS);
}

export async function deleteServerAccountData(uiLang: BriefLanguage): Promise<void> {
  await requestJson("/api/account/me", "DELETE", undefined, uiLang, STARTUP_API_TIMEOUT_MS);
}

export async function fetchWaitlistStatusApi(
  uiLang: BriefLanguage,
  email?: string
): Promise<{ joined: boolean; priceChoice?: PriceChoice; createdAt?: string }> {
  const qs = email ? `?email=${encodeURIComponent(email)}` : "";
  return requestJson(`/api/waitlist/status${qs}`, "GET", undefined, uiLang, STARTUP_API_TIMEOUT_MS);
}

export async function joinWaitlistApi(
  email: string,
  uiLang: BriefLanguage
): Promise<{
  ok: boolean;
  alreadyJoined: boolean;
  entry: { priceChoice: PriceChoice; createdAt: string };
}> {
  return requestJson("/api/waitlist", "POST", { email, lang: uiLang }, uiLang, STARTUP_API_TIMEOUT_MS);
}

export async function updateWaitlistPriceApi(
  priceChoice: Exclude<PriceChoice, "unanswered">,
  uiLang: BriefLanguage,
  email?: string
): Promise<{ ok: boolean; priceChoice: PriceChoice }> {
  return requestJson("/api/waitlist/price", "PATCH", { priceChoice, email }, uiLang, STARTUP_API_TIMEOUT_MS);
}

export async function submitBriefFeedbackApi(
  payload: { topic: string; language: BriefLanguage; rating: FeedbackRating; comment: string },
  uiLang: BriefLanguage
): Promise<{ ok: boolean; id: string }> {
  return requestJson("/api/feedback", "POST", payload, uiLang, STARTUP_API_TIMEOUT_MS);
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
  return requestJson("/api/report-link", "POST", payload, uiLang, STARTUP_API_TIMEOUT_MS);
}

export async function fetchAdminMetricsApi(
  days: 7 | 30,
  uiLang: BriefLanguage
): Promise<AdminMetrics> {
  const res = await requestJson<{ metrics: AdminMetrics }>(
    `/api/admin/metrics?days=${days}`,
    "GET",
    undefined,
    uiLang,
    STARTUP_API_TIMEOUT_MS
  );
  return res.metrics;
}
