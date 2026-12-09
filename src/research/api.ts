import { getFreshIdToken } from "../lib/firebase";
import { getStrings } from "./i18n";
import { validateBriefQuality } from "./quality";
import {
  AcademicSource,
  AdminMetrics,
  AdminOverviewData,
  AdminOverviewUser,
  ALL_PLATFORMS,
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
  StudyPlan,
  TimeWindow
} from "./types";

const STARTUP_API_TIMEOUT_MS = 8000;
const RESEARCH_API_TIMEOUT_MS = 45000;

const API_BASE = (() => {
  try {
    const raw = (import.meta as any)?.env?.VITE_API_BASE || "";
    return String(raw).trim().replace(/\/+$/, "");
  } catch {
    return "";
  }
})();

function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return API_BASE ? `${API_BASE}${path}` : path;
}

function isStaticHostingEnv(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname || "";
  return (
    window.location.protocol === "file:" ||
    /\.github\.io$/i.test(host) ||
    /\.pages\.dev$/i.test(host) ||
    /\.netlify\.app$/i.test(host)
  );
}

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
    response = await fetch(resolveApiUrl(url), {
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
    const contentType = response.headers.get("content-type") || "";
    if (/json/i.test(contentType) || response.status !== 204) {
      data = await response.json();
    }
  } catch {
    data = null;
  }

  if (!response.ok) {
    const serverMessage =
      typeof data?.error === "string" && data.error.trim() ? data.error.trim() : t.genericError;
    throw new FriendlyResearchError(serverMessage, response.status, data?.code, data?.quota);
  }

  if (!data || typeof data !== "object") {
    throw new FriendlyResearchError(
      lang === "ar"
        ? "استجابة غير صالحة من الخادم."
        : "Invalid or empty response from server.",
      response.status || 502,
      "INVALID_JSON_RESPONSE"
    );
  }

  return data as T;
}

function reconstructAbstract(inverted: Record<string, number[]> | null | undefined): string {
  if (!inverted || typeof inverted !== "object") return "";
  const words: string[] = [];
  for (const [token, positions] of Object.entries(inverted)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (typeof pos === "number" && pos >= 0 && pos < 500) {
        words[pos] = token;
      }
    }
  }
  return words.filter(Boolean).join(" ").trim();
}

function computeCutoffIso(timeWindow: TimeWindow): string | null {
  if (timeWindow === "any") return null;
  const days = timeWindow === "7d" ? 7 : timeWindow === "30d" ? 30 : 90;
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

async function fetchStaticScholarlyFallback(
  payload: ResearchRequestPayload,
  uiLang: BriefLanguage
): Promise<{ brief: ResearchBrief; quota?: QuotaStatus }> {
  const topic = payload.topic.trim();
  const cutoff = computeCutoffIso(payload.timeWindow);
  const resolvedLang: BriefLanguage =
    payload.lang === "ar" || payload.lang === "en"
      ? payload.lang
      : /[\u0600-\u06FF]/.test(topic)
        ? "ar"
        : uiLang;

  const openAlexParams = new URLSearchParams({
    search: topic,
    "per-page": "8"
  });
  if (cutoff) {
    openAlexParams.set("filter", `from_publication_date:${cutoff}`);
  }

  const crossrefParams = new URLSearchParams({
    query: topic,
    rows: "6",
    select: "DOI,title,author,issued,container-title,URL,abstract,is-referenced-by-count"
  });

  const [oaRes, crRes] = await Promise.allSettled([
    fetch(`https://api.openalex.org/works?${openAlexParams.toString()}`).then((r) =>
      r.ok ? r.json() : null
    ),
    fetch(`https://api.crossref.org/works?${crossrefParams.toString()}`).then((r) =>
      r.ok ? r.json() : null
    )
  ]);

  const sources: AcademicSource[] = [];
  const abstractsBySourceId = new Map<string, string>();
  const seenUrls = new Set<string>();
  const providerCounts: Record<string, number> = {
    OpenAlex: 0,
    Crossref: 0
  };

  if (oaRes.status === "fulfilled" && Array.isArray(oaRes.value?.results)) {
    for (const w of oaRes.value.results) {
      const doiRaw = typeof w?.doi === "string" ? w.doi : "";
      const url =
        w?.primary_location?.landing_page_url ||
        doiRaw ||
        (typeof w?.id === "string" ? w.id : "");
      if (!url || !/^https?:\/\//i.test(url) || seenUrls.has(url)) continue;
      seenUrls.add(url);
      providerCounts.OpenAlex++;
      const id = `S${sources.length + 1}`;
      const venue =
        w?.primary_location?.source?.display_name || "OpenAlex";
      const isPreprint =
        w?.type === "preprint" || /\barxiv\b|biorxiv|medrxiv|ssrn|preprint/i.test(`${venue} ${url}`);
      const authors = Array.isArray(w?.authorships)
        ? w.authorships
            .map((a: any) => a?.author?.display_name)
            .filter(Boolean)
            .slice(0, 4)
        : [];
      const abs = reconstructAbstract(w?.abstract_inverted_index);
      if (abs) abstractsBySourceId.set(id, abs);
      sources.push({
        id,
        title: String(w?.title || w?.display_name || topic).trim(),
        site: String(venue).trim(),
        url,
        date: w?.publication_date || (w?.publication_year ? String(w.publication_year) : ""),
        authors,
        doi: doiRaw ? doiRaw.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "") : undefined,
        citationCount: Number(w?.cited_by_count || 0),
        providers: ["OpenAlex"],
        credibility: isPreprint ? "preprint" : "peer_reviewed",
        isPreprint
      });
    }
  }

  if (crRes.status === "fulfilled" && Array.isArray(crRes.value?.message?.items)) {
    for (const item of crRes.value.message.items) {
      const doi = typeof item?.DOI === "string" ? item.DOI.trim() : "";
      const url =
        item?.URL || (doi ? `https://doi.org/${doi}` : "");
      if (!url || !/^https?:\/\//i.test(url) || seenUrls.has(url)) continue;
      seenUrls.add(url);
      providerCounts.Crossref++;
      const id = `S${sources.length + 1}`;
      const title = Array.isArray(item?.title) && item.title[0] ? String(item.title[0]).trim() : topic;
      const venue =
        (Array.isArray(item?.["container-title"]) && item["container-title"][0]) || "Crossref";
      const isPreprint = /\barxiv\b|biorxiv|medrxiv|ssrn|preprint/i.test(`${venue} ${url}`);
      const dateParts = item?.issued?.["date-parts"]?.[0];
      const dateStr = Array.isArray(dateParts) ? dateParts.join("-") : "";
      const authors = Array.isArray(item?.author)
        ? item.author
            .map((a: any) => [a?.given, a?.family].filter(Boolean).join(" ").trim())
            .filter(Boolean)
            .slice(0, 4)
        : [];
      const rawAbs = typeof item?.abstract === "string" ? item.abstract.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
      if (rawAbs) abstractsBySourceId.set(id, rawAbs);
      sources.push({
        id,
        title,
        site: String(venue).trim(),
        url,
        date: dateStr,
        authors,
        doi: doi || undefined,
        citationCount: Number(item?.["is-referenced-by-count"] || 0),
        providers: ["Crossref"],
        credibility: isPreprint ? "preprint" : "peer_reviewed",
        isPreprint
      });
      if (sources.length >= 12) break;
    }
  }

  const buildStaticCuratedVideoCards = () => {
    const cleanTopic = String(topic || "").trim().slice(0, 80) || "Academic Research";
    const specs = [
      {
        titleAr: `محاضرة أكاديمية شاملة حول: ${cleanTopic}`,
        titleEn: `University Lecture: ${cleanTopic}`,
        channelAr: "محاضرات جامعية ومساقات مفتوحة (YouTube)",
        channelEn: "University Lectures & OpenCourseWare (YouTube)",
        suffix: resolvedLang === "ar" ? "محاضرة جامعية شرح" : "university lecture",
        tag: "Lecture" as const
      },
      {
        titleAr: `شرح مفاهيمي مبسّط: ${cleanTopic}`,
        titleEn: `Concept Explainer & Visual Breakdown: ${cleanTopic}`,
        channelAr: "شروحات علمية وبصرية (YouTube)",
        channelEn: "Science & Visual Explainers (YouTube)",
        suffix: resolvedLang === "ar" ? "شرح مبسط علمي" : "concept explained",
        tag: "Explainer" as const
      },
      {
        titleAr: `ندوة بحثية وتطبيقات عملية في ${cleanTopic}`,
        titleEn: `Research Seminar & Methodology: ${cleanTopic}`,
        channelAr: "ندوات ومناقشات بحثية (YouTube)",
        channelEn: "Academic Research Seminars (YouTube)",
        suffix: resolvedLang === "ar" ? "بحث علمي منهجية" : "research seminar tutorial",
        tag: "Lecture" as const
      },
      {
        titleAr: `دليل المراجعة وتجارب الطلبة: ${cleanTopic}`,
        titleEn: `Student Study Guide & Takeaways: ${cleanTopic}`,
        channelAr: "تجارب الطلبة وملخصات المراجعة (YouTube)",
        channelEn: "Student Study Guides & Reviews (YouTube)",
        suffix: resolvedLang === "ar" ? "ملخص مراجعة طلبة" : "study guide review",
        tag: "Student experience" as const
      }
    ];
    return specs.map((spec) => {
      const q = `${cleanTopic} ${spec.suffix}`.trim();
      const videoTitle = resolvedLang === "ar" ? spec.titleAr : spec.titleEn;
      const channelName = resolvedLang === "ar" ? spec.channelAr : spec.channelEn;
      return {
        videoId: "",
        summary: videoTitle,
        quote: "",
        platform: "YouTube",
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
        authorLabel: channelName,
        isVideo: true,
        videoTitle,
        channelName,
        channelAvatarUrl: "",
        thumbnailUrl: "",
        durationSeconds: 0,
        durationText: "YouTube",
        viewCount: 0,
        publishedAt: "",
        videoTag: spec.tag
      };
    });
  };

  if (sources.length === 0) {
    const curatedVideos = payload.includeCommunity ? buildStaticCuratedVideoCards() : [];
    const emptyBrief: ResearchBrief = {
      id: `brief_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      topic,
      englishQueryUsed: topic,
      resolvedTopicNote: "",
      language: resolvedLang,
      timeWindow: payload.timeWindow,
      level: payload.level,
      createdAt: new Date().toISOString(),
      summary:
        resolvedLang === "ar"
          ? "لم يُعثر على مراجع علمية مطابقة لهذا الموضوع في OpenAlex أو Crossref ضمن النطاق المحدد."
          : "Not found: no matching scholarly records were returned by OpenAlex or Crossref for this query.",
      themes: [],
      contradictions: [],
      notFoundAndLimits: [
        resolvedLang === "ar"
          ? "جرّب كلمات مفتاحية إنجليزية أو أوسع نطاقاً زمنياً."
          : "Try broader keywords or an expanded time window."
      ],
      researchGaps: [],
      suggestedKeywords: [topic],
      sources: [],
      providerCounts,
      community: {
        enabled: payload.includeCommunity,
        platforms: payload.includeCommunity ? ["YouTube"] : [],
        comingSoonPlatforms: [...ALL_PLATFORMS],
        fewPostsNote: "",
        themes: payload.includeCommunity
          ? [{ category: "explanations_tutorials", items: curatedVideos }]
          : [],
        realityCheck: []
      },
      qualityReport: {
        removedUnlinkedFindingsCount: 0,
        truncatedQuotesCount: 0
      }
    };
    return { brief: validateBriefQuality(emptyBrief) };
  }

  const findings = sources.slice(0, 6).map((src) => {
    const abs = abstractsBySourceId.get(src.id) || "";
    const snippet = abs ? abs.slice(0, 260) + (abs.length > 260 ? "..." : "") : "";
    return {
      claim: src.title,
      explanation:
        snippet ||
        (resolvedLang === "ar"
          ? `مرجع منشور في ${src.site}${src.date ? ` (${src.date})` : ""}${src.citationCount ? ` · الاستشهادات: ${src.citationCount}` : ""}.`
          : `Published in ${src.site}${src.date ? ` (${src.date})` : ""}${src.citationCount ? ` · Citations: ${src.citationCount}` : ""}.`),
      strength: "Single source – verify" as const,
      sources: [src]
    };
  });

  const curatedVideos = payload.includeCommunity ? buildStaticCuratedVideoCards() : [];
  const brief: ResearchBrief = {
    id: `brief_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    topic,
    englishQueryUsed: topic,
    resolvedTopicNote:
      resolvedLang === "ar"
        ? "تم جلب المراجع العلمية مباشرة من فهارس OpenAlex وCrossref (وضع الاستضافة الثابتة)."
        : "Scholarly records retrieved directly from OpenAlex and Crossref (static hosting mode).",
    language: resolvedLang,
    timeWindow: payload.timeWindow,
    level: payload.level,
    createdAt: new Date().toISOString(),
    summary:
      resolvedLang === "ar"
        ? `تم العثور على ${sources.length} مراجع علمية حقيقية متعلقة بموضوع "${topic}" من OpenAlex وCrossref.\nيمكنك فتح الروابط الموثقة أدناه لقراءة الأوراق الكاملة والتحقق من الاستشهادات.`
        : `Retrieved ${sources.length} real scholarly sources related to "${topic}" from OpenAlex and Crossref.\nOpen the verified source links below to inspect full abstracts, DOIs, and citations.`,
    themes: [
      {
        themeTitle:
          resolvedLang === "ar" ? "الأوراق والدراسات المسترجعة" : "Retrieved Scholarly Papers",
        findings
      }
    ],
    contradictions: [],
    notFoundAndLimits: [
      resolvedLang === "ar"
        ? "يعمل التلخيص بالذكاء الاصطناعي المتقدم عند تشغيل الخادم الخلفي؛ في النسخة الثابتة تُعرض المراجع المسترجعة مباشرة مع روابطها."
        : "AI cross-paper synthesis requires the backend API server; static hosting displays live retrieved scholarly records and direct DOIs."
    ],
    researchGaps: [],
    suggestedKeywords: [topic],
    sources,
    providerCounts,
    community: {
      enabled: payload.includeCommunity,
      platforms: payload.includeCommunity ? ["YouTube"] : [],
      comingSoonPlatforms: [...ALL_PLATFORMS],
      fewPostsNote: "",
      themes: payload.includeCommunity
        ? [{ category: "explanations_tutorials", items: curatedVideos }]
        : [],
      realityCheck: []
    },
    qualityReport: {
      removedUnlinkedFindingsCount: 0,
      truncatedQuotesCount: 0
    }
  };

  return { brief: validateBriefQuality(brief) };
}

export async function fetchResearchBrief(
  payload: ResearchRequestPayload,
  uiLang: BriefLanguage
): Promise<{ brief: ResearchBrief; quota?: QuotaStatus }> {
  try {
    const res = await requestJson<{ brief?: ResearchBrief | null; quota?: QuotaStatus }>(
      "/api/research/brief",
      "POST",
      payload,
      uiLang,
      RESEARCH_API_TIMEOUT_MS
    );

    if (!res || !res.brief || typeof res.brief !== "object") {
      throw new FriendlyResearchError(
        uiLang === "ar"
          ? "لم يُعد الخادم بيانات بحث صالحة. يرجى المحاولة مرة أخرى."
          : "Server did not return a valid research brief. Please try again.",
        502,
        "EMPTY_BRIEF_RESPONSE"
      );
    }

    return {
      brief: validateBriefQuality(res.brief),
      quota: res.quota
    };
  } catch (err: any) {
    const isMissingStaticApi =
      !API_BASE &&
      (err?.code === "INVALID_JSON_RESPONSE" ||
        err?.status === 404 ||
        err?.status === 405 ||
        (isStaticHostingEnv() && err?.status === 0));

    if (isMissingStaticApi) {
      return fetchStaticScholarlyFallback(payload, uiLang);
    }
    throw err;
  }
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

export async function fetchAdminOverviewApi(
  uiLang: BriefLanguage
): Promise<AdminOverviewData> {
  return requestJson<AdminOverviewData>(
    "/api/admin/overview",
    "GET",
    undefined,
    uiLang,
    STARTUP_API_TIMEOUT_MS
  );
}

export async function deleteAdminPostApi(
  postId: string,
  uiLang: BriefLanguage
): Promise<void> {
  await requestJson(
    `/api/admin/posts/${encodeURIComponent(postId)}`,
    "DELETE",
    undefined,
    uiLang,
    STARTUP_API_TIMEOUT_MS
  );
}

export async function patchAdminUserApi(
  userId: string,
  patch: { verified?: boolean; isProfessor?: boolean; academicTitle?: string },
  uiLang: BriefLanguage
): Promise<AdminOverviewUser> {
  const res = await requestJson<{ ok: boolean; user: AdminOverviewUser }>(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    "PATCH",
    patch,
    uiLang,
    STARTUP_API_TIMEOUT_MS
  );
  return res.user;
}
