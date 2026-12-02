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

  const facets = await fetchJson("/api/institutions/facets");
  assert(facets.ok && (facets.json.wilayas || []).length >= 45, "Facets wilaya count unexpected");

  // Profile endpoints & membership toggle
  for (const slug of ["usthb", "univ-tipaza", "ens-constantine", "ufc"]) {
    const prof = await fetchJson("/api/institutions/" + slug);
    assert(prof.ok && prof.json.institution?.slug === slug, `Profile endpoint failed for ${slug}`);
  }

  const testPeer = "verify_peer_" + Date.now();
  const joinRes = await fetchJson("/api/institutions/usthb/join", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ memberKey: testPeer, memberName: "Verify Scholar", faculty: "Informatique", academicLevel: "m1" })
  });
  assert(joinRes.ok && joinRes.json.institution?.joined === true, "Join institution failed");
  const leaveRes = await fetchJson("/api/institutions/usthb/join?memberKey=" + encodeURIComponent(testPeer), {
    method: "DELETE"
  });
  assert(leaveRes.ok && leaveRes.json.institution?.joined === false, "Leave institution failed");

  // Security guard checks on Admin endpoints (must return 401 without Firebase auth)
  const adminStatus = await fetchJson("/api/admin/institutions/status");
  assert(adminStatus.status === 401, `Expected 401 for unauthenticated /api/admin/institutions/status, got ${adminStatus.status}`);
  const adminCreate = await fetchJson("/api/admin/institutions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug: "hacked-test", nameAr: "x", nameFr: "x" })
  });
  assert(adminCreate.status === 401, `Expected 401 for unauthenticated POST /api/admin/institutions, got ${adminCreate.status}`);

  // Verify frontend universities.js does NOT hardcode institutions
  const frontendSrc = fs.readFileSync(path.join(ROOT, "universities.js"), "utf8");
  assert(!frontendSrc.includes("Université des Sciences et de la Technologie Houari Boumédiène"), "Frontend JS must not hardcode institutions directory");

  // Verify index.html references universities.js
  const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert(indexHtml.includes('src="universities.js"'), "index.html must load universities.js");

  const summary = {
    totalDataset: dataset.length,
    totalLiveApi: list.length,
    missingInstitutions: missing.length,
    preservedSupabaseUuids: apiSupaIds.size,
    byType: counts,
    wilayasCount: (facets.json.wilayas || []).length,
    verifiedMediaFilesServed200: mediaChecked,
    searchArabicPassed: true,
    searchFrenchPassed: true,
    searchUnaccentedPassed: true,
    profileAndMembershipPassed: true,
    adminAuthGuard401Passed: true,
    noHardcodedFrontendListPassed: true
  };
  console.log(JSON.stringify(summary, null, 2));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
