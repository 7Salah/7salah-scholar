import { getFreshIdToken } from "../lib/firebase";
import {
  API_BASE,
  DEFAULT_FETCH_TIMEOUT_MS,
  fetchWithTimeout,
  formatApiDiagnostic,
  hasConfiguredApiBackend,
  isStaticHostingEnv,
  readSwrCache,
  resolveApiUrl,
  writeSwrCache
} from "../lib/swrFetch";
import { getStrings } from "./i18n";
import { loadHistory, validateBriefQuality } from "./quality";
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
        lang === "ar" ? "انتهت مهلة الاتصال بالخادم (HTTP 408)." : "Request timed out (HTTP 408).",
        408,
        "TIMEOUT"
      );
    }
    const netMsg = formatApiDiagnostic(
      {
        status: 0,
        code: "NETWORK_ERROR",
        message:
          lang === "ar"
            ? "تعذّر الاتصال بالخادم الخلفي (تحقق من تشغيل الخادم وإعدادات CORS)."
            : "Could not reach backend server (check server status or CORS)."
      },
      lang
    );
    throw new FriendlyResearchError(netMsg, 0, "NETWORK_ERROR");
  } finally {
    if (timer) clearTimeout(timer);
  }

  const rawText = await response.text().catch(() => "");
  const trimmed = rawText.trim();
  if (trimmed.startsWith("<")) {
    const htmlCode = "STATIC_HTML_RESPONSE";
    const diag = formatApiDiagnostic(
      {
        status: response.status,
        code: htmlCode,
        isHtmlFallback: true,
        message: response.ok ? "Unexpected HTML response" : `HTTP ${response.status}`
      },
      lang
    );
    throw new FriendlyResearchError(diag, response.status || 404, htmlCode);
  }

  let data: any = null;
  if (trimmed) {
    try {
      data = JSON.parse(trimmed);
    } catch {
      const parseMsg = formatApiDiagnostic(
        {
          status: response.status,
          code: "INVALID_JSON_RESPONSE",
          message: response.ok ? "Invalid JSON response" : `HTTP ${response.status}`
        },
        lang
      );
      throw new FriendlyResearchError(
        parseMsg,
        response.status || 502,
        "INVALID_JSON_RESPONSE"
      );
    }
  }

  if (!response.ok) {
    const rawMsg =
      typeof data?.error === "string" && data.error.trim()
        ? data.error.trim()
        : typeof data?.message === "string" && data.message.trim()
          ? data.message.trim()
          : `HTTP ${response.status}`;
    const code =
      typeof data?.code === "string" && data.code.trim()
        ? data.code.trim()
        : `HTTP_${response.status}`;
    const diag = formatApiDiagnostic(
      { status: response.status, code, message: rawMsg },
      lang
    );
    throw new FriendlyResearchError(diag, response.status, code, data?.quota);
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

function extractValidYtId(raw: unknown): string {
  const s = String(raw || "").trim();
  const direct = s.match(/^[A-Za-z0-9_-]{11}$/);
  if (direct) return direct[0];
  const watch = s.match(/[?&]v=([A-Za-z0-9_-]{11})/);
  if (watch) return watch[1];
  const short = s.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
  return short ? short[1] : "";
}

function formatSecondsShort(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

async function fetchStaticYouTubeVideos(
  topic: string,
  lang: BriefLanguage
): Promise<{ items: CommunityItem[]; reachedAnyMirror: boolean }> {
  const ytQuery = `${topic} ${lang === "ar" ? "محاضرة شرح" : "lecture explained"}`.trim();
  const endpoints = [
    {
      kind: "piped" as const,
      url: `https://pipedapi.kavin.rocks/search?q=${encodeURIComponent(ytQuery)}&filter=videos`
    },
    {
      kind: "piped" as const,
      url: `https://pipedapi.adminforge.de/search?q=${encodeURIComponent(ytQuery)}&filter=videos`
    },
    {
      kind: "invidious" as const,
      url: `https://inv.nadeko.net/api/v1/search?q=${encodeURIComponent(ytQuery)}&type=video`
    },
    {
      kind: "invidious" as const,
      url: `https://invidious.nerdvpn.de/api/v1/search?q=${encodeURIComponent(ytQuery)}&type=video`
    }
  ];

  const settled = await Promise.allSettled(
    endpoints.map(async (ep) => {
      const res = await fetchWithTimeout(ep.url, { headers: { Accept: "application/json" } }, 4500);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const rows = ep.kind === "piped" ? json?.items : json;
      if (!Array.isArray(rows)) throw new Error("Unexpected payload");
      const out: CommunityItem[] = [];
      for (const row of rows) {
        if (ep.kind === "piped") {
          const vid = extractValidYtId(row?.url);
          const title = String(row?.title || "").trim();
          const dur = Number(row?.duration || 0);
          if (!vid || !title || (dur > 0 && dur < 120)) continue;
          const channel = String(row?.uploaderName || "YouTube").trim();
          out.push({
            summary: title,
            quote: "",
            platform: "YouTube",
            url: `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`,
            videoId: vid,
            authorLabel: channel,
            isVideo: true,
            videoTitle: title,
            channelName: channel,
            channelAvatarUrl:
              typeof row?.uploaderAvatar === "string" && /^https?:\/\//i.test(row.uploaderAvatar)
                ? row.uploaderAvatar
                : "",
            thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(vid)}/hqdefault.jpg`,
            durationSeconds: dur > 0 ? dur : undefined,
            durationText: dur > 0 ? formatSecondsShort(dur) : undefined,
            viewCount: Number(row?.views || 0) || undefined,
            publishedAt: typeof row?.uploadedDate === "string" ? row.uploadedDate : "",
            videoTag: "Explainer"
          });
        } else {
          if (row?.type && row.type !== "video") continue;
          const vid = extractValidYtId(row?.videoId);
          const title = String(row?.title || "").trim();
          const dur = Number(row?.lengthSeconds || 0);
          if (!vid || !title || (dur > 0 && dur < 120)) continue;
          const channel = String(row?.author || "YouTube").trim();
          out.push({
            summary: title,
            quote: "",
            platform: "YouTube",
            url: `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`,
            videoId: vid,
            authorLabel: channel,
            isVideo: true,
            videoTitle: title,
            channelName: channel,
            thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(vid)}/hqdefault.jpg`,
            durationSeconds: dur > 0 ? dur : undefined,
            durationText: dur > 0 ? formatSecondsShort(dur) : undefined,
            viewCount: Number(row?.viewCount || 0) || undefined,
            publishedAt: row?.published
              ? new Date(Number(row.published) * 1000).toISOString()
              : "",
            videoTag: "Explainer"
          });
        }
        if (out.length >= 6) break;
      }
      return out;
    })
  );

  let reachedAnyMirror = false;
  const seenIds = new Set<string>();
  const combined: CommunityItem[] = [];
  for (const r of settled) {
    if (r.status === "fulfilled") {
      reachedAnyMirror = true;
      for (const item of r.value) {
        if (item.videoId && !seenIds.has(item.videoId)) {
          seenIds.add(item.videoId);
          combined.push(item);
        }
      }
    }
  }
  return { items: combined.slice(0, 6), reachedAnyMirror };
}

function isFrenchUi(): boolean {
  return typeof document !== "undefined" && document.documentElement.lang === "fr";
}

function getFallbackNoticeText(
  mode: "cache" | "no_api_key" | "direct_search",
  lang: BriefLanguage
): string {
  if (mode === "cache") {
    if (lang === "ar") {
      return "تم عرض النتيجة المحفوظة مؤقتاً لعدم توفر التلخيص الآلي حالياً، مع إتاحة روابط البحث المباشرة أدناه.";
    }
    if (isFrenchUi()) {
      return "Résultat en cache affiché car la synthèse IA est momentanément indisponible, avec liens de recherche directe.";
    }
    return "Showing cached brief while AI summarization is unavailable, with direct search links below.";
  }
  if (lang === "ar") {
    return "التلخيص بالذكاء الاصطناعي غير متاح حالياً على الخادم؛ تم البحث في المصادر المفتوحة المتاحة وتوفير روابط البحث المباشرة للمنصات والفيديوهات.";
  }
  if (isFrenchUi()) {
    return "La synthèse IA est momentanément indisponible ; résultats issus des bases ouvertes avec liens directs vers les plateformes et vidéos.";
  }
  return "AI summarization is currently unavailable on the server; showing retrieved open-database results alongside direct video and platform search links.";
}

function shouldFallbackFromResearchError(err: any): boolean {
  const code = String(err?.code || "").toUpperCase();
  const status = Number(err?.status || 0);
  if (
    code === "DAILY_LIMIT_REACHED" ||
    code === "DISPOSABLE_EMAIL" ||
    code === "INVALID_TOKEN" ||
    code === "RATE_LIMIT" ||
    code === "RATE_LIMIT_IP" ||
    status === 429 ||
    status === 401 ||
    status === 403
  ) {
    return false;
  }
  if (
    code === "MISSING_API_KEY" ||
    code === "STATIC_HTML_RESPONSE" ||
    code === "INVALID_JSON_RESPONSE" ||
    code === "EMPTY_BRIEF_RESPONSE" ||
    code === "TIMEOUT" ||
    code === "NETWORK_ERROR" ||
    status >= 500 ||
    status === 404 ||
    status === 405 ||
    status === 408 ||
    status === 0
  ) {
    return true;
  }
  return /MISSING_API_KEY|GEMINI_API_KEY/i.test(String(err?.message || ""));
}

function findHistoryBriefMatch(topic: string, uiLang: BriefLanguage): ResearchBrief | null {
  const normalized = topic.trim().toLowerCase();
  if (!normalized) return null;
  const entries = loadHistory();
  const match =
    entries.find(
      (e) =>
        e.brief.topic.trim().toLowerCase() === normalized &&
        e.brief.language === uiLang
    ) ||
    entries.find((e) => e.brief.topic.trim().toLowerCase() === normalized);
  return match?.brief || null;
}

function buildClientFallbackFollowUp(
  brief: ResearchBrief,
  question: string,
  uiLang: BriefLanguage
) {
  const tokens = question
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const matches: Array<{ claim: string; explanation: string; sourceIds: string[] }> = [];
  for (const th of brief.themes || []) {
    for (const f of th.findings || []) {
      const hay = `${f.claim} ${f.explanation}`.toLowerCase();
      if (tokens.some((tok) => hay.includes(tok))) {
        matches.push({
          claim: f.claim,
          explanation: f.explanation,
          sourceIds: (f.sources || []).map((s) => s.id).filter(Boolean)
        });
      }
    }
  }
  if (matches.length > 0) {
    const top = matches.slice(0, 2);
    const lines = top.map((m) => (m.explanation ? `• ${m.claim}: ${m.explanation}` : `• ${m.claim}`));
    return {
      answer:
        (uiLang === "ar"
          ? "نتائج مطابقة من المصادر المحفوظة:\n"
          : "Matching points from your saved brief sources:\n") + lines.join("\n"),
      foundInBrief: true,
      suggestedNewSearchQuery: question,
      citedSourceIds: Array.from(new Set(top.flatMap((m) => m.sourceIds))).slice(0, 5)
    };
  }
  return {
    answer:
      uiLang === "ar"
        ? "المحادثة الذكية غير متاحة حالياً لعدم ضبط خدمة الذكاء الاصطناعي؛ يمكنك مراجعة المصادر المرفقة أو تشغيل بحث جديد."
        : isFrenchUi()
          ? "Le chat IA est momentanément indisponible ; consultez les sources listées ci-dessus ou lancez une nouvelle recherche."
          : "AI follow-up Q&A is currently unavailable; review the listed sources above or run a new search.",
    foundInBrief: false,
    suggestedNewSearchQuery: question,
    citedSourceIds: [] as string[]
  };
}

function buildClientFallbackStudyPlan(brief: ResearchBrief, uiLang: BriefLanguage): StudyPlan {
  const sources = Array.isArray(brief.sources) ? brief.sources : [];
  const themes = Array.isArray(brief.themes) ? brief.themes : [];
  const steps: StudyPlan["steps"] = [];

  if (sources.length > 0) {
    const first = sources.slice(0, 2);
    steps.push({
      stepNumber: 1,
      title:
        uiLang === "ar"
          ? "قراءة المراجع الأساسية الأولى"
          : isFrenchUi()
            ? "Lire les premières références clés"
            : "Read top retrieved papers",
      goal:
        uiLang === "ar"
          ? `فهم الإطار العام لموضوع "${brief.topic}" من أهم المصادر المسترجعة.`
          : `Build a grounded foundation on "${brief.topic}" from the top retrieved sources.`,
      readingFocus: first.map((s) => s.title).join(" · "),
      estimatedMinutes: 25,
      sourceIds: first.map((s) => s.id)
    });
  }

  themes.slice(0, 2).forEach((th) => {
    const ids = Array.from(
      new Set(th.findings.flatMap((f) => f.sources.map((s) => s.id)).filter(Boolean))
    ).slice(0, 4);
    steps.push({
      stepNumber: steps.length + 1,
      title: th.themeTitle,
      goal:
        uiLang === "ar"
          ? "مراجعة النتائج والروابط العلمية المرتبطة بهذا المحور."
          : "Review the findings and verified links grouped under this theme.",
      readingFocus:
        th.findings
          .slice(0, 2)
          .map((f) => f.claim)
          .join(" · ") || brief.topic,
      estimatedMinutes: 30,
      sourceIds: ids
    });
  });

  if (sources.length > 2) {
    const extra = sources.slice(2, 6);
    steps.push({
      stepNumber: steps.length + 1,
      title:
        uiLang === "ar"
          ? "مقارنة المصادر الإضافية والاستشهادات"
          : "Cross-check additional citations and dates",
      goal:
        uiLang === "ar"
          ? "التحقق من حداثة الأبحاث وعدد الاستشهادات وحالة التحكيم."
          : "Compare publication years, citation counts, and peer-review status.",
      readingFocus: extra.map((s) => s.site).slice(0, 3).join(" · "),
      estimatedMinutes: 20,
      sourceIds: extra.map((s) => s.id)
    });
  }

  if (steps.length === 0) {
    steps.push({
      stepNumber: 1,
      title: uiLang === "ar" ? "البدء بروابط البحث المباشرة" : "Start with direct academic links",
      goal:
        uiLang === "ar"
          ? `استخدم روابط البحث المباشرة لجمع الأوراق حول "${brief.topic}".`
          : `Use the direct search links to gather primary papers on "${brief.topic}".`,
      readingFocus: brief.topic,
      estimatedMinutes: 20,
      sourceIds: []
    });
  }

  return {
    overview:
      uiLang === "ar"
        ? `خطة دراسة مرتّبة مبنية على ${sources.length} مصدراً مسترجعاً لموضوع "${brief.topic}".`
        : `Step-by-step reading plan built from ${sources.length} retrieved sources for "${brief.topic}".`,
    steps
  };
}

async function fetchStaticScholarlyFallback(
  payload: ResearchRequestPayload,
  uiLang: BriefLanguage,
  fallbackMode: "no_api_key" | "direct_search" = "direct_search"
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

  const [oaRes, crRes, ytRes, seAcadRes, seSoRes, hnRes, redditRes] = await Promise.allSettled([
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
    payload.includeCommunity && wantedPlatforms.has("YouTube")
      ? fetchStaticYouTubeVideos(topic, resolvedLang)
      : Promise.resolve({ items: [] as CommunityItem[], reachedAnyMirror: true }),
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

  if (ytRes.status === "fulfilled" && Array.isArray(ytRes.value?.items)) {
    for (const vItem of ytRes.value.items) {
      if (!vItem.url || seenCommunityUrls.has(vItem.url)) continue;
      seenCommunityUrls.add(vItem.url);
      platformItems.push(vItem);
    }
  }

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

  const redditBlocked =
    payload.includeCommunity &&
    wantedPlatforms.has("Reddit") &&
    (redditRes.status === "rejected" || redditRes.value === null);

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

  const ytBlocked =
    payload.includeCommunity &&
    wantedPlatforms.has("YouTube") &&
    (ytRes.status === "rejected" ||
      (ytRes.status === "fulfilled" && !ytRes.value.reachedAnyMirror));

  const limitedPlatforms: string[] = [];
  if (ytBlocked) limitedPlatforms.push("YouTube");
  if (redditBlocked) limitedPlatforms.push("Reddit");

  const staticFewPostsNote =
    limitedPlatforms.length > 0
      ? resolvedLang === "ar"
        ? `بعض المنصات (${limitedPlatforms.join("، ")}) تعذّر جلبها مباشرة من المتصفح بسبب قيود CORS/الشبكة في النسخة الساكنة؛ استخدم أزرار «ابحث في ...» أدناه لفتح النتائج الحقيقية مباشرة.`
        : `Some platforms (${limitedPlatforms.join(", ")}) could not be fetched directly from the browser due to CORS/network limits in static mode; use the direct search buttons below.`
      : "";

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
        fewPostsNote: staticFewPostsNote,
        themes: communityThemes,
        realityCheck: []
      },
      qualityReport: {
        removedUnlinkedFindingsCount: 0,
        truncatedQuotesCount: 0
      },
      fallbackMode,
      fallbackNotice: getFallbackNoticeText(fallbackMode, resolvedLang)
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
      fewPostsNote: staticFewPostsNote,
      themes: communityThemes,
      realityCheck: []
    },
    qualityReport: {
      removedUnlinkedFindingsCount: 0,
      truncatedQuotesCount: 0
    },
    fallbackMode,
    fallbackNotice: getFallbackNoticeText(fallbackMode, resolvedLang)
  };

  return { brief: validateBriefQuality(brief) };
}

export async function fetchResearchBrief(
  payload: ResearchRequestPayload,
  uiLang: BriefLanguage
): Promise<{ brief: ResearchBrief; quota?: QuotaStatus }> {
  const swrKey = buildBriefSwrKey(payload, uiLang);
  if (!hasConfiguredApiBackend()) {
    const staticRes = await fetchStaticScholarlyFallback(payload, uiLang, "direct_search");
    writeSwrCache(swrKey, staticRes.brief);
    return staticRes;
  }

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
      (err?.code === "STATIC_HTML_RESPONSE" ||
        err?.code === "INVALID_JSON_RESPONSE" ||
        err?.status === 404 ||
        err?.status === 405 ||
        (isStaticHostingEnv() && err?.status === 0));

    if (err?.code === "OFFLINE") {
      const cachedBrief =
        readCachedResearchBrief(payload, uiLang) ||
        findHistoryBriefMatch(payload.topic, uiLang);
      if (cachedBrief) {
        return {
          brief: {
            ...cachedBrief,
            fallbackMode: "cache",
            fallbackNotice: getFallbackNoticeText("cache", cachedBrief.language)
          }
        };
      }
      throw err;
    }

    if (isMissingStaticApi || shouldFallbackFromResearchError(err)) {
      const existingCached =
        readCachedResearchBrief(payload, uiLang) ||
        findHistoryBriefMatch(payload.topic, uiLang);
      if (existingCached && existingCached.sources.length > 0 && !existingCached.fallbackMode) {
        return {
          brief: {
            ...existingCached,
            fallbackMode: "cache",
            fallbackNotice: getFallbackNoticeText("cache", existingCached.language)
          }
        };
      }
      const mode: "no_api_key" | "direct_search" =
        err?.code === "MISSING_API_KEY" || /MISSING_API_KEY|GEMINI_API_KEY/i.test(String(err?.message || ""))
          ? "no_api_key"
          : "direct_search";
      const staticRes = await fetchStaticScholarlyFallback(payload, uiLang, mode);
      if (staticRes.brief.sources.length > 0) {
        writeSwrCache(swrKey, staticRes.brief);
        return staticRes;
      }
      if (existingCached) {
        return {
          brief: {
            ...existingCached,
            fallbackMode: "cache",
            fallbackNotice: getFallbackNoticeText("cache", existingCached.language)
          }
        };
      }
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
  if (!hasConfiguredApiBackend()) {
    return {
      level: targetLevel,
      summary: brief.summary,
      themes: brief.themes,
      contradictions: brief.contradictions,
      notFoundAndLimits: brief.notFoundAndLimits,
      researchGaps: brief.researchGaps
    };
  }
  try {
    return await requestJson<LevelVariant>(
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
  } catch (err: any) {
    if (shouldFallbackFromResearchError(err)) {
      return {
        level: targetLevel,
        summary: brief.summary,
        themes: brief.themes,
        contradictions: brief.contradictions,
        notFoundAndLimits: brief.notFoundAndLimits,
        researchGaps: brief.researchGaps
      };
    }
    throw err;
  }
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
  if (!hasConfiguredApiBackend()) {
    return buildClientFallbackFollowUp(brief, question, uiLang);
  }
  try {
    return await requestJson(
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
  } catch (err: any) {
    if (shouldFallbackFromResearchError(err)) {
      return buildClientFallbackFollowUp(brief, question, uiLang);
    }
    throw err;
  }
}

export async function generateStudyPlan(
  brief: ResearchBrief,
  uiLang: BriefLanguage
): Promise<StudyPlan> {
  if (!hasConfiguredApiBackend()) {
    return buildClientFallbackStudyPlan(brief, uiLang);
  }
  try {
    const res = await requestJson<{ plan?: StudyPlan } & Partial<StudyPlan>>(
      "/api/research/study-plan",
      "POST",
      { brief, uiLang },
      uiLang,
      RESEARCH_API_TIMEOUT_MS
    );
    if (res && "plan" in res && res.plan) {
      return res.plan;
    }
    return res as StudyPlan;
  } catch (err: any) {
    if (shouldFallbackFromResearchError(err)) {
      return buildClientFallbackStudyPlan(brief, uiLang);
    }
    throw err;
  }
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
