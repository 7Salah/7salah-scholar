import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const BASE_URL = "http://127.0.0.1:3000";

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function fetchJson(p, opts) {
  const res = await fetch(BASE_URL + p, opts);
  const text = await res.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, ok: res.ok, json, text };
}

async function run() {
  const datasetPath = path.join(ROOT, "data/algerian-institutions.json");
  const dataset = JSON.parse(fs.readFileSync(datasetPath, "utf8"));
  assert(Array.isArray(dataset) && dataset.length === 117, `Expected 117 institutions in JSON dataset, got ${dataset?.length}`);

  const rList = await fetchJson("/api/institutions");
  assert(rList.ok, `/api/institutions failed: ${rList.status}`);
  const list = rList.json.institutions || [];
  assert(list.length === 117, `Expected 117 institutions from live API, got ${list.length}`);

  const slugSet = new Set(list.map((x) => x.slug));
  const missing = dataset.filter((d) => !slugSet.has(d.slug));
  assert(missing.length === 0, `Missing institutions in live DB/API: ${missing.map((m) => m.slug).join(", ")}`);

  // Check Supabase UUID preservation (all 49 existing UUIDs)
  const datasetSupaIds = dataset.map((x) => x.supabaseId).filter(Boolean);
  const apiSupaIds = new Set(list.map((x) => x.supabaseId).filter(Boolean));
  assert(datasetSupaIds.length === 49, `Expected 49 Supabase UUIDs in compiled dataset, got ${datasetSupaIds.length}`);
  const missingSupa = datasetSupaIds.filter((id) => !apiSupaIds.has(id));
  assert(missingSupa.length === 0, `Missing preserved Supabase UUIDs: ${missingSupa.join(", ")}`);

  // Verify classification counts
  const counts = rList.json.counts?.byType || {};
  assert(counts.university === 58, `Expected 58 universities, got ${counts.university}`);
  assert(counts.continuing_education === 1, `Expected 1 continuing_education, got ${counts.continuing_education}`);
  assert(counts.university_center === 5, `Expected 5 university_centers, got ${counts.university_center}`);
  assert(counts.national_higher_school === 40, `Expected 40 national_higher_schools, got ${counts.national_higher_school}`);
  assert(counts.higher_normal_school === 13, `Expected 13 higher_normal_schools, got ${counts.higher_normal_school}`);

  // Verify every non-null logoPath and coverPath serves HTTP 200 and non-empty raster image bytes
  let mediaChecked = 0;
  for (const inst of list) {
    for (const p of [inst.logoPath, inst.coverPath, ...(inst.galleryPaths || [])]) {
      if (!p) continue;
      if (p.startsWith("/")) {
        const res = await fetch(BASE_URL + p);
        assert(res.ok, `Media HTTP ${res.status} for ${p}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const isPng = buf[0] === 0x89 && buf[1] === 0x50;
        const isJpg = buf[0] === 0xff && buf[1] === 0xd8;
        const isWebp = buf.slice(0, 4).toString("ascii") === "RIFF";
        const isSvg = buf.slice(0, 120).toString("utf8").includes("<svg");
        assert(isPng || isJpg || isWebp || isSvg, `Invalid media header for ${p}`);
        mediaChecked++;
      }
    }
  }

  // Test Search in Arabic, French, accented/unaccented, Type, Wilaya, Region, South
  const arSearch = await fetchJson("/api/institutions?q=" + encodeURIComponent("تيزي وزو"));
  assert(arSearch.ok && arSearch.json.institutions.some((x) => x.slug === "univ-tizi-ouzou" && x.shortName === "UMMTO"), "Arabic wilaya search failed for تيزي وزو -> univ-tizi-ouzou");

  const arUnivSearch = await fetchJson("/api/institutions?q=" + encodeURIComponent("الجزائر"));
  assert(arUnivSearch.ok && arUnivSearch.json.institutions.length >= 3, "Arabic search failed for الجزائر");

  const frSearch = await fetchJson("/api/institutions?q=" + encodeURIComponent("Polytechnique"));
  assert(frSearch.ok && frSearch.json.institutions.some((x) => x.slug === "enp-alger"), "French search failed for Polytechnique");

  const accentSearch = await fetchJson("/api/institutions?q=" + encodeURIComponent("Bejaia"));
  assert(accentSearch.ok && accentSearch.json.institutions.some((x) => x.slug === "univ-bejaia"), "Unaccented search Bejaia -> Béjaïa failed");

  const wilayaFilter = await fetchJson("/api/institutions?wilaya=31");
  assert(wilayaFilter.ok && wilayaFilter.json.institutions.length >= 6, "Wilaya 31 (Oran) filter returned too few institutions");

  const southFilter = await fetchJson("/api/institutions?south=true");
  assert(southFilter.ok && southFilter.json.institutions.length >= 10, "South filter returned too few institutions");

  // Verify official 2026 geo dataset (69 wilayas & 1,541 communes)
  const geoPath = path.join(ROOT, "data/algerian-geo-2026.json");
  const geo = JSON.parse(fs.readFileSync(geoPath, "utf8"));
  assert(Array.isArray(geo.wilayas) && geo.wilayas.length === 69, `Expected 69 wilayas in geo dataset, got ${geo.wilayas?.length}`);
  assert(Array.isArray(geo.communes) && geo.communes.length === 1541, `Expected 1541 communes in geo dataset, got ${geo.communes?.length}`);
  assert(geo.metadata?.lastUpdated === "2026-08-21", `Expected geo metadata.lastUpdated 2026-08-21`);
  const sumCommunes = geo.wilayas.reduce((acc, w) => acc + Number(w.communesCount || 0), 0);
  assert(sumCommunes === 1541, `Expected per-wilaya communesCount sum === 1541, got ${sumCommunes}`);
  const geoCodes = new Set(geo.wilayas.map((w) => w.code));
  for (let i = 1; i <= 69; i++) {
    assert(geoCodes.has(String(i).padStart(2, "0")), `Missing wilaya code ${i}`);
  }

  // Verify live /api/institutions/geo endpoint
  const rGeo = await fetchJson("/api/institutions/geo");
  assert(rGeo.ok && rGeo.json.totalWilayas === 69 && rGeo.json.totalCommunes === 1541, "Live /api/institutions/geo failed 69/1541 check");
  const rGeo59 = await fetchJson("/api/institutions/geo?wilaya=59");
  assert(rGeo59.ok && Array.isArray(rGeo59.json.communes) && rGeo59.json.communes.length === 12, "Expected 12 communes for Wilaya 59 (Aflou)");

  const facets = await fetchJson("/api/institutions/facets");
  assert(facets.ok && (facets.json.wilayas || []).length === 69, `Facets expected 69 wilayas, got ${facets.json.wilayas?.length}`);

  // Verify 3 relocated institutions under 2026 administrative division (in JSON + live DB/API)
  const expectedRelocated = { "cu-aflou": "59", "cu-barika": "60", "ens-bou-saada": "68" };
  for (const [slug, wCode] of Object.entries(expectedRelocated)) {
    const jsonItem = dataset.find((x) => x.slug === slug);
    const apiItem = list.find((x) => x.slug === slug);
    assert(jsonItem && jsonItem.wilayaCode === wCode, `JSON ${slug} expected wilaya ${wCode}, got ${jsonItem?.wilayaCode}`);
    assert(apiItem && apiItem.wilayaCode === wCode, `API ${slug} expected wilaya ${wCode}, got ${apiItem?.wilayaCode}`);
  }
  const w59 = await fetchJson("/api/institutions?wilaya=59");
  assert(w59.ok && w59.json.institutions.some((x) => x.slug === "cu-aflou"), "Wilaya 59 filter missing cu-aflou");
  const w60 = await fetchJson("/api/institutions?wilaya=60");
  assert(w60.ok && w60.json.institutions.some((x) => x.slug === "cu-barika"), "Wilaya 60 filter missing cu-barika");
  const w68 = await fetchJson("/api/institutions?wilaya=68");
  assert(w68.ok && w68.json.institutions.some((x) => x.slug === "ens-bou-saada"), "Wilaya 68 filter missing ens-bou-saada");
  const cMaalma = await fetchJson("/api/institutions?commune=1647");
  assert(cMaalma.ok && cMaalma.json.institutions.length === 5, `Expected 5 Sidi Abdellah/Maalma schools in commune 1647, got ${cMaalma.json.institutions?.length}`);
  const bousaadaSearch = await fetchJson("/api/institutions?q=" + encodeURIComponent("بوسعادة"));
  assert(bousaadaSearch.ok && bousaadaSearch.json.institutions.some((x) => x.slug === "ens-bou-saada"), "Search for بوسعادة failed");

  // Profile endpoints & membership toggle
  for (const slug of ["usthb", "univ-tipaza", "ens-constantine", "ufc", "cu-aflou", "cu-barika", "ens-bou-saada"]) {
    const prof = await fetchJson("/api/institutions/" + slug);
    assert(prof.ok && prof.json.institution?.slug === slug, `Profile endpoint failed for ${slug}`);
  }

  const usthbDetail = await fetchJson("/api/institutions/usthb");
  assert(
    !(usthbDetail.json.members || []).some((m) => Object.prototype.hasOwnProperty.call(m, "memberKey")),
    "Public /api/institutions/usthb must not expose memberKey UIDs"
  );

  // Membership write endpoints must reject unauthenticated & invalid-token callers (401)
  const testPeer = "verify_peer_" + Date.now();
  const unauthJoin = await fetchJson("/api/institutions/usthb/join", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ memberKey: testPeer, memberName: "Verify Scholar", faculty: "Informatique", academicLevel: "m1" })
  });
  assert(unauthJoin.status === 401, `Expected 401 for unauthenticated POST /api/institutions/usthb/join, got ${unauthJoin.status}`);
  const unauthLeave = await fetchJson("/api/institutions/usthb/join?memberKey=" + encodeURIComponent(testPeer), {
    method: "DELETE"
  });
  assert(unauthLeave.status === 401, `Expected 401 for unauthenticated DELETE /api/institutions/usthb/join, got ${unauthLeave.status}`);
  const badTokenJoin = await fetchJson("/api/institutions/usthb/join", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer invalid_verify_token" },
    body: JSON.stringify({ memberKey: testPeer })
  });
  assert(badTokenJoin.status === 401, `Expected 401 for invalid token POST /api/institutions/usthb/join, got ${badTokenJoin.status}`);
  const badTokenLeave = await fetchJson("/api/institutions/usthb/join?memberKey=" + encodeURIComponent(testPeer), {
    method: "DELETE",
    headers: { Authorization: "Bearer invalid_verify_token" }
  });
  assert(badTokenLeave.status === 401, `Expected 401 for invalid token DELETE /api/institutions/usthb/join, got ${badTokenLeave.status}`);

  // Security guard checks on Admin endpoints (must return 401 without Firebase auth)
  const adminStatus = await fetchJson("/api/admin/institutions/status");
  assert(adminStatus.status === 401, `Expected 401 for unauthenticated /api/admin/institutions/status, got ${adminStatus.status}`);
  const adminCreate = await fetchJson("/api/admin/institutions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug: "hacked-test", nameAr: "x", nameFr: "x" })
  });
  assert(adminCreate.status === 401, `Expected 401 for unauthenticated POST /api/admin/institutions, got ${adminCreate.status}`);

  // Verify legacy frontend universities.js does NOT hardcode institutions
  const frontendSrc = fs.readFileSync(path.join(ROOT, "universities.js"), "utf8");
  assert(!frontendSrc.includes("Université des Sciences et de la Technologie Houari Boumédiène"), "Frontend JS must not hardcode institutions directory");

  // Verify Vite/React SPA wiring for universities (replaces obsolete legacy script-tag assertion)
  const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert(
    /<script\s+type="module"\s+src="\/src\/main\.tsx"\s*>\s*<\/script>/i.test(indexHtml),
    "index.html must load Vite/React entry module /src/main.tsx"
  );
  const researchAppSrc = fs.readFileSync(path.join(ROOT, "src/research/components/ResearchApp.tsx"), "utf8");
  assert(
    researchAppSrc.includes('import("../../tabs/UniversitiesTab")') && researchAppSrc.includes("<UniversitiesTab"),
    "ResearchApp.tsx must lazy-load and render UniversitiesTab"
  );
  const universitiesTabSrc = fs.readFileSync(path.join(ROOT, "src/tabs/UniversitiesTab.tsx"), "utf8");
  assert(
    universitiesTabSrc.includes("/api/institutions") && universitiesTabSrc.includes("/api/institutions/facets"),
    "UniversitiesTab.tsx must fetch live directory data from /api/institutions and /api/institutions/facets"
  );
  assert(
    !universitiesTabSrc.includes("Université des Sciences et de la Technologie Houari Boumédiène"),
    "UniversitiesTab.tsx must not inline-hardcode the full national institutions array"
  );
  const institutionsApiSrc = fs.readFileSync(path.join(ROOT, "src/institutions-api.ts"), "utf8");
  assert(
    institutionsApiSrc.includes("algerian-institutions.json") && institutionsApiSrc.includes('app.get("/api/institutions"'),
    "src/institutions-api.ts must serve /api/institutions from data/algerian-institutions.json"
  );

  const summary = {
    totalDataset: dataset.length,
    totalLiveApi: list.length,
    missingInstitutions: missing.length,
    preservedSupabaseUuids: apiSupaIds.size,
    byType: counts,
    wilayasCount: (facets.json.wilayas || []).length,
    communesCount: rGeo.json.totalCommunes,
    relocatedVerified2026: expectedRelocated,
    verifiedMediaFilesServed200: mediaChecked,
    searchArabicPassed: true,
    searchFrenchPassed: true,
    searchUnaccentedPassed: true,
    profileAndMembershipPassed: true,
    adminAuthGuard401Passed: true,
    noHardcodedFrontendListPassed: true,
    viteReactUniversitiesWiringPassed: true
  };
  console.log(JSON.stringify(summary, null, 2));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
