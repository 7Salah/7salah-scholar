import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import type { Express, Request, Response, NextFunction } from "express";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "./db/index.ts";
import {
  institutions,
  institutionMembers,
  profiles,
  studentMemory,
  studyRooms,
  users,
  type InstitutionFacultyJson
} from "./db/schema.ts";
import { getOrCreateUser, isSqlAdmin } from "./db/users.ts";
import { adminAuth } from "./lib/firebase-admin.ts";
import { isDisposableEmail } from "./lib/disposable-emails.ts";
import { createInstitutionMembershipHandlers } from "./lib/institutionMembershipAuthz.ts";
import { requireAuth, type AuthRequest } from "./middleware/auth.ts";
import { isConfiguredAdminEmail } from "./account-routes.ts";
import { seedInstitutions } from "../scripts/seed-institutions.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const MEDIA_ROOT = path.resolve(PUBLIC_DIR, "institution-media");
const GEO_FILE = path.join(ROOT_DIR, "data", "algerian-geo-2026.json");
const COMPILED_DATA_FILE = path.join(ROOT_DIR, "data", "algerian-institutions.json");

interface OfficialWilaya {
  code: string;
  codeNum: number;
  ar: string;
  fr: string;
  region: string;
  isSouth: boolean;
  created: number;
  law: string;
  motherWilayaCode: string | null;
  capitalCommuneCode: string | null;
  communesCount: number;
}

interface OfficialCommune {
  code: string;
  wilayaCode: string;
  wilayaCode48: string;
  wilayaCode58: string;
  ar: string;
  fr: string;
  daira: string;
  postalCode: string;
}

interface OfficialGeoDataset {
  metadata: {
    country: string;
    countryAr: string;
    standard: string;
    totalWilayas: number;
    totalCommunes: number;
    lastUpdated: string;
    sources: Array<{ titleAr: string; titleFr: string; ref: string }>;
  };
  wilayas: OfficialWilaya[];
  communes: OfficialCommune[];
}

const GEO_DATA: OfficialGeoDataset = fs.existsSync(GEO_FILE)
  ? JSON.parse(fs.readFileSync(GEO_FILE, "utf8"))
  : {
      metadata: {
        country: "Algeria",
        countryAr: "الجزائر",
        standard: "2026-69-wilayas-1541-communes",
        totalWilayas: 0,
        totalCommunes: 0,
        lastUpdated: "2026-08-21",
        sources: []
      },
      wilayas: [],
      communes: []
    };

const WILAYAS_BY_CODE = new Map<string, OfficialWilaya>();
for (const w of GEO_DATA.wilayas) WILAYAS_BY_CODE.set(w.code, w);

const COMMUNES_BY_CODE = new Map<string, OfficialCommune>();
const COMMUNES_BY_WILAYA = new Map<string, OfficialCommune[]>();
for (const c of GEO_DATA.communes) {
  COMMUNES_BY_CODE.set(c.code, c);
  const arr = COMMUNES_BY_WILAYA.get(c.wilayaCode) || [];
  arr.push(c);
  COMMUNES_BY_WILAYA.set(c.wilayaCode, arr);
}

const COMPILED_COMMUNE_BY_SLUG = new Map<string, { communeCode: string; communeAr: string; communeFr: string }>();
const COMPILED_INSTITUTIONS: Array<{
  id: number;
  slug: string;
  supabaseId: string | null;
  nameAr: string;
  nameFr: string;
  shortName: string;
  institutionType: string;
  historicalType: string;
  wilayaCode: string;
  wilayaAr: string;
  wilayaFr: string;
  region: string;
  isSouth: boolean;
  cityAr: string;
  cityFr: string;
  officialWebsite: string | null;
  logoPath: string | null;
  coverPath: string | null;
  galleryPaths: string[];
  descriptionAr: string;
  descriptionFr: string;
  faculties: InstitutionFacultyJson[];
  academicLevels: string[];
  establishedYear: number | null;
  isFeatured: boolean;
  isVerified: boolean;
  officialSource: string;
  memberCount: number;
}> = [];

if (fs.existsSync(COMPILED_DATA_FILE)) {
  try {
    const compiledList = JSON.parse(fs.readFileSync(COMPILED_DATA_FILE, "utf8"));
    if (Array.isArray(compiledList)) {
      compiledList.forEach((item, idx) => {
        if (item?.slug && item?.communeCode) {
          COMPILED_COMMUNE_BY_SLUG.set(item.slug, {
            communeCode: String(item.communeCode),
            communeAr: String(item.communeAr || ""),
            communeFr: String(item.communeFr || "")
          });
        }
        if (item?.slug) {
          COMPILED_INSTITUTIONS.push({
            id: Number(item.id) || idx + 1,
            slug: String(item.slug),
            supabaseId: item.supabaseId ? String(item.supabaseId) : null,
            nameAr: String(item.nameAr || ""),
            nameFr: String(item.nameFr || ""),
            shortName: String(item.shortName || ""),
            institutionType: String(item.institutionType || "university"),
            historicalType: String(item.historicalType || ""),
            wilayaCode: String(item.wilayaCode || "").padStart(2, "0"),
            wilayaAr: String(item.wilayaAr || ""),
            wilayaFr: String(item.wilayaFr || ""),
            region: String(item.region || "center"),
            isSouth: Boolean(item.isSouth),
            cityAr: String(item.cityAr || ""),
            cityFr: String(item.cityFr || ""),
            officialWebsite: item.officialWebsite ? String(item.officialWebsite) : null,
            logoPath: item.logoPath ? String(item.logoPath) : null,
            coverPath: item.coverPath ? String(item.coverPath) : null,
            galleryPaths: Array.isArray(item.galleryPaths) ? item.galleryPaths.map(String) : [],
            descriptionAr: String(item.descriptionAr || ""),
            descriptionFr: String(item.descriptionFr || ""),
            faculties: Array.isArray(item.faculties) ? item.faculties : [],
            academicLevels: Array.isArray(item.academicLevels)
              ? item.academicLevels.map(String)
              : ["l1", "l2", "l3", "m1", "m2", "phd"],
            establishedYear:
              typeof item.establishedYear === "number" ? item.establishedYear : null,
            isFeatured: Boolean(item.isFeatured),
            isVerified: item.isVerified !== false,
            officialSource: String(item.officialSource || "MESRS Official National Network"),
            memberCount: Number(item.memberCount) || 0
          });
        }
      });
    }
  } catch {}
}

function findCompiledInstitution(idOrSlug: string) {
  const raw = cleanText(idOrSlug, 120).toLowerCase();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const num = Number(raw);
    const byId = COMPILED_INSTITUTIONS.find((r) => r.id === num);
    if (byId) return byId;
  }
  return (
    COMPILED_INSTITUTIONS.find(
      (r) => r.slug.toLowerCase() === raw || (r.supabaseId || "").toLowerCase() === raw
    ) || null
  );
}

const VALID_TYPES = new Set([
  "university",
  "university_center",
  "national_higher_school",
  "higher_normal_school",
  "continuing_education"
]);
const VALID_REGIONS = new Set(["center", "east", "west"]);

const cleanText = (v: unknown, max = 300) =>
  String(v == null ? "" : v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim()
    .slice(0, max);

const cleanSlug = (v: unknown) =>
  cleanText(v, 80)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");

function normalizeSearchText(input: unknown): string {
  return String(input == null ? "" : input)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/[ىئ]/g, "ي")
    .replace(/ؤ/g, "و")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function validateSafeHttpUrl(raw: unknown): string | null {
  const s = cleanText(raw, 300);
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "169.254.169.254" ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    return u.toString();
  } catch {
    return null;
  }
}

function sanitizeFaculties(raw: unknown): InstitutionFacultyJson[] {
  if (!Array.isArray(raw)) return [];
  const out: InstitutionFacultyJson[] = [];
  for (const item of raw.slice(0, 32)) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const nameAr = cleanText(rec.nameAr, 140);
    const nameFr = cleanText(rec.nameFr, 140);
    if (!nameAr && !nameFr) continue;
    const specialties = Array.isArray(rec.specialties)
      ? rec.specialties.map((s) => cleanText(s, 100)).filter(Boolean).slice(0, 20)
      : undefined;
    out.push({
      nameAr: nameAr || nameFr,
      nameFr: nameFr || nameAr,
      ...(specialties && specialties.length ? { specialties } : {})
    });
  }
  return out;
}

function sanitizeLevels(raw: unknown): string[] {
  const allowed = new Set(["l1", "l2", "l3", "m1", "m2", "phd"]);
  if (!Array.isArray(raw)) return ["l1", "l2", "l3", "m1", "m2", "phd"];
  const list = raw
    .map((x) => cleanText(x, 12).toLowerCase())
    .filter((x) => allowed.has(x));
  return list.length ? Array.from(new Set(list)) : ["l1", "l2", "l3", "m1", "m2", "phd"];
}

function detectSafeRasterImage(buf: Buffer, mimeHint: string): { ext: "png" | "jpg" | "webp" } | null {
  if (buf.length < 16 || buf.length > 5 * 1024 * 1024) return null;
  const b0 = buf[0], b1 = buf[1], b2 = buf[2], b3 = buf[3];
  const isPng = b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47;
  const isJpg = b0 === 0xff && b1 === 0xd8 && b2 === 0xff;
  const isWebp =
    buf.slice(0, 4).toString("ascii") === "RIFF" &&
    buf.slice(8, 12).toString("ascii") === "WEBP";
  const hint = mimeHint.toLowerCase();
  if (isPng && (!hint || hint.includes("png"))) return { ext: "png" };
  if (isJpg && (!hint || hint.includes("jpeg") || hint.includes("jpg"))) return { ext: "jpg" };
  if (isWebp && (!hint || hint.includes("webp"))) return { ext: "webp" };
  return null;
}

function resolveInsideMedia(relOrUrlPath: string): string | null {
  const cleaned = String(relOrUrlPath || "").replace(/^\/+/, "");
  if (!cleaned.startsWith("institution-media/")) return null;
  const candidate = path.resolve(PUBLIC_DIR, cleaned);
  if (!candidate.startsWith(MEDIA_ROOT + path.sep)) return null;
  return candidate;
}

async function resolveOptionalFirebaseUser(req: Request) {
  const h = req.headers.authorization;
  if (!h || !h.startsWith("Bearer ")) return null;
  try {
    return await adminAuth.verifyIdToken(h.split("Bearer ")[1]);
  } catch {
    return null;
  }
}

async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  await requireAuth(req, res, async () => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || "";
      const emailVerified = req.user!.email_verified === true;
      const ok = await isSqlAdmin(uid, email, emailVerified);
      if (!ok) {
        res.status(403).json({ error: "Forbidden: admin privileges required" });
        return;
      }
      next();
    } catch (err) {
      console.error("[admin check]", err);
      res.status(500).json({ error: "Unable to verify admin privileges" });
    }
  });
}

async function findInstitution(idOrSlug: unknown) {
  const raw = cleanText(Array.isArray(idOrSlug) ? idOrSlug[0] : idOrSlug, 120);
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const [row] = await db
      .select()
      .from(institutions)
      .where(eq(institutions.id, Number(raw)))
      .limit(1);
    if (row) return row;
  }
  const bySlugOrSupa = await db
    .select()
    .from(institutions)
    .where(orEq(raw))
    .limit(1);
  return bySlugOrSupa[0] || null;
}

function orEq(raw: string) {
  return sql`${institutions.slug} = ${raw.toLowerCase()} OR ${institutions.supabaseId} = ${raw}`;
}

export interface NetworkContextBridge {
  getProfiles: () => Array<Record<string, any>>;
  getGroups: () => Array<Record<string, any>>;
  getRooms: () => Array<Record<string, any>>;
  getPosts: () => Array<Record<string, any>>;
}

function enrichInstitutionGeo<
  T extends {
    slug: string;
    wilayaCode: string;
    wilayaAr: string;
    wilayaFr: string;
    cityAr?: string | null;
    cityFr?: string | null;
  }
>(
  row: T
): T & {
  communeCode: string;
  communeAr: string;
  communeFr: string;
  motherWilayaCode: string | null;
  geoStandard: string;
  geoUpdatedAt: string;
} {
  const wilayaMeta = WILAYAS_BY_CODE.get(row.wilayaCode);
  const compiled = COMPILED_COMMUNE_BY_SLUG.get(row.slug);
  let commune: OfficialCommune | null = null;
  if (compiled && COMMUNES_BY_CODE.has(compiled.communeCode)) {
    commune = COMMUNES_BY_CODE.get(compiled.communeCode) || null;
  }
  if (!commune) {
    const candidates = COMMUNES_BY_WILAYA.get(row.wilayaCode) || [];
    const cAr = normalizeSearchText(String(row.cityAr || "").split("،")[0].split(",")[0].split("/")[0]);
    const cFr = normalizeSearchText(String(row.cityFr || "").split(",")[0].split("/")[0]);
    commune =
      candidates.find((c) => normalizeSearchText(c.fr) === cFr || normalizeSearchText(c.ar) === cAr) ||
      candidates.find((c) => normalizeSearchText(c.ar) === normalizeSearchText(row.wilayaAr) || normalizeSearchText(c.fr) === normalizeSearchText(row.wilayaFr)) ||
      candidates[0] ||
      null;
  }
  return {
    ...row,
    communeCode: commune?.code || compiled?.communeCode || "",
    communeAr: commune?.ar || compiled?.communeAr || row.cityAr || row.wilayaAr,
    communeFr: commune?.fr || compiled?.communeFr || row.cityFr || row.wilayaFr,
    motherWilayaCode: wilayaMeta?.motherWilayaCode || null,
    geoStandard: GEO_DATA.metadata.standard,
    geoUpdatedAt: GEO_DATA.metadata.lastUpdated
  };
}

function handleDbRouteError(
  res: Response,
  tag: string,
  err: unknown,
  fallbackMessage: string
) {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  const code = e?.code || e?.cause?.code;
  if (code === "DB_NOT_CONFIGURED" || !isDatabaseConfigured()) {
    res.status(503).json({
      error: "Database is not configured. Set DATABASE_URL in environment variables."
    });
    return;
  }
  console.error(tag, err);
  res.status(500).json({ error: fallbackMessage });
}

export function registerInstitutionsRoutes(app: Express, networkBridge?: NetworkContextBridge) {
  // Ensure dataset is present and 2026-relocated institutions match algerian-geo-2026 on cold boot
  (async () => {
    if (!isDatabaseConfigured()) {
      console.warn("[institutions] Cold-boot DB sync skipped: DATABASE_URL is not configured.");
      return;
    }
    try {
      const [{ total }] = await db.select({ total: count() }).from(institutions);
      let needsSync = Number(total) === 0;
      if (!needsSync) {
        const relocated = await db
          .select({ slug: institutions.slug, wilayaCode: institutions.wilayaCode })
          .from(institutions)
          .where(sql`${institutions.slug} IN ('cu-aflou', 'cu-barika', 'ens-bou-saada')`);
        const expected: Record<string, string> = {
          "cu-aflou": "59",
          "cu-barika": "60",
          "ens-bou-saada": "68"
        };
        needsSync = relocated.some((r) => expected[r.slug] && r.wilayaCode !== expected[r.slug]);
      }
      if (needsSync) {
        const res = await seedInstitutions();
        console.log(`[institutions] Cold-boot synced ${res.totalInDb} official institutions (2026 69-wilaya standard).`);
      }
    } catch (err) {
      console.warn("[institutions] Cold-boot check skipped:", (err as Error).message);
    }
  })();

  // GET /api/institutions — Full national directory with AR/FR search & filters
  app.get("/api/institutions", async (req, res) => {
    try {
      const q = cleanText(req.query.q, 120);
      const qNorm = normalizeSearchText(q);
      const typeFilter = cleanText(req.query.type, 40);
      const regionFilter = cleanText(req.query.region, 20).toLowerCase();
      const southParam = cleanText(req.query.south, 10).toLowerCase();
      const wilayaFilter = cleanText(req.query.wilaya, 10).padStart(req.query.wilaya ? 2 : 0, "0");
      const communeFilter = cleanText(req.query.commune, 80);
      const communeNorm = normalizeSearchText(communeFilter);
      const featuredParam = cleanText(req.query.featured, 10);
      const fbUser = await resolveOptionalFirebaseUser(req);
      const verifiedMemberKey = fbUser?.uid || "";

      let usedFallback = false;
      let allRowsRaw: Array<typeof institutions.$inferSelect | (typeof COMPILED_INSTITUTIONS)[number]> = [];

      if (isDatabaseConfigured()) {
        try {
          allRowsRaw = await db
            .select()
            .from(institutions)
            .orderBy(desc(institutions.isFeatured), asc(institutions.wilayaCode), asc(institutions.nameAr));
        } catch (dbErr) {
          console.warn("[institutions:list] DB unavailable, serving local compiled fallback:", (dbErr as Error)?.message);
        }
      }

      if (!allRowsRaw.length && COMPILED_INSTITUTIONS.length) {
        usedFallback = true;
        allRowsRaw = [...COMPILED_INSTITUTIONS].sort((a, b) => {
          if (a.isFeatured !== b.isFeatured) return b.isFeatured ? 1 : -1;
          const wCmp = a.wilayaCode.localeCompare(b.wilayaCode, "en");
          if (wCmp !== 0) return wCmp;
          return a.nameAr.localeCompare(b.nameAr, "ar");
        });
      }

      const allRows = allRowsRaw.map((row) => enrichInstitutionGeo(row));

      let joinedIds = new Set<number>();
      if (verifiedMemberKey && !usedFallback && isDatabaseConfigured()) {
        try {
          const mRows = await db
            .select({ institutionId: institutionMembers.institutionId })
            .from(institutionMembers)
            .where(eq(institutionMembers.memberKey, verifiedMemberKey));
          joinedIds = new Set(mRows.map((x) => x.institutionId));
        } catch {
          joinedIds = new Set<number>();
        }
      }

      const countsByType: Record<string, number> = {
        all: allRows.length,
        university: 0,
        university_center: 0,
        national_higher_school: 0,
        higher_normal_school: 0,
        continuing_education: 0
      };
      const countsByRegion: Record<string, number> = {
        all: allRows.length,
        center: 0,
        east: 0,
        west: 0,
        south: 0
      };
      let featuredCount = 0;
      let withPhotosCount = 0;

      for (const row of allRows) {
        countsByType[row.institutionType] = (countsByType[row.institutionType] || 0) + 1;
        countsByRegion[row.region] = (countsByRegion[row.region] || 0) + 1;
        if (row.isSouth) countsByRegion.south += 1;
        if (row.isFeatured) featuredCount += 1;
        if (row.coverPath || row.logoPath) withPhotosCount += 1;
      }

      const filtered = allRows.filter((row) => {
        if (typeFilter && row.institutionType !== typeFilter) return false;
        if (wilayaFilter && row.wilayaCode !== wilayaFilter) return false;
        if (communeFilter) {
          const matchesCode = row.communeCode && row.communeCode === communeFilter;
          const matchesName =
            normalizeSearchText(row.communeAr) === communeNorm ||
            normalizeSearchText(row.communeFr) === communeNorm ||
            normalizeSearchText(row.cityAr).includes(communeNorm) ||
            normalizeSearchText(row.cityFr).includes(communeNorm);
          if (!matchesCode && !matchesName) return false;
        }
        if (southParam === "true" || southParam === "1") {
          if (!row.isSouth) return false;
        }
        if (regionFilter) {
          if (regionFilter === "south") {
            if (!row.isSouth) return false;
          } else if (row.region !== regionFilter) {
            return false;
          }
        }
        if (featuredParam === "1" || featuredParam === "true") {
          if (!row.isFeatured) return false;
        }
        if (qNorm) {
          const motherMeta = row.motherWilayaCode ? WILAYAS_BY_CODE.get(row.motherWilayaCode) : null;
          const haystack = normalizeSearchText(
            [
              row.nameAr,
              row.nameFr,
              row.shortName,
              row.slug,
              row.wilayaAr,
              row.wilayaFr,
              row.wilayaCode,
              row.cityAr,
              row.cityFr,
              row.communeAr,
              row.communeFr,
              row.communeCode,
              motherMeta ? `${motherMeta.ar} ${motherMeta.fr}` : "",
              ...(row.faculties || []).map((f) => `${f.nameAr} ${f.nameFr}`)
            ].join(" ")
          );
          if (!qNorm.split(" ").every((tok) => haystack.includes(tok))) return false;
        }
        return true;
      });

      const items = filtered.map((row) => ({
        ...row,
        joined: joinedIds.has(row.id)
      }));

      if (usedFallback) {
        res.setHeader("X-Directory-Source", "local-fallback");
      }
      res.json({
        institutions: items,
        total: items.length,
        nationalTotal: allRows.length,
        geoMetadata: GEO_DATA.metadata,
        counts: {
          byType: countsByType,
          byRegion: countsByRegion,
          featured: featuredCount,
          withMedia: withPhotosCount
        }
      });
    } catch (err) {
      handleDbRouteError(res, "[institutions:list]", err, "Unable to load Algerian universities directory.");
    }
  });

  // GET /api/institutions/geo — Official 2026 Algerian Administrative Division (69 Wilayas & 1,541 Communes)
  app.get("/api/institutions/geo", (req, res) => {
    const wilayaParam = cleanText(req.query.wilaya, 10);
    const wilayaFilter = wilayaParam ? wilayaParam.padStart(2, "0") : "";
    const communes = wilayaFilter
      ? (COMMUNES_BY_WILAYA.get(wilayaFilter) || [])
      : GEO_DATA.communes;
    res.json({
      metadata: GEO_DATA.metadata,
      totalWilayas: GEO_DATA.wilayas.length,
      totalCommunes: GEO_DATA.communes.length,
      wilayas: GEO_DATA.wilayas,
      communes
    });
  });

  // GET /api/institutions/facets — All 69 official wilayas, regions, and institution types with live counts
  app.get("/api/institutions/facets", async (_req, res) => {
    try {
      let usedFallback = false;
      let allRows: Array<{
        wilayaCode: string;
        wilayaAr: string;
        wilayaFr: string;
        region: string;
        isSouth: boolean;
        institutionType: string;
      }> = [];

      if (isDatabaseConfigured()) {
        try {
          allRows = await db
            .select({
              wilayaCode: institutions.wilayaCode,
              wilayaAr: institutions.wilayaAr,
              wilayaFr: institutions.wilayaFr,
              region: institutions.region,
              isSouth: institutions.isSouth,
              institutionType: institutions.institutionType
            })
            .from(institutions)
            .orderBy(asc(institutions.wilayaCode));
        } catch (dbErr) {
          console.warn("[institutions:facets] DB unavailable, serving local compiled fallback:", (dbErr as Error)?.message);
        }
      }

      if (!allRows.length && COMPILED_INSTITUTIONS.length) {
        usedFallback = true;
        allRows = COMPILED_INSTITUTIONS.map((r) => ({
          wilayaCode: r.wilayaCode,
          wilayaAr: r.wilayaAr,
          wilayaFr: r.wilayaFr,
          region: r.region,
          isSouth: r.isSouth,
          institutionType: r.institutionType
        }));
      }

      const wilayaCounts = new Map<string, number>();
      const typeMap: Record<string, number> = {};
      const regionMap: Record<string, number> = { center: 0, east: 0, west: 0, south: 0 };

      for (const r of allRows) {
        typeMap[r.institutionType] = (typeMap[r.institutionType] || 0) + 1;
        regionMap[r.region] = (regionMap[r.region] || 0) + 1;
        if (r.isSouth) regionMap.south += 1;
        wilayaCounts.set(r.wilayaCode, (wilayaCounts.get(r.wilayaCode) || 0) + 1);
      }

      const wilayas = GEO_DATA.wilayas.map((w) => ({
        code: w.code,
        codeNum: w.codeNum,
        ar: w.ar,
        fr: w.fr,
        region: w.region,
        isSouth: w.isSouth,
        created: w.created,
        law: w.law,
        motherWilayaCode: w.motherWilayaCode,
        communesCount: w.communesCount,
        count: wilayaCounts.get(w.code) || 0
      }));

      if (usedFallback) {
        res.setHeader("X-Directory-Source", "local-fallback");
      }
      res.json({
        total: allRows.length,
        totalWilayas: GEO_DATA.wilayas.length,
        totalCommunes: GEO_DATA.communes.length,
        geoMetadata: GEO_DATA.metadata,
        wilayas,
        types: typeMap,
        regions: regionMap
      });
    } catch (err) {
      handleDbRouteError(res, "[institutions:facets]", err, "Unable to load directory facets.");
    }
  });

  // GET /api/institutions/:idOrSlug — Full Institution Profile + connected 7SALAH activity
  app.get("/api/institutions/:idOrSlug", async (req, res) => {
    try {
      let inst: Awaited<ReturnType<typeof findInstitution>> | ReturnType<typeof findCompiledInstitution> = null;
      let usedFallback = false;

      if (isDatabaseConfigured()) {
        try {
          inst = await findInstitution(req.params.idOrSlug);
        } catch (dbErr) {
          console.warn("[institutions:detail] DB unavailable, trying local compiled fallback:", (dbErr as Error)?.message);
        }
      }
      if (!inst) {
        const compiledMatch = findCompiledInstitution(String(req.params.idOrSlug || ""));
        if (compiledMatch) {
          usedFallback = true;
          inst = compiledMatch;
        }
      }
      if (!inst) {
        res.status(404).json({ error: "Institution not found" });
        return;
      }

      const fbUser = await resolveOptionalFirebaseUser(req);
      const verifiedMemberKey = fbUser?.uid || "";

      let sqlMembers: Array<{
        id: number;
        institutionId: number;
        memberName: string;
        memberHandle: string;
        academicLevel: string | null;
        faculty: string | null;
        role: string;
        createdAt: Date | null;
      }> = [];
      let joined = false;
      let sqlProfiles: Array<{
        id: number;
        name: string;
        field: string | null;
        faculty: string | null;
        academicLevel: string | null;
        academicTitle: string | null;
        university: string | null;
      }> = [];
      let sqlRooms: Array<typeof studyRooms.$inferSelect> = [];

      if (!usedFallback && isDatabaseConfigured()) {
        try {
          const [memberRows, profileRows, roomRows, ownMembershipRows] = await Promise.all([
            db
              .select({
                id: institutionMembers.id,
                institutionId: institutionMembers.institutionId,
                memberName: institutionMembers.memberName,
                memberHandle: institutionMembers.memberHandle,
                academicLevel: institutionMembers.academicLevel,
                faculty: institutionMembers.faculty,
                role: institutionMembers.role,
                createdAt: institutionMembers.createdAt
              })
              .from(institutionMembers)
              .where(eq(institutionMembers.institutionId, inst.id))
              .orderBy(desc(institutionMembers.createdAt))
              .limit(100),
            db
              .select({
                id: profiles.id,
                name: profiles.name,
                field: profiles.field,
                faculty: profiles.faculty,
                academicLevel: profiles.academicLevel,
                academicTitle: profiles.academicTitle,
                university: profiles.university
              })
              .from(profiles)
              .where(eq(profiles.institutionId, inst.id))
              .limit(60),
            db
              .select()
              .from(studyRooms)
              .where(and(eq(studyRooms.institutionId, inst.id), eq(studyRooms.visibility, "public")))
              .orderBy(desc(studyRooms.createdAt))
              .limit(30),
            verifiedMemberKey
              ? db
                  .select({ id: institutionMembers.id })
                  .from(institutionMembers)
                  .where(
                    and(
                      eq(institutionMembers.institutionId, inst.id),
                      eq(institutionMembers.memberKey, verifiedMemberKey)
                    )
                  )
                  .limit(1)
              : Promise.resolve([])
          ]);
          sqlMembers = memberRows;
          sqlProfiles = profileRows;
          sqlRooms = roomRows;
          joined = ownMembershipRows.length > 0;
        } catch {
          // Serve profile with local/network data cleanly if auxiliary SQL tables fail
        }
      }

      const matchInstName = (candidate: unknown) => {
        const c = normalizeSearchText(candidate);
        if (!c) return false;
        const targets = [inst!.nameAr, inst!.nameFr, inst!.shortName, inst!.slug]
          .map(normalizeSearchText)
          .filter((x) => x.length >= 3);
        return targets.some((t) => c.includes(t) || t.includes(c));
      };

      const netProfiles = networkBridge ? networkBridge.getProfiles().filter((p) => matchInstName(p.university)) : [];
      const netGroups = networkBridge ? networkBridge.getGroups().filter((g) => g.visibility === "public" && matchInstName(g.university)) : [];
      const netRooms = networkBridge ? networkBridge.getRooms().filter((r) => r.visibility === "public" && (matchInstName(r.field) || matchInstName(r.description) || matchInstName(r.title))) : [];
      const netPosts = networkBridge ? networkBridge.getPosts().filter((p) => matchInstName(p.authorUniversity)) : [];

      if (usedFallback) {
        res.setHeader("X-Directory-Source", "local-fallback");
      }
      res.json({
        institution: { ...enrichInstitutionGeo(inst), joined },
        members: sqlMembers,
        scholars: {
          sqlProfiles,
          networkProfiles: netProfiles
        },
        groups: netGroups,
        rooms: [...sqlRooms, ...netRooms],
        posts: netPosts.slice(0, 30)
      });
    } catch (err) {
      handleDbRouteError(res, "[institutions:detail]", err, "Unable to load institution profile.");
    }
  });

  const membershipHandlers = createInstitutionMembershipHandlers({
    verifyIdToken: (token) => adminAuth.verifyIdToken(token),
    isDisposableEmail,
    findInstitution: async (idOrSlug) => {
      const row = await findInstitution(idOrSlug);
      return row ? { ...row } : null;
    },
    joinInstitution: async ({
      institution,
      memberKey,
      memberName,
      memberHandle,
      academicLevel,
      faculty,
      setAsPrimary,
      actor
    }) => {
      return await db.transaction(async (tx) => {
        // Lock parent institution row so concurrent join/leave transactions serialize member_count updates.
        await tx
          .select({ id: institutions.id })
          .from(institutions)
          .where(eq(institutions.id, institution.id))
          .for("update");

        await tx
          .insert(institutionMembers)
          .values({
            institutionId: institution.id,
            memberKey,
            memberName,
            memberHandle,
            academicLevel,
            faculty,
            role: "member"
          })
          .onConflictDoUpdate({
            target: [institutionMembers.institutionId, institutionMembers.memberKey],
            set: {
              memberName,
              memberHandle,
              ...(academicLevel ? { academicLevel } : {}),
              ...(faculty ? { faculty } : {})
            }
          });

        const [{ total }] = await tx
          .select({ total: count() })
          .from(institutionMembers)
          .where(eq(institutionMembers.institutionId, institution.id));

        const [updated] = await tx
          .update(institutions)
          .set({ memberCount: Number(total), updatedAt: new Date() })
          .where(eq(institutions.id, institution.id))
          .returning();

        if (setAsPrimary) {
          const [userRow] = await tx
            .insert(users)
            .values({
              uid: actor.uid,
              email: actor.email || "",
              displayName: memberName
            })
            .onConflictDoUpdate({
              target: users.uid,
              set: {
                email: actor.email || "",
                ...(memberName ? { displayName: memberName } : {})
              }
            })
            .returning();
          await tx
            .insert(profiles)
            .values({
              userId: userRow.id,
              name: memberName,
              university: institution.nameAr,
              institutionId: institution.id,
              faculty,
              academicLevel,
              updatedAt: new Date()
            })
            .onConflictDoUpdate({
              target: profiles.userId,
              set: {
                university: institution.nameAr,
                institutionId: institution.id,
                ...(faculty ? { faculty } : {}),
                ...(academicLevel ? { academicLevel } : {}),
                updatedAt: new Date()
              }
            });
          await tx
            .insert(studentMemory)
            .values({
              userId: userRow.id,
              university: institution.nameAr,
              institutionId: institution.id,
              faculty,
              academicLevel,
              updatedAt: new Date()
            })
            .onConflictDoUpdate({
              target: studentMemory.userId,
              set: {
                university: institution.nameAr,
                institutionId: institution.id,
                ...(faculty ? { faculty } : {}),
                ...(academicLevel ? { academicLevel } : {}),
                updatedAt: new Date()
              }
            });
        }

        return { institution: { ...updated }, memberCount: Number(total) };
      });
    },
    leaveInstitution: async ({ institution, memberKey }) => {
      return await db.transaction(async (tx) => {
        // Lock parent institution row so concurrent join/leave transactions serialize member_count updates.
        await tx
          .select({ id: institutions.id })
          .from(institutions)
          .where(eq(institutions.id, institution.id))
          .for("update");

        await tx
          .delete(institutionMembers)
          .where(
            and(
              eq(institutionMembers.institutionId, institution.id),
              eq(institutionMembers.memberKey, memberKey)
            )
          );

        const [{ total }] = await tx
          .select({ total: count() })
          .from(institutionMembers)
          .where(eq(institutionMembers.institutionId, institution.id));

        const [updated] = await tx
          .update(institutions)
          .set({ memberCount: Number(total), updatedAt: new Date() })
          .where(eq(institutions.id, institution.id))
          .returning();

        return { institution: { ...updated }, memberCount: Number(total) };
      });
    },
    onError: handleDbRouteError
  });

  // POST /api/institutions/:idOrSlug/join — Authenticated self-service join
  app.post(
    "/api/institutions/:idOrSlug/join",
    membershipHandlers.requireVerifiedMember,
    membershipHandlers.handleJoin
  );

  // DELETE /api/institutions/:idOrSlug/join — Authenticated self-service leave
  app.delete(
    "/api/institutions/:idOrSlug/join",
    membershipHandlers.requireVerifiedMember,
    membershipHandlers.handleLeave
  );

  // ==================== Admin Management Routes ====================

  app.get("/api/admin/institutions/status", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || "";
      const isAdmin = await isSqlAdmin(uid, email);
      const [{ adminCount }] = await db
        .select({ adminCount: count() })
        .from(users)
        .where(eq(users.isAdmin, true));
      const hasEnvPasscode = Boolean((process.env.ADMIN_PASSCODE || "").trim());
      const canBootstrapWithoutPasscode = process.env.NODE_ENV !== "production";
      res.json({
        isAdmin,
        canClaimInitialAdmin:
          !isAdmin && Number(adminCount) === 0 && (hasEnvPasscode || canBootstrapWithoutPasscode)
      });
    } catch (err) {
      handleDbRouteError(res, "[admin:status]", err, "Unable to check admin status.");
    }
  });

  app.post("/api/admin/institutions/claim", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || "";
      const displayName = (req.user as any).name || "";
      // Bootstrap is bound to a configured, verified admin email in addition
      // to the passcode/dev rules below (PR #1 guard, ported 2026-12-21).
      if (!isConfiguredAdminEmail(email, req.user!.email_verified)) {
        res.status(403).json({ code: "ADMIN_BOOTSTRAP_DISABLED", error: "Admin bootstrap is restricted to a configured verified admin email." });
        return;
      }
      const envPasscode = (process.env.ADMIN_PASSCODE || "").trim();
      if (envPasscode) {
        const supplied = cleanText(req.body?.passcode, 120);
        const ok =
          supplied.length === envPasscode.length &&
          crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(envPasscode));
        if (!ok) {
          res.status(403).json({ error: "Invalid admin passcode" });
          return;
        }
      } else {
        if (process.env.NODE_ENV === "production") {
          res.status(403).json({
            error: "Admin bootstrap is disabled in production without ADMIN_PASSCODE."
          });
          return;
        }
        const [{ adminCount }] = await db
          .select({ adminCount: count() })
          .from(users)
          .where(eq(users.isAdmin, true));
        if (Number(adminCount) > 0) {
          res.status(403).json({ error: "Initial admin has already been claimed" });
          return;
        }
      }
      const user = await getOrCreateUser(uid, email, displayName);
      await db.update(users).set({ isAdmin: true }).where(eq(users.id, user.id));
      res.json({ ok: true, isAdmin: true });
    } catch (err) {
      handleDbRouteError(res, "[admin:claim]", err, "Unable to claim admin role.");
    }
  });

  app.post("/api/admin/institutions", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const nameAr = cleanText(req.body?.nameAr, 180);
      const nameFr = cleanText(req.body?.nameFr, 180);
      const slug = cleanSlug(req.body?.slug || nameFr || nameAr);
      const institutionType = cleanText(req.body?.institutionType, 40);
      const rawWilayaCode = cleanText(req.body?.wilayaCode, 10);
      const wilayaCode = rawWilayaCode ? rawWilayaCode.padStart(2, "0") : "";
      const officialWilaya = wilayaCode ? WILAYAS_BY_CODE.get(wilayaCode) : undefined;
      if (GEO_DATA.wilayas.length && !officialWilaya) {
        res.status(400).json({ error: "Invalid official Algerian wilayaCode (expected 01-69)." });
        return;
      }
      const region = cleanText(req.body?.region || officialWilaya?.region, 20).toLowerCase();
      const wilayaAr = cleanText(officialWilaya?.ar || req.body?.wilayaAr, 80);
      const wilayaFr = cleanText(officialWilaya?.fr || req.body?.wilayaFr, 80);
      const communeInput = cleanText(req.body?.communeCode, 10);
      const officialCommune = communeInput ? COMMUNES_BY_CODE.get(communeInput) : undefined;

      if (!slug || !nameAr || !nameFr || !VALID_TYPES.has(institutionType) || !VALID_REGIONS.has(region) || !wilayaCode || !wilayaAr || !wilayaFr) {
        res.status(400).json({ error: "Missing or invalid required institutional fields." });
        return;
      }

      const [existing] = await db.select({ id: institutions.id }).from(institutions).where(eq(institutions.slug, slug)).limit(1);
      if (existing) {
        res.status(409).json({ error: "An institution with this slug already exists." });
        return;
      }

      const officialWebsite = req.body?.officialWebsite ? validateSafeHttpUrl(req.body.officialWebsite) : null;
      if (req.body?.officialWebsite && !officialWebsite) {
        res.status(400).json({ error: "Invalid official website URL (must be public http/https URL)." });
        return;
      }

      const estYearRaw = req.body?.establishedYear;
      const establishedYear =
        estYearRaw != null && estYearRaw !== "" && Number.isFinite(Number(estYearRaw))
          ? Math.min(2100, Math.max(1850, Math.round(Number(estYearRaw))))
          : null;

      const [created] = await db
        .insert(institutions)
        .values({
          slug,
          supabaseId: cleanText(req.body?.supabaseId, 64) || null,
          nameAr,
          nameFr,
          shortName: cleanText(req.body?.shortName, 80),
          institutionType,
          historicalType: cleanText(req.body?.historicalType, 60),
          wilayaCode,
          wilayaAr,
          wilayaFr,
          region,
          isSouth: req.body?.isSouth !== undefined ? Boolean(req.body.isSouth) : Boolean(officialWilaya?.isSouth),
          cityAr: cleanText(req.body?.cityAr || officialCommune?.ar || wilayaAr, 100),
          cityFr: cleanText(req.body?.cityFr || officialCommune?.fr || wilayaFr, 100),
          officialWebsite,
          descriptionAr: cleanText(req.body?.descriptionAr, 1500),
          descriptionFr: cleanText(req.body?.descriptionFr, 1500),
          faculties: sanitizeFaculties(req.body?.faculties),
          academicLevels: sanitizeLevels(req.body?.academicLevels),
          establishedYear,
          isFeatured: Boolean(req.body?.isFeatured),
          isVerified: req.body?.isVerified !== false,
          officialSource: cleanText(req.body?.officialSource || "MESRS Official National Network", 140),
          updatedAt: new Date()
        })
        .returning();

      res.status(201).json({ institution: enrichInstitutionGeo(created) });
    } catch (err) {
      handleDbRouteError(res, "[admin:institutions:create]", err, "Unable to create institution.");
    }
  });

  app.put("/api/admin/institutions/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const existing = await findInstitution(req.params.id);
      if (!existing) {
        res.status(404).json({ error: "Institution not found" });
        return;
      }

      const b = req.body || {};
      const nextWilayaCode = b.wilayaCode ? cleanText(b.wilayaCode, 10).padStart(2, "0") : existing.wilayaCode;
      const officialWilaya = nextWilayaCode ? WILAYAS_BY_CODE.get(nextWilayaCode) : undefined;
      if (b.wilayaCode && GEO_DATA.wilayas.length && !officialWilaya) {
        res.status(400).json({ error: "Invalid official Algerian wilayaCode (expected 01-69)." });
        return;
      }
      const institutionType = b.institutionType ? cleanText(b.institutionType, 40) : existing.institutionType;
      const region = b.region ? cleanText(b.region, 20).toLowerCase() : (officialWilaya?.region || existing.region);
      if (!VALID_TYPES.has(institutionType) || !VALID_REGIONS.has(region)) {
        res.status(400).json({ error: "Invalid institution type or region." });
        return;
      }
      const officialCommune = b.communeCode ? COMMUNES_BY_CODE.get(cleanText(b.communeCode, 10)) : undefined;

      let officialWebsite = existing.officialWebsite;
      if (b.officialWebsite !== undefined) {
        if (!b.officialWebsite) officialWebsite = null;
        else {
          const valid = validateSafeHttpUrl(b.officialWebsite);
          if (!valid) {
            res.status(400).json({ error: "Invalid official website URL (must be public http/https URL)." });
            return;
          }
          officialWebsite = valid;
        }
      }

      const estYearRaw = b.establishedYear;
      const establishedYear =
        estYearRaw === undefined
          ? existing.establishedYear
          : estYearRaw === null || estYearRaw === ""
          ? null
          : Number.isFinite(Number(estYearRaw))
          ? Math.min(2100, Math.max(1850, Math.round(Number(estYearRaw))))
          : existing.establishedYear;

      const [updated] = await db
        .update(institutions)
        .set({
          nameAr: b.nameAr ? cleanText(b.nameAr, 180) : existing.nameAr,
          nameFr: b.nameFr ? cleanText(b.nameFr, 180) : existing.nameFr,
          shortName: b.shortName !== undefined ? cleanText(b.shortName, 80) : existing.shortName,
          institutionType,
          historicalType: b.historicalType !== undefined ? cleanText(b.historicalType, 60) : existing.historicalType,
          wilayaCode: nextWilayaCode,
          wilayaAr: officialWilaya?.ar || (b.wilayaAr ? cleanText(b.wilayaAr, 80) : existing.wilayaAr),
          wilayaFr: officialWilaya?.fr || (b.wilayaFr ? cleanText(b.wilayaFr, 80) : existing.wilayaFr),
          region,
          isSouth: b.isSouth !== undefined ? Boolean(b.isSouth) : (officialWilaya ? officialWilaya.isSouth : existing.isSouth),
          cityAr: b.cityAr !== undefined ? cleanText(b.cityAr, 100) : (officialCommune?.ar || existing.cityAr),
          cityFr: b.cityFr !== undefined ? cleanText(b.cityFr, 100) : (officialCommune?.fr || existing.cityFr),
          officialWebsite,
          descriptionAr: b.descriptionAr !== undefined ? cleanText(b.descriptionAr, 1500) : existing.descriptionAr,
          descriptionFr: b.descriptionFr !== undefined ? cleanText(b.descriptionFr, 1500) : existing.descriptionFr,
          faculties: b.faculties !== undefined ? sanitizeFaculties(b.faculties) : existing.faculties,
          academicLevels: b.academicLevels !== undefined ? sanitizeLevels(b.academicLevels) : existing.academicLevels,
          establishedYear,
          isFeatured: b.isFeatured !== undefined ? Boolean(b.isFeatured) : existing.isFeatured,
          isVerified: b.isVerified !== undefined ? Boolean(b.isVerified) : existing.isVerified,
          officialSource: b.officialSource !== undefined ? cleanText(b.officialSource, 140) : existing.officialSource,
          updatedAt: new Date()
        })
        .where(eq(institutions.id, existing.id))
        .returning();

      res.json({ institution: enrichInstitutionGeo(updated) });
    } catch (err) {
      handleDbRouteError(res, "[admin:institutions:update]", err, "Unable to update institution.");
    }
  });

  // POST /api/admin/institutions/:id/media — Upload verified raster logo, cover, or gallery image
  app.post("/api/admin/institutions/:id/media", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const inst = await findInstitution(req.params.id);
      if (!inst) {
        res.status(404).json({ error: "Institution not found" });
        return;
      }

      const kind = cleanText(req.body?.kind, 20);
      if (kind !== "logo" && kind !== "cover" && kind !== "gallery") {
        res.status(400).json({ error: "Media kind must be logo, cover, or gallery." });
        return;
      }

      const dataBase64 = String(req.body?.dataBase64 || "");
      const mimeHint = cleanText(req.body?.mimeType || "", 60);
      const b64Clean = dataBase64.replace(/^data:[^;]+;base64,/i, "").trim();
      if (!b64Clean) {
        res.status(400).json({ error: "Missing image data." });
        return;
      }

      const buf = Buffer.from(b64Clean, "base64");
      const detected = detectSafeRasterImage(buf, mimeHint);
      if (!detected) {
        res.status(400).json({ error: "Invalid image. Only PNG, JPEG, or WebP up to 5 MB are supported." });
        return;
      }

      const instDir = path.resolve(MEDIA_ROOT, inst.slug);
      if (!instDir.startsWith(MEDIA_ROOT + path.sep)) {
        res.status(400).json({ error: "Invalid institution media path." });
        return;
      }
      fs.mkdirSync(instDir, { recursive: true });

      const stamp = Date.now().toString(36);
      const filename =
        kind === "gallery" ? `gallery-${stamp}.${detected.ext}` : `${kind}-${stamp}.${detected.ext}`;
      const targetFile = path.resolve(instDir, filename);
      if (!targetFile.startsWith(instDir + path.sep)) {
        res.status(400).json({ error: "Invalid file destination." });
        return;
      }

      fs.writeFileSync(targetFile, buf);
      const publicPath = `/institution-media/${inst.slug}/${filename}`;

      let logoPath = inst.logoPath;
      let coverPath = inst.coverPath;
      let galleryPaths = Array.isArray(inst.galleryPaths) ? [...inst.galleryPaths] : [];

      if (kind === "logo") {
        if (logoPath) {
          const oldFile = resolveInsideMedia(logoPath);
          if (oldFile && fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
        }
        logoPath = publicPath;
      } else if (kind === "cover") {
        if (coverPath) {
          const oldFile = resolveInsideMedia(coverPath);
          if (oldFile && fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
          galleryPaths = galleryPaths.filter((p) => p !== coverPath);
        }
        coverPath = publicPath;
        galleryPaths = [publicPath, ...galleryPaths.filter((p) => p !== publicPath)];
      } else {
        galleryPaths.push(publicPath);
      }

      const [updated] = await db
        .update(institutions)
        .set({ logoPath, coverPath, galleryPaths, updatedAt: new Date() })
        .where(eq(institutions.id, inst.id))
        .returning();

      res.json({ institution: updated, path: publicPath });
    } catch (err) {
      handleDbRouteError(res, "[admin:institutions:media:upload]", err, "Unable to store institution media.");
    }
  });

  // DELETE /api/admin/institutions/:id/media — Remove logo, cover, or gallery image
  app.delete("/api/admin/institutions/:id/media", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const inst = await findInstitution(req.params.id);
      if (!inst) {
        res.status(404).json({ error: "Institution not found" });
        return;
      }

      const kind = cleanText(req.query.kind || req.body?.kind, 20);
      const targetPath = cleanText(req.query.path || req.body?.path, 260);

      let logoPath = inst.logoPath;
      let coverPath = inst.coverPath;
      let galleryPaths = Array.isArray(inst.galleryPaths) ? [...inst.galleryPaths] : [];

      if (kind === "logo" && logoPath) {
        const fp = resolveInsideMedia(logoPath);
        if (fp && fs.existsSync(fp)) fs.unlinkSync(fp);
        logoPath = null;
      } else if (kind === "cover" && coverPath) {
        const fp = resolveInsideMedia(coverPath);
        if (fp && fs.existsSync(fp)) fs.unlinkSync(fp);
        galleryPaths = galleryPaths.filter((p) => p !== coverPath);
        coverPath = null;
      } else if (kind === "gallery" && targetPath) {
        const fp = resolveInsideMedia(targetPath);
        if (fp && fp.startsWith(path.resolve(MEDIA_ROOT, inst.slug) + path.sep) && fs.existsSync(fp)) {
          fs.unlinkSync(fp);
        }
        galleryPaths = galleryPaths.filter((p) => p !== targetPath);
        if (coverPath === targetPath) coverPath = galleryPaths[0] || null;
      }

      const [updated] = await db
        .update(institutions)
        .set({ logoPath, coverPath, galleryPaths, updatedAt: new Date() })
        .where(eq(institutions.id, inst.id))
        .returning();

      res.json({ institution: updated });
    } catch (err) {
      handleDbRouteError(res, "[admin:institutions:media:delete]", err, "Unable to delete institution media.");
    }
  });

  // POST /api/admin/institutions/import — Bulk upsert JSON array for future official MESRS directory updates
  app.post("/api/admin/institutions/import", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const rows = Array.isArray(req.body?.institutions) ? req.body.institutions : null;
      if (!rows || !rows.length || rows.length > 500) {
        res.status(400).json({ error: "Provide an institutions JSON array (1 to 500 entries)." });
        return;
      }

      let upserted = 0;
      for (const raw of rows) {
        if (!raw || typeof raw !== "object") continue;
        const slug = cleanSlug(raw.slug || raw.nameFr || raw.nameAr);
        const nameAr = cleanText(raw.nameAr, 180);
        const nameFr = cleanText(raw.nameFr, 180);
        const institutionType = cleanText(raw.institutionType, 40);
        const region = cleanText(raw.region, 20).toLowerCase();
        const wilayaCode = cleanText(raw.wilayaCode, 10);
        const wilayaAr = cleanText(raw.wilayaAr, 80);
        const wilayaFr = cleanText(raw.wilayaFr, 80);
        if (!slug || !nameAr || !nameFr || !VALID_TYPES.has(institutionType) || !VALID_REGIONS.has(region) || !wilayaCode || !wilayaAr || !wilayaFr) {
          continue;
        }
        const officialWebsite = raw.officialWebsite ? validateSafeHttpUrl(raw.officialWebsite) : null;
        await db
          .insert(institutions)
          .values({
            slug,
            supabaseId: cleanText(raw.supabaseId, 64) || null,
            nameAr,
            nameFr,
            shortName: cleanText(raw.shortName, 80),
            institutionType,
            historicalType: cleanText(raw.historicalType, 60),
            wilayaCode,
            wilayaAr,
            wilayaFr,
            region,
            isSouth: Boolean(raw.isSouth),
            cityAr: cleanText(raw.cityAr || wilayaAr, 100),
            cityFr: cleanText(raw.cityFr || wilayaFr, 100),
            officialWebsite,
            descriptionAr: cleanText(raw.descriptionAr, 1500),
            descriptionFr: cleanText(raw.descriptionFr, 1500),
            faculties: sanitizeFaculties(raw.faculties),
            academicLevels: sanitizeLevels(raw.academicLevels),
            establishedYear: Number.isFinite(Number(raw.establishedYear)) ? Number(raw.establishedYear) : null,
            isFeatured: Boolean(raw.isFeatured),
            isVerified: raw.isVerified !== false,
            officialSource: cleanText(raw.officialSource || "MESRS Official Update", 140),
            updatedAt: new Date()
          })
          .onConflictDoUpdate({
            target: institutions.slug,
            set: {
              nameAr,
              nameFr,
              shortName: cleanText(raw.shortName, 80),
              institutionType,
              historicalType: cleanText(raw.historicalType, 60),
              wilayaCode,
              wilayaAr,
              wilayaFr,
              region,
              isSouth: Boolean(raw.isSouth),
              cityAr: cleanText(raw.cityAr || wilayaAr, 100),
              cityFr: cleanText(raw.cityFr || wilayaFr, 100),
              ...(officialWebsite ? { officialWebsite } : {}),
              ...(raw.descriptionAr ? { descriptionAr: cleanText(raw.descriptionAr, 1500) } : {}),
              ...(raw.descriptionFr ? { descriptionFr: cleanText(raw.descriptionFr, 1500) } : {}),
              ...(Array.isArray(raw.faculties) && raw.faculties.length ? { faculties: sanitizeFaculties(raw.faculties) } : {}),
              isFeatured: Boolean(raw.isFeatured),
              isVerified: raw.isVerified !== false,
              officialSource: cleanText(raw.officialSource || "MESRS Official Update", 140),
              updatedAt: new Date()
            }
          });
        upserted++;
      }

      const [{ total }] = await db.select({ total: count() }).from(institutions);
      res.json({ ok: true, upserted, totalInDb: Number(total) });
    } catch (err) {
      handleDbRouteError(res, "[admin:institutions:import]", err, "Unable to import institutions directory update.");
    }
  });
}
