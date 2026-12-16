import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  Check,
  Compass,
  ExternalLink,
  Globe2,
  GraduationCap,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  Users,
  X
} from "lucide-react";
import {
  GLOBAL_COUNTRIES,
  GLOBAL_UNIVERSITIES,
  ORAN_ENRICHMENTS,
  type GlobalUniversity,
  type SocialLinks
} from "../data/globalUniversities";
import { getFreshIdToken } from "../lib/firebase";
import type { AppLanguage } from "../lib/languageStore";
import { resolveAppAssetUrl } from "../lib/mediaUrl";
import rawInstitutionsJson from "../../data/algerian-institutions.json";
import {
  fetchJsonWithTimeout,
  fetchWithTimeout,
  formatApiDiagnostic,
  hasConfiguredApiBackend,
  readSwrCache,
  useSwrResource
} from "../lib/swrFetch";

interface NationalInstitution {
  id: number;
  slug: string;
  nameAr: string;
  nameFr: string;
  shortName?: string;
  institutionType: string;
  wilayaCode: string;
  wilayaAr: string;
  wilayaFr: string;
  communeCode?: string;
  communeAr?: string;
  communeFr?: string;
  cityAr?: string;
  cityFr?: string;
  region: string;
  isSouth?: boolean;
  isFeatured?: boolean;
  establishedYear?: number | null;
  officialWebsite?: string | null;
  descriptionAr?: string | null;
  descriptionFr?: string | null;
  coverPath?: string | null;
  logoPath?: string | null;
  memberCount?: number;
  joined?: boolean;
  faculties?: Array<{ nameAr: string; nameFr: string; specialties?: string[] }>;
}

interface WilayaFacet {
  code: string;
  ar: string;
  fr: string;
  region: string;
  isSouth?: boolean;
  count?: number;
}

interface NationalBundle {
  institutions: NationalInstitution[];
  wilayas: WilayaFacet[];
  totalWilayas: number;
  totalCommunes: number;
}

interface UniversitiesTabProps {
  lang: AppLanguage;
  user: User | null;
}

type DirectoryScope = "national" | "global";
type SelectedDetail =
  | { kind: "national"; item: NationalInstitution }
  | { kind: "global"; item: GlobalUniversity };

function verifiedMediaUrl(relPath?: string | null): string | null {
  if (!relPath || !relPath.trim()) return null;
  const trimmed = relPath.trim();
  // Exclude generic shared stock/AI campus-covers; keep only authentic institution-media or direct URLs
  if (/campus-covers\//i.test(trimmed)) return null;
  return resolveAppAssetUrl(trimmed) || null;
}

function buildIdentityMonogram(shortName?: string | null, fallbackCode?: string, fallbackName?: string): string {
  const s = (shortName || "").trim();
  if (s && s.length <= 10) return s;
  if (fallbackCode && fallbackCode.trim()) return fallbackCode.trim().toUpperCase();
  const words = (fallbackName || "U")
    .replace(/[-–—]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${Array.from(words[0])[0] || ""}${Array.from(words[1])[0] || ""}`.toUpperCase();
  }
  return Array.from(words[0] || "U").slice(0, 2).join("").toUpperCase();
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function buildMapsDestination(name: string, parts: Array<string | undefined | null>): string {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of [name, ...parts]) {
    const val = (raw || "").trim();
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(val);
  }
  return clean.join(", ");
}

function getActorMeta(user: User | null) {
  return {
    memberName: user?.displayName || "Scholar",
    memberHandle: (user?.email?.split("@")[0] || "scholar").toLowerCase()
  };
}

function buildBundledNationalBundle(): NationalBundle {
  const rawList = Array.isArray(rawInstitutionsJson)
    ? (rawInstitutionsJson as unknown as NationalInstitution[])
    : [];
  const institutions = rawList.map((item, idx) => ({
    ...item,
    id: item.id || idx + 1
  }));
  const wilayaMap = new Map<string, WilayaFacet>();
  for (const inst of institutions) {
    const code = String(inst.wilayaCode || "").trim();
    if (!code || wilayaMap.has(code)) continue;
    wilayaMap.set(code, {
      code,
      ar: inst.wilayaAr || code,
      fr: inst.wilayaFr || code,
      region: inst.region || "center",
      isSouth: Boolean(inst.isSouth)
    });
  }
  const wilayas = Array.from(wilayaMap.values()).sort((a, b) =>
    a.code.localeCompare(b.code, "en")
  );
  return {
    institutions,
    wilayas,
    totalWilayas: 69,
    totalCommunes: 1541
  };
}

const BUNDLED_NATIONAL_BUNDLE = buildBundledNationalBundle();

function resolveOfficialSiteHref(rawWebsite: string | null | undefined): string | null {
  const trimmed = (rawWebsite || "").trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function buildUniversityPageUrl(slug: string): string {
  const base = import.meta.env.BASE_URL || "/";
  const prefix = base.endsWith("/") ? base : `${base}/`;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}${prefix}?tab=universities&uni=${encodeURIComponent(slug)}`;
}

const COPY: Record<
  AppLanguage,
  {
    heroEyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    nationalTab: string;
    globalTab: string;
    searchPlaceholder: string;
    allWilayas: string;
    allRegions: string;
    allTypes: string;
    allCountries: string;
    regions: Record<string, string>;
    types: Record<string, string>;
    oranBadge: string;
    joinedBadge: string;
    joinBtn: string;
    joinedBtn: string;
    whereBtn: string;
    detailsBtn: string;
    websiteBtn: string;
    closeBtn: string;
    retryBtn: string;
    loadError: string;
    cachedFallbackNote: string;
    emptyResult: string;
    facultiesTitle: string;
    distinctionTitle: string;
    achievementsTitle: string;
    majorsTitle: string;
    socialTitle: string;
    wayfinderTitle: string;
    detectLocation: string;
    locating: string;
    openGoogleMaps: string;
    distanceLabel: string;
    estTimeLabel: string;
    locationFallbackNote: string;
    statsUnis: string;
    statsWilayas: string;
    statsCommunes: string;
    statsGlobal: string;
    kmUnit: string;
    minUnit: string;
    membersWord: string;
  }
> = {
  ar: {
    heroEyebrow: "دليل التعليم العالي الرسمي · MESRS 2026",
    heroTitle: "دليل الجامعات والمؤسسات البحثية",
    heroSubtitle:
      "استعرض جميع الجامعات والمدارس العليا الجزائرية عبر 69 ولاية، إلى جانب أبرز الجامعات العالمية مع الموقع الجغرافي والحسابات الرسمية.",
    nationalTab: "الجامعات الجزائرية",
    globalTab: "الجامعات العالمية",
    searchPlaceholder: "ابحث باسم الجامعة، الولاية، البلدية، أو التخصص...",
    allWilayas: "كل الولايات (69)",
    allRegions: "كل الجهات",
    allTypes: "كل الأنواع",
    allCountries: "كل الدول",
    regions: { center: "الوسط", east: "الشرق", west: "الغرب", south: "الجنوب" },
    types: {
      university: "جامعة",
      university_center: "مركز جامعي",
      national_higher_school: "مدرسة وطنية عليا",
      higher_normal_school: "مدرسة عليا للأساتذة",
      continuing_education: "التكوين المتواصل"
    },
    oranBadge: "ولاية وهران",
    joinedBadge: "جامعتي",
    joinBtn: "انضمام وتعيين كجامعتي",
    joinedBtn: "منضم ✓",
    whereBtn: "أين جامعتي؟",
    detailsBtn: "صفحة الجامعة",
    websiteBtn: "الموقع الرسمي",
    closeBtn: "إغلاق",
    retryBtn: "إعادة المحاولة",
    loadError: "استغرق تحميل الدليل وقتاً أطول من المعتاد أو تعذّر الاتصال.",
    cachedFallbackNote: "تم عرض الدليل المحفوظ محلياً لعدم توفر التحديث من الخادم.",
    emptyResult: "لا توجد مؤسسات مطابقة لخيارات البحث الحالية.",
    facultiesTitle: "الكليات والمعاهد",
    distinctionTitle: "ما يميّز المؤسسة",
    achievementsTitle: "أبرز الإنجازات البحثية",
    majorsTitle: "التخصصات البارزة",
    socialTitle: "الحسابات الرسمية",
    wayfinderTitle: "أين جامعتي؟ — التوجيه والخرائط",
    detectLocation: "تحديد موقعي الحالي",
    locating: "جارٍ تحديد الموقع...",
    openGoogleMaps: "فتح الاتجاهات في خرائط Google",
    distanceLabel: "المسافة التقديرية",
    estTimeLabel: "الوقت التقديري بالسيارة",
    locationFallbackNote: "يمكنك فتح الموقع مباشرة في خرائط Google دون الحاجة لتفعيل GPS.",
    statsUnis: "مؤسسة وطنية",
    statsWilayas: "ولاية معتمدة",
    statsCommunes: "بلدية",
    statsGlobal: "جامعة عالمية",
    kmUnit: "كم",
    minUnit: "دقيقة",
    membersWord: "طالب"
  },
  en: {
    heroEyebrow: "OFFICIAL HIGHER EDUCATION DIRECTORY · MESRS 2026",
    heroTitle: "Universities & Research Institutions",
    heroSubtitle:
      "Browse Algerian universities and higher schools across all 69 wilayas alongside flagship global universities, maps, and official social links.",
    nationalTab: "Algerian Universities",
    globalTab: "Global Universities",
    searchPlaceholder: "Search university, wilaya, city, or specialty...",
    allWilayas: "All Wilayas (69)",
    allRegions: "All Regions",
    allTypes: "All Types",
    allCountries: "All Countries",
    regions: { center: "Center", east: "East", west: "West", south: "South" },
    types: {
      university: "University",
      university_center: "University Center",
      national_higher_school: "National Higher School",
      higher_normal_school: "Higher Normal School",
      continuing_education: "Continuing Education"
    },
    oranBadge: "Oran Hub",
    joinedBadge: "My University",
    joinBtn: "Join & Set Primary",
    joinedBtn: "Joined ✓",
    whereBtn: "Where is my uni?",
    detailsBtn: "University Page",
    websiteBtn: "Official Site",
    closeBtn: "Close",
    retryBtn: "Retry",
    loadError: "Loading the directory took too long or could not reach the server.",
    cachedFallbackNote: "Showing cached local directory because live server refresh is unavailable.",
    emptyResult: "No matching institutions found.",
    facultiesTitle: "Faculties & Institutes",
    distinctionTitle: "Academic Distinction",
    achievementsTitle: "Key Research Achievements",
    majorsTitle: "Key Majors",
    socialTitle: "Official Channels",
    wayfinderTitle: "Where is my university? — Maps & Distance",
    detectLocation: "Detect My Location",
    locating: "Locating...",
    openGoogleMaps: "Open Directions in Google Maps",
    distanceLabel: "Estimated Distance",
    estTimeLabel: "Estimated Drive Time",
    locationFallbackNote: "You can open Google Maps directions directly even without GPS permission.",
    statsUnis: "National Institutions",
    statsWilayas: "Official Wilayas",
    statsCommunes: "Communes",
    statsGlobal: "Global Universities",
    kmUnit: "km",
    minUnit: "min",
    membersWord: "scholars"
  },
  fr: {
    heroEyebrow: "ANNUAIRE OFFICIEL MESRS 2026",
    heroTitle: "Universités & Institutions de Recherche",
    heroSubtitle:
      "Explorez toutes les universités et écoles nationales à travers les 69 wilayas d'Algérie ainsi que les pôles mondiaux majeurs.",
    nationalTab: "Universités d'Algérie",
    globalTab: "Universités Mondiales",
    searchPlaceholder: "Rechercher par université, wilaya, ville ou filière...",
    allWilayas: "Toutes les wilayas (69)",
    allRegions: "Toutes les régions",
    allTypes: "Tous les types",
    allCountries: "Tous les pays",
    regions: { center: "Centre", east: "Est", west: "Ouest", south: "Sud" },
    types: {
      university: "Université",
      university_center: "Centre universitaire",
      national_higher_school: "École nationale supérieure",
      higher_normal_school: "École normale supérieure",
      continuing_education: "Formation continue"
    },
    oranBadge: "Pôle d'Oran",
    joinedBadge: "Mon université",
    joinBtn: "Rejoindre",
    joinedBtn: "Inscrit ✓",
    whereBtn: "Localiser",
    detailsBtn: "Page complète",
    websiteBtn: "Site officiel",
    closeBtn: "Fermer",
    retryBtn: "Réessayer",
    loadError: "Le chargement de l'annuaire a expiré ou échoué.",
    cachedFallbackNote: "Annuaire local affiché ; l'actualisation en ligne est indisponible.",
    emptyResult: "Aucun établissement trouvé.",
    facultiesTitle: "Facultés & Instituts",
    distinctionTitle: "Distinction Académique",
    achievementsTitle: "Réalisations de Recherche",
    majorsTitle: "Filières Clés",
    socialTitle: "Réseaux Officiels",
    wayfinderTitle: "Localisation & Itinéraire",
    detectLocation: "Détecter ma position",
    locating: "Localisation...",
    openGoogleMaps: "Ouvrir sur Google Maps",
    distanceLabel: "Distance estimée",
    estTimeLabel: "Temps de trajet",
    locationFallbackNote: "Vous pouvez ouvrir Google Maps directement sans activer le GPS.",
    statsUnis: "Établissements",
    statsWilayas: "Wilayas",
    statsCommunes: "Communes",
    statsGlobal: "Universités mondiales",
    kmUnit: "km",
    minUnit: "min",
    membersWord: "étudiants"
  }
};

export const UniversitiesTab: React.FC<UniversitiesTabProps> = ({ lang, user }) => {
  const copy = COPY[lang] || COPY.ar;
  const actor = getActorMeta(user);
  const base = import.meta.env.BASE_URL || "/";
  const emblemSrc = `${base}assets/aistudio/1796885451652_6dea4665.jpg`;

  const [scope, setScope] = useState<DirectoryScope>("national");
  const [search, setSearch] = useState("");
  const [wilayaFilter, setWilayaFilter] = useState("");
  const [regionFilter, setRegionFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [selectedDetail, setSelectedDetail] = useState<SelectedDetail | null>(null);
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [refreshError, setRefreshError] = useState<string | null>(null);

  // Wayfinder state
  const [wayfinderTarget, setWayfinderTarget] = useState<{
    name: string;
    coords?: [number, number];
    mapQuery: string;
  } | null>(null);
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoErr, setGeoErr] = useState<string | null>(null);

  const markImageBroken = (url: string) => {
    setBrokenImages((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  // Instant display from SWR cache or bundled local dataset, with 8s background refresh timeout
  const nationalSwr = useSwrResource<NationalBundle>(
    "universities_national_v2",
    async (signal) => {
      if (hasConfiguredApiBackend()) {
        try {
          const [instSettled, facetsSettled] = await Promise.allSettled([
            fetchJsonWithTimeout<{ institutions: NationalInstitution[] }>(
              "/api/institutions",
              { signal },
              8000
            ),
            fetchJsonWithTimeout<{
              wilayas: WilayaFacet[];
              totalWilayas: number;
              totalCommunes: number;
            }>("/api/institutions/facets", { signal }, 8000)
          ]);

          const instRes = instSettled.status === "fulfilled" ? instSettled.value : null;
          const facetsRes = facetsSettled.status === "fulfilled" ? facetsSettled.value : null;

          if (Array.isArray(instRes?.institutions) && instRes.institutions.length > 0) {
            setRefreshError(null);
            return {
              institutions: instRes.institutions,
              wilayas:
                facetsRes?.wilayas && facetsRes.wilayas.length > 0
                  ? facetsRes.wilayas
                  : BUNDLED_NATIONAL_BUNDLE.wilayas,
              totalWilayas: facetsRes?.totalWilayas || 69,
              totalCommunes: facetsRes?.totalCommunes || 1541
            };
          }

          if (instSettled.status === "rejected") {
            throw instSettled.reason;
          }
          if (facetsSettled.status === "rejected") {
            throw facetsSettled.reason;
          }
        } catch (err) {
          const cached = readSwrCache<NationalBundle>("universities_national_v2");
          const anyErr = err as { status?: number } | null;
          const statusSuffix =
            typeof anyErr?.status === "number" ? ` (HTTP ${anyErr.status})` : "";
          const baseDiag = formatApiDiagnostic(err, lang, copy.cachedFallbackNote);
          setRefreshError(
            anyErr?.status && anyErr.status >= 500
              ? `${copy.cachedFallbackNote}${statusSuffix}`
              : baseDiag
          );
          if (cached && Array.isArray(cached.institutions) && cached.institutions.length > 0) {
            return cached;
          }
          try {
            const rawGeoRes = await fetchWithTimeout(`${base}data/algerian-geo-2026.json`, { signal }, 4000);
            if (rawGeoRes.ok) {
              const rawGeo = await rawGeoRes.json();
              return {
                institutions: BUNDLED_NATIONAL_BUNDLE.institutions,
                wilayas: Array.isArray(rawGeo?.wilayas) ? rawGeo.wilayas : BUNDLED_NATIONAL_BUNDLE.wilayas,
                totalWilayas: Number(rawGeo?.metadata?.totalWilayas) || 69,
                totalCommunes: Number(rawGeo?.metadata?.totalCommunes) || 1541
              };
            }
          } catch {
            // Keep bundled institutions ready without blocking UI
          }
          return BUNDLED_NATIONAL_BUNDLE;
        }
      }

      const [rawInstsRes, rawGeoRes] = await Promise.all([
        fetchWithTimeout(`${base}data/algerian-institutions.json`, { signal }, 8000),
        fetchWithTimeout(`${base}data/algerian-geo-2026.json`, { signal }, 8000)
      ]);
      if (!rawInstsRes.ok) {
        throw new Error(`Institutions dataset HTTP ${rawInstsRes.status}`);
      }
      const rawInsts = (await rawInstsRes.json()) as NationalInstitution[];
      const rawGeo = rawGeoRes.ok ? await rawGeoRes.json() : { wilayas: [], metadata: {} };
      setRefreshError(null);
      return {
        institutions:
          Array.isArray(rawInsts) && rawInsts.length > 0
            ? rawInsts.map((item, idx) => ({ ...item, id: item.id || idx + 1 }))
            : BUNDLED_NATIONAL_BUNDLE.institutions,
        wilayas:
          Array.isArray(rawGeo?.wilayas) && rawGeo.wilayas.length > 0
            ? rawGeo.wilayas
            : BUNDLED_NATIONAL_BUNDLE.wilayas,
        totalWilayas: Number(rawGeo?.metadata?.totalWilayas) || 69,
        totalCommunes: Number(rawGeo?.metadata?.totalCommunes) || 1541
      };
    },
    { timeoutMs: 8000 }
  );

  const activeNationalBundle =
    nationalSwr.data && nationalSwr.data.institutions.length > 0
      ? nationalSwr.data
      : BUNDLED_NATIONAL_BUNDLE;
  const nationalList = activeNationalBundle.institutions;
  const wilayaList = activeNationalBundle.wilayas;

  // Lock background page scroll cleanly whenever either modal is open
  const hasModalOpen = Boolean(selectedDetail || wayfinderTarget);
  useEffect(() => {
    if (!hasModalOpen || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (wayfinderTarget) setWayfinderTarget(null);
        else setSelectedDetail(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [hasModalOpen, wayfinderTarget]);

  const deepLinkAppliedRef = useRef(false);
  useEffect(() => {
    if (deepLinkAppliedRef.current || typeof window === "undefined") return;
    const uniSlug = new URLSearchParams(window.location.search).get("uni")?.trim();
    if (!uniSlug) {
      deepLinkAppliedRef.current = true;
      return;
    }
    const globalMatch = GLOBAL_UNIVERSITIES.find((g) => g.slug === uniSlug);
    if (globalMatch) {
      deepLinkAppliedRef.current = true;
      setScope("global");
      setSelectedDetail({ kind: "global", item: globalMatch });
      return;
    }
    if (nationalList.length > 0) {
      const natMatch = nationalList.find(
        (n) => n.slug === uniSlug || String(n.id) === uniSlug
      );
      deepLinkAppliedRef.current = true;
      if (natMatch) {
        setScope("national");
        setSelectedDetail({ kind: "national", item: natMatch });
      }
    }
  }, [nationalList]);

  const filteredNational = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = nationalList.filter((inst) => {
      if (wilayaFilter && inst.wilayaCode !== wilayaFilter) return false;
      if (regionFilter) {
        if (regionFilter === "south" ? !inst.isSouth : inst.region !== regionFilter) {
          return false;
        }
      }
      if (typeFilter && inst.institutionType !== typeFilter) return false;
      if (q) {
        const hay = [
          inst.nameAr,
          inst.nameFr,
          inst.shortName,
          inst.wilayaAr,
          inst.wilayaFr,
          inst.communeAr,
          inst.communeFr,
          inst.cityAr,
          inst.cityFr
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // Prioritize Oran & featured universities first
    return list.sort((a, b) => {
      const aOran = a.wilayaCode === "31" ? 1 : 0;
      const bOran = b.wilayaCode === "31" ? 1 : 0;
      if (aOran !== bOran) return bOran - aOran;
      return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
    });
  }, [nationalList, search, wilayaFilter, regionFilter, typeFilter]);

  const filteredGlobal = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GLOBAL_UNIVERSITIES.filter((g) => {
      if (countryFilter && g.countryCode !== countryFilter) return false;
      if (q) {
        const hay = [
          g.nameAr,
          g.nameEn,
          g.nameFr,
          g.shortName,
          g.countryAr,
          g.countryEn,
          g.countryFr,
          g.cityAr,
          g.cityEn
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [search, countryFilter]);

  const handleJoinInstitution = async (inst: NationalInstitution) => {
    if (joiningId === inst.id) return;
    setJoiningId(inst.id);
    try {
      const token = await getFreshIdToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetchWithTimeout(
        `/api/institutions/${encodeURIComponent(inst.slug || String(inst.id))}/join`,
        {
          method: inst.joined ? "DELETE" : "POST",
          headers,
          body: JSON.stringify({
            memberName: actor.memberName,
            memberHandle: actor.memberHandle,
            setAsPrimary: true
          })
        },
        8000
      );
      if (res.status === 401 && !token) {
        setRefreshError(
          lang === "ar"
            ? "يتطلب الانضمام إلى المؤسسة تسجيل الدخول. يمكنك تصفح المؤسسات كضيف."
            : lang === "fr"
              ? "Connectez-vous pour rejoindre un établissement. La consultation reste disponible en invité."
              : "Sign in to join an institution. Browsing remains available as a guest."
        );
        return;
      }
      if (!res.ok) throw new Error(`Institution membership request failed (${res.status})`);
      if (res.ok) {
        setRefreshError(null);
        const payload = await res.json();
        const nextJoined = !inst.joined;
        const nextCount =
          typeof payload?.memberCount === "number"
            ? payload.memberCount
            : Math.max(0, (inst.memberCount || 0) + (nextJoined ? 1 : -1));
        nationalSwr.setData((prev) => {
          const baseBundle = prev && prev.institutions.length > 0 ? prev : BUNDLED_NATIONAL_BUNDLE;
          return {
            ...baseBundle,
            institutions: baseBundle.institutions.map((row) =>
              row.id === inst.id
                ? { ...row, joined: nextJoined, memberCount: nextCount }
                : row
            )
          };
        });
        setSelectedDetail((curr) =>
          curr && curr.kind === "national" && curr.item.id === inst.id
            ? { kind: "national", item: { ...curr.item, joined: nextJoined, memberCount: nextCount } }
            : curr
        );
      }
    } catch {
      // Ignore transient offline join error cleanly
    } finally {
      setJoiningId(null);
    }
  };

  const openWayfinder = (name: string, coords: [number, number] | undefined, mapQuery: string) => {
    setGeoErr(null);
    setWayfinderTarget({ name, coords, mapQuery });
  };

  const handleDetectLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoErr(copy.locationFallbackNote);
      return;
    }
    setLocating(true);
    setGeoErr(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords([pos.coords.latitude, pos.coords.longitude]);
        setLocating(false);
      },
      () => {
        setGeoErr(copy.locationFallbackNote);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 7000 }
    );
  };

  const renderSocialLinks = (social?: SocialLinks, website?: string | null) => {
    const links: Array<{ label: string; url: string }> = [];
    if (website) links.push({ label: copy.websiteBtn, url: website });
    if (social?.facebook) links.push({ label: "Facebook", url: social.facebook });
    if (social?.linkedin) links.push({ label: "LinkedIn", url: social.linkedin });
    if (social?.x) links.push({ label: "X", url: social.x });
    if (social?.youtube) links.push({ label: "YouTube", url: social.youtube });
    if (!links.length) return null;
    return (
      <div className="flex flex-wrap items-center gap-2">
        {links.map((l) => (
          <a
            key={l.label}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[34px] px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[var(--gold)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
          >
            <span>{l.label}</span>
            <ExternalLink className="w-3 h-3 opacity-75" />
          </a>
        ))}
      </div>
    );
  };

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} className="space-y-3 sm:space-y-4">
      {/* Universities Hero — Compact on mobile so cards appear immediately above the fold */}
      <section
        className="univ-hero rounded-[20px] sm:rounded-[22px] p-3 sm:p-5 border border-[#D4AE74]/45 shadow-[var(--card-shadow)] space-y-2.5 sm:space-y-3.5 text-white overflow-hidden"
        style={{
          opacity: 1,
          animation: "none",
          background: "linear-gradient(135deg, #050A2E 0%, #0E1546 58%, #14226B 100%)"
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3.5 w-full">
          <div className="flex items-center gap-2.5 sm:gap-3.5 w-full lg:flex-1 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl overflow-hidden border border-[#D4AE74]/70 bg-[#050A2E] shrink-0 flex items-center justify-center">
              {!brokenImages[emblemSrc] ? (
                <img
                  src={emblemSrc}
                  alt="7Salah Scholar"
                  onError={() => markImageBroken(emblemSrc)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6 text-[#F4D992]" aria-hidden="true" />
              )}
            </div>
            <div className="flex-1 min-w-0 w-full">
              <p className="text-[10px] sm:text-[11px] font-extrabold tracking-wide text-[#E5C793] uppercase truncate">
                {copy.heroEyebrow}
              </p>
              <h1 className="text-base sm:text-xl font-extrabold text-white mt-0.5 leading-snug break-words">
                {copy.heroTitle}
              </h1>
              <p className="hidden sm:block text-xs sm:text-sm text-[#DCE4FA] mt-0.5 leading-relaxed max-w-3xl break-words">
                {copy.heroSubtitle}
              </p>
            </div>
          </div>

          {/* Scope Toggle: National vs Global */}
          <div
            role="tablist"
            className="grid grid-cols-2 w-full lg:w-auto lg:inline-flex rounded-xl bg-[#050A2E] p-1 border border-[#D4AE74]/45 shrink-0 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scope === "national"}
              onClick={() => setScope("national")}
              className={`min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 text-center leading-tight cursor-pointer transition-colors ${
                scope === "national"
                  ? "btn-gold-gradient text-[#050A2E]"
                  : "text-[#D7E0F7] hover:text-white"
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">{copy.nationalTab}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scope === "global"}
              onClick={() => setScope("global")}
              className={`min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 text-center leading-tight cursor-pointer transition-colors ${
                scope === "global"
                  ? "btn-gold-gradient text-[#050A2E]"
                  : "text-[#D7E0F7] hover:text-white"
              }`}
            >
              <Globe2 className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">{copy.globalTab}</span>
            </button>
          </div>
        </div>

        {/* Summary Counters Strip — Single compact 4-column row */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
          <div className="rounded-lg sm:rounded-xl bg-white/10 border border-white/15 px-1.5 py-1.5 sm:px-3 sm:py-2 text-center">
            <div className="text-sm sm:text-lg font-extrabold text-[#E5C793] tabular-nums leading-tight">
              {nationalList.length || 117}
            </div>
            <div className="text-[10px] sm:text-[11px] font-semibold text-[#DCE4FA] truncate">
              {copy.statsUnis}
            </div>
          </div>
          <div className="rounded-lg sm:rounded-xl bg-white/10 border border-white/15 px-1.5 py-1.5 sm:px-3 sm:py-2 text-center">
            <div className="text-sm sm:text-lg font-extrabold text-[#E5C793] tabular-nums leading-tight">
              {nationalSwr.data?.totalWilayas || 69}
            </div>
            <div className="text-[10px] sm:text-[11px] font-semibold text-[#DCE4FA] truncate">
              {copy.statsWilayas}
            </div>
          </div>
          <div className="rounded-lg sm:rounded-xl bg-white/10 border border-white/15 px-1.5 py-1.5 sm:px-3 sm:py-2 text-center">
            <div className="text-sm sm:text-lg font-extrabold text-[#E5C793] tabular-nums leading-tight">
              {nationalSwr.data?.totalCommunes || 1541}
            </div>
            <div className="text-[10px] sm:text-[11px] font-semibold text-[#DCE4FA] truncate">
              {copy.statsCommunes}
            </div>
          </div>
          <div className="rounded-lg sm:rounded-xl bg-white/10 border border-white/15 px-1.5 py-1.5 sm:px-3 sm:py-2 text-center">
            <div className="text-sm sm:text-lg font-extrabold text-[#E5C793] tabular-nums leading-tight">
              {GLOBAL_UNIVERSITIES.length}
            </div>
            <div className="text-[10px] sm:text-[11px] font-semibold text-[#DCE4FA] truncate">
              {copy.statsGlobal}
            </div>
          </div>
        </div>
      </section>

      {/* Filters Card */}
      <section className="research-card p-2.5 sm:p-4 space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[var(--text-secondary)] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className="w-full min-h-[38px] sm:min-h-[42px] ps-9 pe-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] focus:border-[var(--gold)] text-xs sm:text-sm text-[var(--text-primary)]"
            />
          </div>

          {scope === "national" ? (
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto">
              <select
                value={wilayaFilter}
                onChange={(e) => setWilayaFilter(e.target.value)}
                aria-label={copy.allWilayas}
                className="col-span-2 sm:col-span-1 w-full sm:w-auto min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs sm:text-sm font-bold text-[var(--text-primary)]"
              >
                <option value="">{copy.allWilayas}</option>
                {wilayaList.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.code} — {lang === "ar" ? w.ar : w.fr}
                  </option>
                ))}
              </select>

              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                aria-label={copy.allRegions}
                className="w-full sm:w-auto min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs sm:text-sm font-bold text-[var(--text-primary)]"
              >
                <option value="">{copy.allRegions}</option>
                {Object.entries(copy.regions).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                aria-label={copy.allTypes}
                className="w-full sm:w-auto min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs sm:text-sm font-bold text-[var(--text-primary)]"
              >
                <option value="">{copy.allTypes}</option>
                {Object.entries(copy.types).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              aria-label={copy.allCountries}
              className="w-full sm:w-auto min-h-[38px] sm:min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs sm:text-sm font-bold text-[var(--text-primary)]"
            >
              <option value="">{copy.allCountries}</option>
              {GLOBAL_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {lang === "ar" ? c.ar : lang === "fr" ? c.fr : c.en}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
          <p className="text-[11px] sm:text-xs font-bold text-[var(--text-secondary)]" aria-live="polite">
            {scope === "national"
              ? lang === "ar"
                ? `عرض ${filteredNational.length} من ${nationalList.length} مؤسسة`
                : lang === "fr"
                  ? `${filteredNational.length} sur ${nationalList.length} établissements`
                  : `Showing ${filteredNational.length} of ${nationalList.length} institutions`
              : lang === "ar"
                ? `عرض ${filteredGlobal.length} من ${GLOBAL_UNIVERSITIES.length} جامعة`
                : lang === "fr"
                  ? `${filteredGlobal.length} sur ${GLOBAL_UNIVERSITIES.length} universités`
                  : `Showing ${filteredGlobal.length} of ${GLOBAL_UNIVERSITIES.length} universities`}
          </p>
          {(search || (scope === "national" && (wilayaFilter || regionFilter || typeFilter)) || (scope === "global" && countryFilter)) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setWilayaFilter("");
                setRegionFilter("");
                setTypeFilter("");
                setCountryFilter("");
              }}
              className="min-h-[32px] px-3 rounded-lg border border-[var(--gold)]/50 bg-[var(--tag-bg)] text-[11px] font-extrabold text-[var(--tag-text)] hover:border-[var(--gold)] transition-colors"
            >
              {lang === "ar" ? "مسح عوامل التصفية" : lang === "fr" ? "Effacer les filtres" : "Clear filters"}
            </button>
          )}
        </div>
      </section>

      {/* Calm Compact Offline/Fallback Refresh Notice (never obscures or pushes list down) */}
      {scope === "national" &&
        !nationalSwr.loading &&
        !nationalSwr.refreshing &&
        (refreshError || nationalSwr.error || nationalSwr.staleError) && (
          <div
            role="status"
            className="rounded-xl px-3 py-2 border border-[var(--gold)]/45 bg-[var(--tag-bg)] flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[var(--tag-text)] min-w-0">
              <AlertCircle className="w-3.5 h-3.5 text-[var(--gold-dark)] shrink-0" />
              <span className="truncate">
                {refreshError || copy.cachedFallbackNote}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setRefreshError(null);
                nationalSwr.retry();
              }}
              className="min-h-[30px] px-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--gold)]/55 text-[11px] font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1 shrink-0 cursor-pointer hover:border-[var(--gold)]"
            >
              <RotateCcw className="w-3 h-3 text-[var(--gold-dark)]" />
              <span>{copy.retryBtn}</span>
            </button>
          </div>
        )}

      {/* National Universities Grid (Always rendered immediately without blur/skeleton) */}
      {scope === "national" && (
        <>
          {filteredNational.length === 0 ? (
            <div className="research-card p-8 text-center text-sm font-semibold text-[var(--text-secondary)]">
              {copy.emptyResult}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredNational.map((inst) => {
                const enrich = ORAN_ENRICHMENTS[inst.slug];
                const coverUrl = verifiedMediaUrl(inst.coverPath);
                const logoUrl = verifiedMediaUrl(inst.logoPath);
                const hasRealCover = Boolean(coverUrl && !brokenImages[coverUrl]);
                const hasRealLogo = Boolean(logoUrl && !brokenImages[logoUrl]);
                const monogram = buildIdentityMonogram(inst.shortName, inst.wilayaCode, inst.nameFr || inst.nameAr);
                const coords = enrich?.coords;
                const title = lang === "ar" ? inst.nameAr : inst.nameFr || inst.nameAr;
                const secondary = lang === "ar" ? inst.nameFr : inst.nameAr;
                const distinction =
                  lang === "ar"
                    ? enrich?.distinctionAr || inst.descriptionAr
                    : lang === "fr"
                      ? enrich?.distinctionFr || inst.descriptionFr
                      : enrich?.distinctionEn || inst.descriptionFr;
                const locLabel = [
                  lang === "ar" ? inst.wilayaAr : inst.wilayaFr,
                  lang === "ar" ? inst.communeAr || inst.cityAr : inst.communeFr || inst.cityFr
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <article
                    key={inst.id || inst.slug}
                    className={`research-card interactive-card overflow-hidden flex flex-col ${
                      inst.wilayaCode === "31" ? "border-[var(--gold)]/65" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDetail({ kind: "national", item: inst })}
                      className="relative h-32 sm:h-40 w-full bg-gradient-to-br from-[#050A2E] via-[#0E1546] to-[#14226B] overflow-hidden text-start cursor-pointer"
                    >
                      {hasRealCover && coverUrl ? (
                        <img
                          src={coverUrl}
                          alt={title}
                          loading="lazy"
                          onError={() => markImageBroken(coverUrl)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center px-4 pb-3 pt-6 bg-[radial-gradient(circle_at_top_right,rgba(212,174,116,0.18),transparent_60%)]">
                          {hasRealLogo && logoUrl ? (
                            <div className="w-16 h-16 rounded-2xl bg-white/95 border-2 border-[#D4AE74] p-1.5 shadow-lg flex items-center justify-center overflow-hidden">
                              <img
                                src={logoUrl}
                                alt={title}
                                loading="lazy"
                                onError={() => markImageBroken(logoUrl)}
                                className="w-full h-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="w-16 h-16 rounded-2xl bg-[#0E1546]/90 border-2 border-[#D4AE74]/80 shadow-lg flex flex-col items-center justify-center px-1.5">
                              <GraduationCap className="w-4 h-4 text-[#D4AE74] mb-0.5" />
                              <span className="text-[11px] font-extrabold text-[#F4D992] tracking-wider truncate max-w-full">
                                {monogram}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#050A2E]/90 via-[#050A2E]/15 to-transparent pointer-events-none" />
                      <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-[#050A2E]/85 border border-[#D4AE74]/60 text-[11px] font-extrabold text-[#F3D286] truncate max-w-[65%]">
                          {copy.types[inst.institutionType] || inst.institutionType}
                        </span>
                        {inst.wilayaCode === "31" && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#D4AE74] text-[#050A2E] text-[11px] font-extrabold shrink-0">
                            {copy.oranBadge}
                          </span>
                        )}
                      </div>
                      <div className="absolute bottom-2.5 inset-x-3 flex items-end justify-between gap-2">
                        <span className="text-xs font-extrabold text-white truncate">
                          {inst.shortName || inst.wilayaCode}
                        </span>
                        {typeof inst.memberCount === "number" && inst.memberCount > 0 && (
                          <span className="text-[11px] font-bold text-[#F3D286] inline-flex items-center gap-1 shrink-0 tabular-nums">
                            <Users className="w-3 h-3" />
                            {inst.memberCount}
                          </span>
                        )}
                      </div>
                    </button>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedDetail({ kind: "national", item: inst })}
                          className="text-start cursor-pointer"
                        >
                          <h2 className="text-sm sm:text-[15px] font-extrabold text-[var(--text-primary)] leading-snug hover:text-[var(--gold-text)] transition-colors">
                            {title}
                          </h2>
                        </button>
                        {secondary && secondary !== title && (
                          <p className="text-[11.5px] font-semibold text-[var(--text-secondary)] truncate">
                            {secondary}
                          </p>
                        )}
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--gold-text)]">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{locLabel}</span>
                        </div>
                        {distinction && (
                          <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                            {distinction}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-card)]">
                        <button
                          type="button"
                          onClick={() => setSelectedDetail({ kind: "national", item: inst })}
                          className="btn-gold-gradient flex-1 min-h-[38px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                          <span>{copy.detailsBtn}</span>
                        </button>
                        {(() => {
                          const officialHref = resolveOfficialSiteHref(inst.officialWebsite);
                          if (!officialHref) return null;
                          return (
                            <a
                              href={officialHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title={copy.websiteBtn}
                              className="min-h-[38px] px-3 rounded-xl border border-[var(--gold)]/55 bg-[var(--tag-bg)] hover:border-[var(--gold)] text-xs font-extrabold text-[var(--gold-text)] inline-flex items-center gap-1"
                            >
                              <Globe2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{copy.websiteBtn}</span>
                              <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                            </a>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => {
                            const natCity =
                              lang === "ar"
                                ? inst.communeAr || inst.cityAr
                                : inst.communeFr || inst.cityFr;
                            const natWilaya = lang === "ar" ? inst.wilayaAr : inst.wilayaFr;
                            openWayfinder(
                              title,
                              coords,
                              buildMapsDestination(title, [
                                natCity,
                                natWilaya,
                                lang === "ar" ? "الجزائر" : lang === "fr" ? "Algérie" : "Algeria"
                              ])
                            );
                          }}
                          title={copy.whereBtn}
                          className="min-h-[36px] px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[var(--gold)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Compass className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
                          <span>{copy.whereBtn}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Global Universities Grid */}
      {scope === "global" && filteredGlobal.length === 0 && (
        <div className="research-card p-8 text-center space-y-2" role="status">
          <Globe2 className="w-8 h-8 mx-auto text-[var(--gold-dark)]" aria-hidden="true" />
          <p className="text-sm font-extrabold text-[var(--text-primary)]">
            {lang === "ar" ? "لم نعثر على جامعة تطابق بحثك" : lang === "fr" ? "Aucune université ne correspond à votre recherche" : "No universities match your search"}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {lang === "ar" ? "جرّب تغيير كلمات البحث أو مسح عوامل التصفية." : lang === "fr" ? "Essayez d'autres mots-clés ou effacez les filtres." : "Try different keywords or clear your filters."}
          </p>
        </div>
      )}
      {scope === "global" && filteredGlobal.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGlobal.map((g) => {
            const title =
              lang === "ar" ? g.nameAr : lang === "fr" ? g.nameFr : g.nameEn;
            const countryName =
              lang === "ar" ? g.countryAr : lang === "fr" ? g.countryFr : g.countryEn;
            const cityName = lang === "ar" ? g.cityAr : lang === "fr" ? g.cityFr : g.cityEn;
            const distinction =
              lang === "ar"
                ? g.distinctionAr
                : lang === "fr"
                  ? g.distinctionFr
                  : g.distinctionEn;
            const coverUrl = verifiedMediaUrl(g.coverPath);
            const hasRealCover = Boolean(coverUrl && !brokenImages[coverUrl]);
            const monogram = buildIdentityMonogram(g.shortName, g.countryCode, g.nameEn);

            return (
              <article
                key={g.slug}
                className="research-card interactive-card overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setSelectedDetail({ kind: "global", item: g })}
                  className="relative h-40 w-full bg-gradient-to-br from-[#050A2E] via-[#0E1546] to-[#14226B] overflow-hidden text-start cursor-pointer"
                >
                  {hasRealCover && coverUrl ? (
                    <img
                      src={coverUrl}
                      alt={title}
                      loading="lazy"
                      onError={() => markImageBroken(coverUrl)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center px-4 pb-3 pt-6 bg-[radial-gradient(circle_at_top_right,rgba(212,174,116,0.18),transparent_60%)]">
                      <div className="w-16 h-16 rounded-2xl bg-[#0E1546]/90 border-2 border-[#D4AE74]/80 shadow-lg flex flex-col items-center justify-center px-1.5">
                        <Globe2 className="w-4 h-4 text-[#D4AE74] mb-0.5" />
                        <span className="text-[11px] font-extrabold text-[#F4D992] tracking-wider truncate max-w-full">
                          {monogram}
                        </span>
                      </div>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050A2E]/90 via-[#050A2E]/15 to-transparent pointer-events-none" />
                  <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#050A2E]/85 border border-white/25 text-[11px] font-extrabold text-white truncate max-w-[68%]">
                      {countryName}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#D4AE74] text-[#050A2E] text-[11px] font-extrabold tabular-nums shrink-0">
                      {g.establishedYear}
                    </span>
                  </div>
                  <div className="absolute bottom-2.5 inset-x-3 text-xs font-extrabold text-[#F3D286] truncate">
                    {g.shortName}
                  </div>
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedDetail({ kind: "global", item: g })}
                      className="text-start cursor-pointer"
                    >
                      <h2 className="text-sm sm:text-[15px] font-extrabold text-[var(--text-primary)] leading-snug hover:text-[var(--gold-text)] transition-colors">
                        {title}
                      </h2>
                    </button>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--gold-text)]">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{cityName}</span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {distinction}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-card)]">
                    <button
                      type="button"
                      onClick={() => setSelectedDetail({ kind: "global", item: g })}
                      className="btn-gold-gradient flex-1 min-h-[38px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                      <span>{copy.detailsBtn}</span>
                    </button>
                    {(() => {
                      const officialHref = resolveOfficialSiteHref(g.officialWebsite);
                      if (!officialHref) return null;
                      return (
                        <a
                          href={officialHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title={copy.websiteBtn}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--gold)]/55 bg-[var(--tag-bg)] hover:border-[var(--gold)] text-xs font-extrabold text-[var(--gold-text)] inline-flex items-center gap-1"
                        >
                          <Globe2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{copy.websiteBtn}</span>
                          <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                        </a>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() =>
                        openWayfinder(
                          title,
                          g.coords,
                          buildMapsDestination(title, [cityName, countryName]) || g.mapQuery
                        )
                      }
                      className="min-h-[36px] px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[var(--gold)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
                      <span>{copy.whereBtn}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Institution Full Profile Modal (Portaled to document.body above sticky/fixed navigation) */}
      {selectedDetail &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            dir={lang === "ar" ? "rtl" : "ltr"}
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-[#050A2E]/78 flex items-center justify-center p-2.5 sm:p-5"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedDetail(null);
            }}
          >
            <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-[22px] bg-[var(--bg-card)] border border-[var(--border-card)] shadow-2xl">
              {selectedDetail.kind === "national" ? (
                (() => {
                  const inst = selectedDetail.item;
                  const enrich = ORAN_ENRICHMENTS[inst.slug];
                  const title = lang === "ar" ? inst.nameAr : inst.nameFr || inst.nameAr;
                  const coverUrl = verifiedMediaUrl(inst.coverPath);
                  const logoUrl = verifiedMediaUrl(inst.logoPath);
                  const hasRealCover = Boolean(coverUrl && !brokenImages[coverUrl]);
                  const hasRealLogo = Boolean(logoUrl && !brokenImages[logoUrl]);
                  const monogram = buildIdentityMonogram(inst.shortName, inst.wilayaCode, inst.nameFr || inst.nameAr);
                  const coords = enrich?.coords;
                  const distinction =
                    lang === "ar"
                      ? enrich?.distinctionAr || inst.descriptionAr
                      : lang === "fr"
                        ? enrich?.distinctionFr || inst.descriptionFr
                        : enrich?.distinctionEn || inst.descriptionFr;
                  const achievements =
                    lang === "ar"
                      ? enrich?.achievementsAr
                      : lang === "fr"
                        ? enrich?.achievementsFr
                        : enrich?.achievementsEn;
                  const majors =
                    lang === "ar"
                      ? enrich?.majorsAr
                      : lang === "fr"
                        ? enrich?.majorsFr
                        : enrich?.majorsEn;

                  return (
                    <>
                      <div className="relative h-28 sm:h-40 bg-gradient-to-br from-[#050A2E] via-[#0E1546] to-[#14226B] overflow-hidden">
                      {hasRealCover && coverUrl ? (
                        <img
                          src={coverUrl}
                          alt={title}
                          onError={() => markImageBroken(coverUrl)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center pb-10 bg-[radial-gradient(circle_at_top_right,rgba(212,174,116,0.22),transparent_60%)]">
                          {hasRealLogo && logoUrl ? (
                            <div className="w-16 h-16 rounded-2xl bg-white/95 border-2 border-[#D4AE74] p-1.5 shadow-xl flex items-center justify-center overflow-hidden">
                              <img
                                src={logoUrl}
                                alt={title}
                                onError={() => markImageBroken(logoUrl)}
                                className="w-full h-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="w-16 h-16 rounded-2xl bg-[#0E1546]/90 border-2 border-[#D4AE74] shadow-xl flex flex-col items-center justify-center px-2">
                              <GraduationCap className="w-4 h-4 text-[#D4AE74] mb-0.5" />
                              <span className="text-xs font-extrabold text-[#F4D992] tracking-wider truncate max-w-full">
                                {monogram}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#050A2E]/92 via-[#050A2E]/25 to-transparent pointer-events-none" />
                      <button
                        type="button"
                        aria-label={copy.closeBtn}
                        onClick={() => setSelectedDetail(null)}
                        className="absolute top-3 end-3 w-9 h-9 rounded-full bg-[#050A2E]/85 text-white border border-white/25 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <div className="absolute bottom-3 inset-x-4 text-white">
                        <span className="inline-block px-2.5 py-0.5 rounded-lg bg-[#D4AE74] text-[#050A2E] text-[11px] font-extrabold mb-1">
                          {copy.types[inst.institutionType] || inst.institutionType}
                        </span>
                        <h2 className="text-base sm:text-xl font-extrabold leading-snug line-clamp-2">{title}</h2>
                        <p className="text-xs text-[#E5C793] font-semibold truncate">
                          {[
                            lang === "ar" ? inst.wilayaAr : inst.wilayaFr,
                            lang === "ar"
                              ? enrich?.campusAr || inst.communeAr || inst.cityAr
                              : lang === "fr"
                                ? enrich?.campusFr || inst.communeFr || inst.cityFr
                                : enrich?.campusEn || inst.communeFr || inst.cityFr
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>

                    {(() => {
                      const officialHref = resolveOfficialSiteHref(inst.officialWebsite);
                      const pageHref = buildUniversityPageUrl(inst.slug || String(inst.id));
                      return (
                        <div className="sticky top-0 z-20 bg-[var(--bg-card)] border-b border-[var(--border-card)] px-3.5 sm:px-5 py-2.5 flex flex-wrap gap-2">
                          <a
                            href={pageHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-gold-gradient min-h-[40px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5"
                          >
                            <GraduationCap className="w-4 h-4 shrink-0" />
                            <span>{copy.detailsBtn}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </a>

                          {officialHref && (
                            <a
                              href={officialHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[40px] px-4 rounded-xl border border-[var(--gold)]/60 bg-[var(--tag-bg)] text-xs font-extrabold text-[var(--gold-text)] inline-flex items-center gap-1.5"
                            >
                              <Globe2 className="w-4 h-4 shrink-0" />
                              <span>{copy.websiteBtn}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          )}

                          <button
                            type="button"
                            disabled={joiningId === inst.id}
                            onClick={() => void handleJoinInstitution(inst)}
                            className={`min-h-[40px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                              inst.joined
                                ? "bg-[var(--status-ok-bg)] text-[var(--status-ok)] border border-[var(--status-ok)]/40"
                                : "border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                            }`}
                          >
                            <Check className="w-4 h-4" />
                            <span>{inst.joined ? copy.joinedBtn : copy.joinBtn}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const natCity =
                                lang === "ar"
                                  ? inst.communeAr || inst.cityAr
                                  : inst.communeFr || inst.cityFr;
                              const natWilaya = lang === "ar" ? inst.wilayaAr : inst.wilayaFr;
                              openWayfinder(
                                title,
                                coords,
                                buildMapsDestination(title, [
                                  natCity,
                                  natWilaya,
                                  lang === "ar" ? "الجزائر" : lang === "fr" ? "Algérie" : "Algeria"
                                ])
                              );
                            }}
                            className="min-h-[40px] px-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Navigation className="w-4 h-4 text-[var(--gold-dark)]" />
                            <span>{copy.whereBtn}</span>
                          </button>
                        </div>
                      );
                    })()}

                    <div className="p-4 sm:p-5 space-y-4">

                      {enrich?.social && (
                        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 space-y-2">
                          <h3 className="text-xs font-extrabold text-[var(--text-secondary)]">
                            {copy.socialTitle}
                          </h3>
                          {renderSocialLinks(enrich.social, null)}
                        </div>
                      )}

                      {distinction && (
                        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5 space-y-1">
                          <h3 className="text-xs font-extrabold text-[var(--gold-text)]">
                            {copy.distinctionTitle}
                          </h3>
                          <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                            {distinction}
                          </p>
                        </div>
                      )}

                      {achievements && (
                        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5 space-y-1">
                          <h3 className="text-xs font-extrabold text-[var(--gold-text)]">
                            {copy.achievementsTitle}
                          </h3>
                          <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                            {achievements}
                          </p>
                        </div>
                      )}

                      {majors && majors.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-xs font-extrabold text-[var(--text-secondary)]">
                            {copy.majorsTitle}
                          </h3>
                          <div className="flex flex-wrap gap-1.5">
                            {majors.map((m) => (
                              <span
                                key={m}
                                className="px-2.5 py-1 rounded-lg bg-[var(--tag-bg)] border border-[var(--tag-border)] text-xs font-bold text-[var(--tag-text)]"
                              >
                                {m}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {inst.faculties && inst.faculties.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-xs font-extrabold text-[var(--text-secondary)]">
                            {copy.facultiesTitle} ({inst.faculties.length})
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {inst.faculties.map((f, idx) => (
                              <div
                                key={`${f.nameFr}-${idx}`}
                                className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-[var(--text-primary)]"
                              >
                                {lang === "ar" ? f.nameAr : f.nameFr || f.nameAr}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    </div>
                  </>
                );
              })()
            ) : (
              (() => {
                const g = selectedDetail.item;
                const title = lang === "ar" ? g.nameAr : lang === "fr" ? g.nameFr : g.nameEn;
                const countryName =
                  lang === "ar" ? g.countryAr : lang === "fr" ? g.countryFr : g.countryEn;
                const cityName = lang === "ar" ? g.cityAr : lang === "fr" ? g.cityFr : g.cityEn;
                const distinction =
                  lang === "ar" ? g.distinctionAr : lang === "fr" ? g.distinctionFr : g.distinctionEn;
                const achievements =
                  lang === "ar" ? g.achievementsAr : lang === "fr" ? g.achievementsFr : g.achievementsEn;
                const majors =
                  lang === "ar" ? g.majorsAr : lang === "fr" ? g.majorsFr : g.majorsEn;
                const coverUrl = verifiedMediaUrl(g.coverPath);
                const hasRealCover = Boolean(coverUrl && !brokenImages[coverUrl]);
                const monogram = buildIdentityMonogram(g.shortName, g.countryCode, g.nameEn);

                return (
                  <>
                    <div className="relative h-28 sm:h-40 bg-gradient-to-br from-[#050A2E] via-[#0E1546] to-[#14226B] overflow-hidden">
                      {hasRealCover && coverUrl ? (
                        <img
                          src={coverUrl}
                          alt={title}
                          onError={() => markImageBroken(coverUrl)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center pb-10 bg-[radial-gradient(circle_at_top_right,rgba(212,174,116,0.22),transparent_60%)]">
                          <div className="w-16 h-16 rounded-2xl bg-[#0E1546]/90 border-2 border-[#D4AE74] shadow-xl flex flex-col items-center justify-center px-2">
                            <Globe2 className="w-4 h-4 text-[#D4AE74] mb-0.5" />
                            <span className="text-xs font-extrabold text-[#F4D992] tracking-wider truncate max-w-full">
                              {monogram}
                            </span>
                          </div>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#050A2E]/92 via-[#050A2E]/25 to-transparent pointer-events-none" />
                      <button
                        type="button"
                        aria-label={copy.closeBtn}
                        onClick={() => setSelectedDetail(null)}
                        className="absolute top-3 end-3 w-9 h-9 rounded-full bg-[#050A2E]/85 text-white border border-white/25 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <div className="absolute bottom-3 inset-x-4 text-white">
                        <span className="inline-block px-2.5 py-0.5 rounded-lg bg-[#D4AE74] text-[#050A2E] text-[11px] font-extrabold mb-1">
                          {countryName} · {g.establishedYear}
                        </span>
                        <h2 className="text-base sm:text-xl font-extrabold leading-snug line-clamp-2">{title}</h2>
                        <p className="text-xs text-[#E5C793] font-semibold truncate">{cityName}</p>
                      </div>
                    </div>

                    {(() => {
                      const officialHref = resolveOfficialSiteHref(g.officialWebsite);
                      const pageHref = buildUniversityPageUrl(g.slug);
                      return (
                        <div className="sticky top-0 z-20 bg-[var(--bg-card)] border-b border-[var(--border-card)] px-3.5 sm:px-5 py-2.5 flex flex-wrap gap-2">
                          <a
                            href={pageHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-gold-gradient min-h-[40px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5"
                          >
                            <GraduationCap className="w-4 h-4 shrink-0" />
                            <span>{copy.detailsBtn}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </a>

                          {officialHref && (
                            <a
                              href={officialHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[40px] px-4 rounded-xl border border-[var(--gold)]/60 bg-[var(--tag-bg)] text-xs font-extrabold text-[var(--gold-text)] inline-flex items-center gap-1.5"
                            >
                              <Globe2 className="w-4 h-4 shrink-0" />
                              <span>{copy.websiteBtn}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              openWayfinder(
                                title,
                                g.coords,
                                buildMapsDestination(title, [cityName, countryName]) || g.mapQuery
                              )
                            }
                            className="min-h-[40px] px-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Navigation className="w-4 h-4 text-[var(--gold-dark)]" />
                            <span>{copy.whereBtn}</span>
                          </button>
                        </div>
                      );
                    })()}

                    <div className="p-4 sm:p-5 space-y-4">

                      {g.social && (
                        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 space-y-2">
                          <h3 className="text-xs font-extrabold text-[var(--text-secondary)]">
                            {copy.socialTitle}
                          </h3>
                          {renderSocialLinks(g.social, null)}
                        </div>
                      )}

                      <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5 space-y-1">
                        <h3 className="text-xs font-extrabold text-[var(--gold-text)]">
                          {copy.distinctionTitle}
                        </h3>
                        <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                          {distinction}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5 space-y-1">
                        <h3 className="text-xs font-extrabold text-[var(--gold-text)]">
                          {copy.achievementsTitle}
                        </h3>
                        <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                          {achievements}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xs font-extrabold text-[var(--text-secondary)]">
                          {copy.majorsTitle}
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {majors.map((m) => (
                            <span
                              key={m}
                              className="px-2.5 py-1 rounded-lg bg-[var(--tag-bg)] border border-[var(--tag-border)] text-xs font-bold text-[var(--tag-text)]"
                            >
                              {m}
                            </span>
                          ))}
                        </div>
                      </div>

                    </div>
                  </>
                );
              })()
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Wayfinder Modal ("أين جامعتي؟") */}
      {wayfinderTarget &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            dir={lang === "ar" ? "rtl" : "ltr"}
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-[#050A2E]/78 flex items-center justify-center p-3 sm:p-5"
            onClick={(e) => {
              if (e.target === e.currentTarget) setWayfinderTarget(null);
            }}
          >
            <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-[22px] bg-[var(--bg-card)] border border-[var(--border-card)] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                <Compass className="w-5 h-5 text-[var(--gold-dark)]" />
                <span>{copy.wayfinderTitle}</span>
              </h3>
              <button
                type="button"
                aria-label={copy.closeBtn}
                onClick={() => setWayfinderTarget(null)}
                className="w-8 h-8 rounded-full border border-[var(--border-card)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5">
              <div className="text-sm font-extrabold text-[var(--text-primary)]">
                {wayfinderTarget.name}
              </div>
              {wayfinderTarget.mapQuery && wayfinderTarget.mapQuery !== wayfinderTarget.name && (
                <div className="text-xs text-[var(--text-secondary)] mt-1">
                  {wayfinderTarget.mapQuery}
                </div>
              )}
              {wayfinderTarget.coords && (
                <div className="text-[11px] text-[var(--text-secondary)]/85 mt-1 tabular-nums" dir="ltr">
                  {wayfinderTarget.coords[0].toFixed(4)}, {wayfinderTarget.coords[1].toFixed(4)}
                </div>
              )}
            </div>

            {userCoords && wayfinderTarget.coords && (
              <div className="grid grid-cols-2 gap-2.5">
                {(() => {
                  const km = haversineKm(
                    userCoords[0],
                    userCoords[1],
                    wayfinderTarget.coords[0],
                    wayfinderTarget.coords[1]
                  );
                  const mins = Math.max(5, Math.round((km / 55) * 60));
                  return (
                    <>
                      <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 text-center">
                        <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                          {copy.distanceLabel}
                        </div>
                        <div className="text-base font-extrabold text-[var(--text-primary)] tabular-nums mt-0.5">
                          {km.toFixed(1)} {copy.kmUnit}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 text-center">
                        <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                          {copy.estTimeLabel}
                        </div>
                        <div className="text-base font-extrabold text-[var(--text-primary)] tabular-nums mt-0.5">
                          ~{mins} {copy.minUnit}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {userCoords && !wayfinderTarget.coords && (
              <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-secondary)] flex items-center justify-between gap-2">
                <span className="font-bold text-[var(--text-primary)]">GPS ✓</span>
                <span className="tabular-nums" dir="ltr">
                  {userCoords[0].toFixed(4)}, {userCoords[1].toFixed(4)}
                </span>
              </div>
            )}

            {geoErr && <p className="text-xs text-[var(--text-secondary)]">{geoErr}</p>}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={locating}
                onClick={handleDetectLocation}
                className="min-h-[42px] px-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[var(--gold)] text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[var(--gold-dark)]" />
                <span>{locating ? copy.locating : copy.detectLocation}</span>
              </button>

              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                  wayfinderTarget.mapQuery || wayfinderTarget.name
                )}&travelmode=driving`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-gold-gradient min-h-[42px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2"
              >
                <Navigation className="w-4 h-4" />
                <span>{copy.openGoogleMaps}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
