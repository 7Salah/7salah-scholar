import { getFreshIdToken } from "../lib/firebase";
import {
  DEFAULT_FETCH_TIMEOUT_MS,
  fetchWithTimeout,
  readSwrCache,
  writeSwrCache
} from "../lib/swrFetch";
import { getStrings } from "./i18n";
import { validateBriefQuality } from "./quality";
import {
  AcademicSource,
  AdminInstitutionItem,
  AdminMetrics,
  AdminOverviewData,
  AdminOverviewPost,
  AdminOverviewUser,
  ALL_PLATFORMS,
  BriefLanguage,
  CommunityItem,
  CommunityTheme,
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

const STARTUP_API_TIMEOUT_MS = DEFAULT_FETCH_TIMEOUT_MS;
const RESEARCH_API_TIMEOUT_MS = 30000;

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
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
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

export function buildBriefSwrKey(
  payload: Pick<
    ResearchRequestPayload,
    "topic" | "timeWindow" | "level" | "includeCommunity" | "platforms" | "lang"
  >,
  uiLang: BriefLanguage
): string {
  const normalizedPlatforms = [...(payload.platforms || [])].sort().join(",");
  return `brief_v2_${uiLang}_${payload.timeWindow}_${payload.level}_${
    payload.includeCommunity ? "1" : "0"
  }_${normalizedPlatforms}_${payload.topic.trim().toLowerCase()}`;
}

export function readCachedResearchBrief(
  payload: ResearchRequestPayload,
  uiLang: BriefLanguage
): ResearchBrief | null {
  if (!payload.topic || payload.topic.trim().length < 2) return null;
  const cached = readSwrCache<ResearchBrief>(buildBriefSwrKey(payload, uiLang));
  if (!cached) return null;
  try {
    return validateBriefQuality(cached);
  } catch {
    return null;
  }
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
  const selectedPlatforms =
    payload.includeCommunity && payload.platforms?.length
      ? payload.platforms
      : payload.includeCommunity
        ? [...ALL_PLATFORMS]
        : [];
  const wantedPlatforms = new Set(selectedPlatforms);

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

  const [oaRes, crRes, seAcadRes, seSoRes, hnRes, redditRes] = await Promise.allSettled([
    fetchWithTimeout(
      `https://api.openalex.org/works?${openAlexParams.toString()}`,
      undefined,
      DEFAULT_FETCH_TIMEOUT_MS
    ).then((r) => (r.ok ? r.json() : null)),
    fetchWithTimeout(
      `https://api.crossref.org/works?${crossrefParams.toString()}`,
      undefined,
      DEFAULT_FETCH_TIMEOUT_MS
    ).then((r) => (r.ok ? r.json() : null)),
    payload.includeCommunity && wantedPlatforms.has("Stack Exchange")
      ? fetchWithTimeout(
          `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&site=academia&pagesize=4&q=${encodeURIComponent(topic)}`,
          undefined,
          DEFAULT_FETCH_TIMEOUT_MS
        ).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
    payload.includeCommunity && wantedPlatforms.has("Stack Exchange")
      ? fetchWithTimeout(
          `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&site=stackoverflow&pagesize=4&q=${encodeURIComponent(topic)}`,
          undefined,
          DEFAULT_FETCH_TIMEOUT_MS
        ).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
    payload.includeCommunity && wantedPlatforms.has("Forums")
      ? fetchWithTimeout(
          `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(topic)}&tags=story&hitsPerPage=5`,
          undefined,
          DEFAULT_FETCH_TIMEOUT_MS
        ).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
    payload.includeCommunity && wantedPlatforms.has("Reddit")
      ? fetchWithTimeout(
          `https://www.reddit.com/search.json?q=${encodeURIComponent(topic)}&sort=relevance&limit=5&raw_json=1`,
          undefined,
          DEFAULT_FETCH_TIMEOUT_MS
        ).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null)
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

  const platformItems: CommunityItem[] = [];
  const seenCommunityUrls = new Set<string>();

  for (const [siteLabel, seRes] of [
    ["academia", seAcadRes],
    ["stackoverflow", seSoRes]
  ] as const) {
    if (seRes.status === "fulfilled" && Array.isArray(seRes.value?.items)) {
      for (const row of seRes.value.items) {
        const url = typeof row?.link === "string" ? row.link.trim() : "";
        const title = typeof row?.title === "string" ? row.title.replace(/<[^>]+>/g, "").trim() : "";
        if (!url || !title || seenCommunityUrls.has(url)) continue;
        seenCommunityUrls.add(url);
        const tags = Array.isArray(row?.tags) ? row.tags.slice(0, 3).join(" · ") : "";
        platformItems.push({
          summary: title,
          quote: tags ? `${siteLabel}: ${tags}` : siteLabel,
          platform: "Stack Exchange",
          url,
          authorLabel: String(row?.owner?.display_name || `Stack Exchange (${siteLabel})`),
          isVideo: false,
          videoTitle: title,
          channelName: `Stack Exchange · ${siteLabel}`,
          publishedAt: row?.creation_date
            ? new Date(Number(row.creation_date) * 1000).toISOString()
            : "",
          score: Number(row?.score || 0),
          commentsCount: Number(row?.answer_count || 0),
          subtitle: siteLabel === "academia" ? "Academia Q&A" : "Technical Q&A"
        });
      }
    }
  }

  if (hnRes.status === "fulfilled" && Array.isArray(hnRes.value?.hits)) {
    for (const hit of hnRes.value.hits) {
      const url =
        (typeof hit?.url === "string" && /^https?:\/\//i.test(hit.url) ? hit.url : "") ||
        (hit?.objectID
          ? `https://news.ycombinator.com/item?id=${encodeURIComponent(String(hit.objectID))}`
          : "");
      const title = typeof hit?.title === "string" ? hit.title.trim() : "";
      if (!url || !title || seenCommunityUrls.has(url)) continue;
      seenCommunityUrls.add(url);
      platformItems.push({
        summary: title,
        quote: hit?.author ? String(hit.author) : "",
        platform: "Forums",
        url,
        authorLabel: String(hit?.author || "Hacker News"),
        isVideo: false,
        videoTitle: title,
        channelName: "Hacker News Forum",
        publishedAt: typeof hit?.created_at === "string" ? hit.created_at : "",
        score: Number(hit?.points || 0),
        commentsCount: Number(hit?.num_comments || 0),
        subtitle: "Hacker News"
      });
    }
  }

  if (redditRes.status === "fulfilled" && Array.isArray(redditRes.value?.data?.children)) {
    for (const ch of redditRes.value.data.children) {
      const p = ch?.data;
      const url = p?.permalink
        ? `https://www.reddit.com${p.permalink}`
        : typeof p?.url === "string"
          ? p.url
          : "";
      const title = typeof p?.title === "string" ? p.title.trim() : "";
      if (!url || !title || p?.over_18 || seenCommunityUrls.has(url)) continue;
      seenCommunityUrls.add(url);
      const subreddit = String(p?.subreddit_name_prefixed || "Reddit");
      platformItems.push({
        summary: title,
        quote: typeof p?.selftext === "string" ? p.selftext.slice(0, 140) : "",
        platform: "Reddit",
        url,
        authorLabel: subreddit,
        isVideo: false,
        videoTitle: title,
        channelName: subreddit,
        publishedAt: p?.created_utc ? new Date(Number(p.created_utc) * 1000).toISOString() : "",
        score: Number(p?.score || 0),
        commentsCount: Number(p?.num_comments || 0),
        subtitle: subreddit
      });
    }
  }

  const communityThemes: CommunityTheme[] =
    payload.includeCommunity && platformItems.length > 0
      ? [{ category: "debates", items: platformItems }]
      : [];

  if (sources.length === 0) {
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
        platforms: selectedPlatforms,
        topicQuery: topic,
        fewPostsNote: "",
        themes: communityThemes,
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

  const brief: ResearchBrief = {
    id: `brief_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    topic,
    englishQueryUsed: topic,
    resolvedTopicNote:
      resolvedLang === "ar"
        ? "تم جلب المراجع العلمية والنقاشات عبر واجهات البحث المفتوحة (OpenAlex وCrossref وStack Exchange والمنتديات)."
        : "Scholarly records and platform discussions retrieved directly via open search APIs.",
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
        ? "يعمل التلخيص بالذكاء الاصطناعي المتقدم عند تشغيل الخادم الخلفي؛ وتُعرض المراجع والنقاشات المسترجعة مباشرة مع روابطها."
        : "AI cross-paper synthesis requires the backend API server; direct retrieved scholarly records and discussions are displayed below."
    ],
    researchGaps: [],
    suggestedKeywords: [topic],
    sources,
    providerCounts,
    community: {
      enabled: payload.includeCommunity,
      platforms: selectedPlatforms,
      topicQuery: topic,
      fewPostsNote: "",
      themes: communityThemes,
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
  const swrKey = buildBriefSwrKey(payload, uiLang);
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

    const validated = validateBriefQuality(res.brief);
    writeSwrCache(swrKey, validated);
    return {
      brief: validated,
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
      const staticRes = await fetchStaticScholarlyFallback(payload, uiLang);
      writeSwrCache(swrKey, staticRes.brief);
      return staticRes;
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

export async function patchAdminPostApi(
  postId: string,
  patch: { pinned?: boolean },
  uiLang: BriefLanguage
): Promise<AdminOverviewPost> {
  const res = await requestJson<{ ok: boolean; post: AdminOverviewPost }>(
    `/api/admin/posts/${encodeURIComponent(postId)}`,
    "PATCH",
    patch,
    uiLang,
    STARTUP_API_TIMEOUT_MS
  );
  return res.post;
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
  patch: {
    verified?: boolean;
    influentialVerified?: boolean | null;
    isProfessor?: boolean;
    isModerator?: boolean;
    banned?: boolean;
    academicTitle?: string;
  },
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

export async function fetchAdminInstitutionsApi(
  uiLang: BriefLanguage,
  search?: string
): Promise<AdminInstitutionItem[]> {
  const qs = new URLSearchParams({ limit: "80" });
  if (search?.trim()) qs.set("q", search.trim());
  const res = await requestJson<{ institutions?: AdminInstitutionItem[] }>(
    `/api/institutions?${qs.toString()}`,
    "GET",
    undefined,
    uiLang,
    STARTUP_API_TIMEOUT_MS
  );
  return Array.isArray(res.institutions) ? res.institutions : [];
}

export async function updateAdminInstitutionApi(
  id: number | string,
  patch: Partial<Pick<AdminInstitutionItem, "isFeatured" | "isVerified" | "officialWebsite" | "nameAr" | "nameFr" | "descriptionAr">>,
  uiLang: BriefLanguage
): Promise<AdminInstitutionItem> {
  const res = await requestJson<{ institution: AdminInstitutionItem }>(
    `/api/admin/institutions/${encodeURIComponent(String(id))}`,
    "PUT",
    patch,
    uiLang,
    STARTUP_API_TIMEOUT_MS
  );
  return res.institution;
}

export async function createAdminInstitutionApi(
  payload: {
    nameAr: string;
    nameFr: string;
    shortName: string;
    institutionType: string;
    wilayaCode: string;
    officialWebsite?: string;
    descriptionAr?: string;
  },
  uiLang: BriefLanguage
): Promise<AdminInstitutionItem> {
  const res = await requestJson<{ institution: AdminInstitutionItem }>(
    "/api/admin/institutions",
    "POST",
    payload,
    uiLang,
    STARTUP_API_TIMEOUT_MS
  );
  return res.institution;
}
