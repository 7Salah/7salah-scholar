import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  MAX_DAILY_XP,
  computeCappedServerXp,
  computeInfluentialVerifiedStatus
} from "../src/lib/scholarIntegrity.ts";
import { verifyMediaMagicBytes } from "../src/lib/mediaUploadSecurity.ts";

/**
 * Comprehensive QA & Security acceptance test suite for 7Salah Scholar.
 * - Executes live HTTP checks against local API (default http://127.0.0.1:3000) without mutating real data.
 * - Executes quota & rate-limit enforcement checks in an isolated temp DATA_DIR subprocess.
 * - Executes XP integrity, upload signature, and static hosting/config checks.
 */

const BASE_URL = (process.env.QA_API_BASE || "http://127.0.0.1:3000").replace(/\/+$/, "");

const results = [];
function record(area, name, status, detail = "") {
  results.push({ area, name, status, detail });
}

async function runCheck(area, name, fn) {
  try {
    const detail = await fn();
    record(area, name, "PASS", typeof detail === "string" ? detail : "");
  } catch (err) {
    record(area, name, "FAIL", err instanceof Error ? err.message : String(err));
  }
}

async function reqJson(urlPath, init = {}) {
  const t0 = performance.now();
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers || {})
    }
  });
  const ms = Math.round(performance.now() - t0);
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: res.status, headers: res.headers, text, json, ms };
}

// 1. Auth email validation & disposable email blocking
await runCheck("auth", "POST /api/auth/check-email rejects invalid format (400)", async () => {
  const r = await reqJson("/api/auth/check-email", {
    method: "POST",
    body: JSON.stringify({ email: "not-an-email", lang: "ar" })
  });
  assert.equal(r.status, 400);
  assert.equal(r.json?.code, "INVALID_EMAIL");
  return `HTTP ${r.status} (${r.ms}ms)`;
});
await runCheck("auth", "POST /api/auth/check-email blocks disposable email (403)", async () => {
  const r = await reqJson("/api/auth/check-email", {
    method: "POST",
    body: JSON.stringify({ email: "qa_test@mailinator.com", lang: "en" })
  });
  assert.equal(r.status, 403);
  assert.equal(r.json?.code, "DISPOSABLE_EMAIL");
  return `HTTP ${r.status} (${r.ms}ms)`;
});
await runCheck("auth", "POST /api/auth/check-email allows standard email (200)", async () => {
  const r = await reqJson("/api/auth/check-email", {
    method: "POST",
    body: JSON.stringify({ email: "student@example.edu", lang: "ar" })
  });
  assert.equal(r.status, 200);
  assert.equal(r.json?.allowed, true);
  return `HTTP ${r.status} (${r.ms}ms)`;
});

// 2. Permissions & Protected Endpoints (must return 401 when unauthenticated)
const protectedRoutes = [
  ["GET", "/api/admin/metrics"],
  ["GET", "/api/admin/overview"],
  ["PATCH", "/api/admin/posts/qa_fake_id"],
  ["DELETE", "/api/admin/posts/qa_fake_id"],
  ["PATCH", "/api/admin/users/qa_fake_id"],
  ["POST", "/api/account/sync"],
  ["DELETE", "/api/account/me"],
  ["POST", "/api/community/media"],
  ["GET", "/api/sql/me"],
  ["PUT", "/api/sql/profile"],
  ["GET", "/api/sql/memory"],
  ["POST", "/api/sql/rooms"],
  ["GET", "/api/admin/institutions/status"],
  ["POST", "/api/admin/institutions/claim"],
  ["POST", "/api/admin/institutions"]
];
await runCheck("permissions", "All 15 protected API routes reject unauthenticated callers (401)", async () => {
  const failures = [];
  for (const [method, route] of protectedRoutes) {
    const r = await reqJson(route, {
      method,
      ...(method === "GET" || method === "DELETE" ? {} : { body: "{}" })
    });
    if (r.status !== 401) failures.push(`${method} ${route} -> ${r.status}`);
  }
  assert.deepEqual(failures, [], `Unprotected endpoints: ${failures.join(", ")}`);
  return `15/15 returned HTTP 401`;
});

await runCheck("permissions", "Invalid Bearer token rejected (401) across auth-aware routes", async () => {
  const authHeaders = { Authorization: "Bearer invalid_qa_token_123" };
  const checks = [
    ["GET", "/api/account/quota"],
    ["POST", "/api/account/sync"],
    ["GET", "/api/waitlist/status"],
    ["POST", "/api/community/media"],
    ["POST", "/api/feedback"],
    ["POST", "/api/report-link"]
  ];
  const failures = [];
  for (const [method, route] of checks) {
    const r = await reqJson(route, {
      method,
      headers: authHeaders,
      ...(method === "GET" ? {} : { body: "{}" })
    });
    if (r.status !== 401) failures.push(`${method} ${route} -> ${r.status}`);
  }
  assert.deepEqual(failures, [], `Invalid token accepted: ${failures.join(", ")}`);
  return `6/6 returned HTTP 401`;
});

// 3. Guest quota & rate limiter enforcement (isolated temp DATA_DIR subprocess)
await runCheck("quota", "Guest (2/day), Signed-in (5/day), and IP rate limiter enforcement", async () => {
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "7s-qa-quota-"));
  try {
    const out = execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "-e",
        `
import assert from "node:assert/strict";
import { GUEST_DAILY_LIMIT, USER_DAILY_LIMIT, checkIpRateLimit, tryConsumeSearchQuota } from "./src/usage-analytics.ts";
assert.equal(GUEST_DAILY_LIMIT, 2);
assert.equal(USER_DAILY_LIMIT, 5);
const g1 = tryConsumeSearchQuota(null, "10.0.0.1", "Quantum", "en");
const g2 = tryConsumeSearchQuota(null, "10.0.0.1", "Optics", "en");
const g3 = tryConsumeSearchQuota(null, "10.0.0.1", "Thermodynamics", "en");
assert.equal(g1.allowed, true);
assert.equal(g1.remainingToday, 1);
assert.equal(g2.allowed, true);
assert.equal(g2.remainingToday, 0);
assert.equal(g3.allowed, false);
for (let i = 0; i < 5; i++) {
  const u = tryConsumeSearchQuota("qa_user_1", "10.0.0.2", "Topic " + i, "ar");
  assert.equal(u.allowed, true);
}
const u6 = tryConsumeSearchQuota("qa_user_1", "10.0.0.2", "Topic 6", "ar");
assert.equal(u6.allowed, false);
assert.equal(checkIpRateLimit("10.0.0.3", "qa_bucket", 2, 60000).allowed, true);
assert.equal(checkIpRateLimit("10.0.0.3", "qa_bucket", 2, 60000).allowed, true);
const rl3 = checkIpRateLimit("10.0.0.3", "qa_bucket", 2, 60000);
assert.equal(rl3.allowed, false);
assert.ok(rl3.retryAfterSec >= 1);
console.log("QUOTA_OK");
`
      ],
      { cwd: process.cwd(), env: { ...process.env, DATA_DIR: tmpDataDir }, encoding: "utf8" }
    );
    assert.match(out, /QUOTA_OK/);
    return "Guest=2/2 blocked #3, User=5/5 blocked #6, IP RL blocked #3";
  } finally {
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});

// 4. Input validation on waitlist, feedback, report-link
await runCheck("validation", "Waitlist rejects invalid/disposable email and feedback/report-link reject bad inputs", async () => {
  const wBad = await reqJson("/api/waitlist", { method: "POST", body: JSON.stringify({ email: "bad" }) });
  assert.equal(wBad.status, 400);
  const wDisp = await reqJson("/api/waitlist", { method: "POST", body: JSON.stringify({ email: "x@mailinator.com" }) });
  assert.equal(wDisp.status, 403);
  const fbBad = await reqJson("/api/feedback", { method: "POST", body: JSON.stringify({ rating: "hack", topic: "AI" }) });
  assert.equal(fbBad.status, 400);
  const rptXss = await reqJson("/api/report-link", {
    method: "POST",
    body: JSON.stringify({ sourceUrl: "javascript:alert(1)", topic: "AI" })
  });
  assert.equal(rptXss.status, 400);
  return "4/4 bad payloads rejected (400/403)";
});

// 5. Scholar XP & Influential Badge Integrity
await runCheck("xp", "Daily XP ceiling, per-activity caps, engagement caps, and banned user suppression", async () => {
  const now = Date.now();
  const posts = Array.from({ length: 20 }, () => ({
    kind: "post",
    createdAt: now,
    likesCount: 1000,
    viewsCount: 100000
  }));
  const snap = computeCappedServerXp({ userId: "qa_xp", posts, comments: [], rooms: [] });
  assert.equal(snap.dailyXp, 30, "20 posts same day must cap at 3 * 10 = 30 daily XP");
  assert.ok(snap.dailyXp <= MAX_DAILY_XP);
  assert.equal(snap.totalXp, 30 + 20 * (40 + 25), "Likes/views must cap at 40 and 25 per post");

  assert.equal(
    computeInfluentialVerifiedStatus({ verified: true, banned: true, influentialVerified: true, score: 999, xp: 999 }),
    false,
    "Banned user must never be influential verified"
  );
  assert.equal(
    computeInfluentialVerifiedStatus({ verified: true, banned: false, score: 10, xp: 10 }),
    false
  );
  assert.equal(
    computeInfluentialVerifiedStatus({ verified: true, banned: false, score: 30, xp: 10 }),
    true
  );
  assert.equal(
    computeInfluentialVerifiedStatus({ verified: true, banned: false, influentialVerified: false, score: 999, xp: 999 }),
    false
  );
  return `dailyXp=${snap.dailyXp}/${MAX_DAILY_XP}, caps & ban gate verified`;
});

// 6. Media upload signature validation & path traversal blocking
await runCheck("uploads", "Magic-byte verification & path traversal blocking", async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const spoof = Buffer.from("<html><script>alert(1)</script></html>");
  assert.equal(verifyMediaMagicBytes(png, "image/png"), true);
  assert.equal(verifyMediaMagicBytes(spoof, "image/png"), false);
  assert.equal(verifyMediaMagicBytes(spoof, "video/mp4"), false);

  const trav = await fetch(`${BASE_URL}/uploads/..%2F..%2Fpackage.json`);
  const travText = await trav.text();
  assert.equal(travText.includes('"dependencies"'), false, "Path traversal leaked package.json!");
  return `spoof rejected, traversal blocked (HTTP ${trav.status})`;
});

// 7. Error handling, CORS, Health, Performance & SPA Hosting routes
await runCheck("errors", "Unknown /api/* returns 404 JSON (not HTML)", async () => {
  const r = await reqJson("/api/qa-nonexistent-route");
  assert.equal(r.status, 404);
  assert.equal(typeof r.json?.error, "string");
  return `HTTP 404 JSON (${r.ms}ms)`;
});
await runCheck("cors", "Disallowed Origin rejected (403) and GitHub Pages origin allowed (204)", async () => {
  const bad = await fetch(`${BASE_URL}/api/health`, {
    method: "OPTIONS",
    headers: { Origin: "https://evil-attacker.example.com" }
  });
  assert.equal(bad.status, 403);
  const good = await fetch(`${BASE_URL}/api/health`, {
    method: "OPTIONS",
    headers: { Origin: "https://7salah.github.io" }
  });
  assert.equal(good.status, 204);
  assert.equal(good.headers.get("access-control-allow-origin"), "https://7salah.github.io");
  return "evil=403, 7salah.github.io=204";
});
await runCheck("performance", "GET /api/health responds under 500ms", async () => {
  const r = await reqJson("/api/health");
  assert.equal(r.status, 200);
  assert.equal(r.json?.ok, true);
  assert.ok(r.ms < 500, `Health took too long: ${r.ms}ms`);
  return `HTTP 200 (${r.ms}ms), dbConfigured=${r.json?.dbConfigured}`;
});
await runCheck("routing", "SPA routes return 200 HTML and legacy redirect works (302)", async () => {
  const routes = ["/", "/research", "/universities", "/community", "/profile", "/compare", "/history", "/premium", "/terms", "/privacy", "/admin"];
  for (const p of routes) {
    const res = await fetch(`${BASE_URL}${p}`);
    assert.equal(res.status, 200, `${p} returned ${res.status}`);
    const ct = res.headers.get("content-type") || "";
    assert.match(ct, /text\/html/i, `${p} content-type=${ct}`);
  }
  const legacy = await fetch(`${BASE_URL}/legacy-platform.html`, { redirect: "manual" });
  assert.equal(legacy.status, 302);
  return `${routes.length}/${routes.length} SPA routes 200 HTML, legacy=302`;
});
await runCheck("hosting", "dist/ GitHub Pages artifacts (index, 404, .nojekyll, manifest, base path)", async () => {
  assert.equal(fs.existsSync("dist/index.html"), true);
  assert.equal(fs.existsSync("dist/404.html"), true);
  assert.equal(fs.existsSync("dist/.nojekyll"), true);
  assert.equal(fs.existsSync("dist/manifest.json"), true);
  const html = fs.readFileSync("dist/index.html", "utf8");
  assert.match(html, /name="viewport"/i);
  assert.match(html, /\/7salah-scholar\/assets\//);
  const legacyBundleBytes = fs.existsSync("dist/firebase-auth.js") ? fs.statSync("dist/firebase-auth.js").size : 0;
  return `artifacts present, dist/firebase-auth.js=${Math.round(legacyBundleBytes / 1024)}KB`;
});

// 8. Check security headers policy honestly: baseline headers always; HSTS strictly over HTTPS (RFC 6797)
await runCheck("headers_baseline", "Baseline HTTP security headers on GET / (plain HTTP & HTTPS)", async () => {
  const res = await fetch(`${BASE_URL}/`);
  const missing = [];
  for (const h of ["content-security-policy", "x-content-type-options", "referrer-policy", "permissions-policy"]) {
    if (!res.headers.get(h)) missing.push(h);
  }
  assert.deepEqual(missing, [], `Missing baseline HTTP security headers: ${missing.join(", ")}`);
  assert.equal(res.headers.get("x-content-type-options")?.toLowerCase(), "nosniff");
  assert.match(res.headers.get("content-security-policy") || "", /frame-ancestors/i);
  assert.equal(res.headers.get("x-powered-by"), null, "X-Powered-By header must be disabled");
  return "CSP (with frame-ancestors), nosniff, Referrer-Policy, Permissions-Policy present; X-Powered-By absent";
});

await runCheck("headers_https_policy", "HTTPS-only headers policy (no HSTS on plain HTTP; HSTS + X-Frame-Options on HTTPS)", async () => {
  const isHttpsBase = /^https:\/\//i.test(BASE_URL);
  if (!isHttpsBase) {
    const plainRes = await fetch(`${BASE_URL}/`);
    assert.equal(
      plainRes.headers.get("strict-transport-security"),
      null,
      "HSTS must NOT be emitted over plain HTTP"
    );
  }
  const httpsRes = await fetch(`${BASE_URL}/`, {
    headers: isHttpsBase ? {} : { "X-Forwarded-Proto": "https" }
  });
  const xfo = httpsRes.headers.get("x-frame-options") || "";
  const hsts = httpsRes.headers.get("strict-transport-security") || "";
  assert.equal(xfo.toUpperCase(), "SAMEORIGIN", `Expected X-Frame-Options: SAMEORIGIN on HTTPS, got "${xfo}"`);
  assert.match(hsts, /max-age=\d+/i, `Expected Strict-Transport-Security with max-age on HTTPS, got "${hsts}"`);
  return isHttpsBase
    ? `HTTPS target verified: X-Frame-Options=${xfo}, HSTS=${hsts}`
    : `Plain HTTP omits HSTS; simulated HTTPS proxy returns X-Frame-Options=${xfo}, HSTS=${hsts}`;
});

// 9. Check /api/maps/config exposure metadata (never prints secret value)
await runCheck("maps_config", "Check GET /api/maps/config response metadata", async () => {
  const r = await reqJson("/api/maps/config");
  assert.equal(r.status, 200);
  const hasKey = typeof r.json?.apiKey === "string" && r.json.apiKey.length > 0;
  return `configured=${Boolean(r.json?.configured)}, keyReturnedInJson=${hasKey}, isDemoKey=${Boolean(r.json?.isDemoKey)}`;
});

// 10. Verify legacy unauthenticated community DELETE routes have missing-id bypass guard defect
await runCheck("authz_audit", "Static check for missing-ID bypass in DELETE /api/rooms/:id and /api/community/posts/:id", async () => {
  const srv = fs.readFileSync("server.ts", "utf8");
  const roomBypass = /if\s*\(\s*peerId\s*&&\s*store\.rooms\[idx\]\.hostId\s*!==\s*peerId\s*\)/.test(srv);
  const postBypass = /if\s*\(\s*userId\s*&&\s*store\.posts\[idx\]\.userId\s*!==\s*userId\s*\)/.test(srv);
  if (roomBypass || postBypass) {
    throw new Error(
      `Ownership check skipped when ID omitted: rooms=${roomBypass}, posts=${postBypass}`
    );
  }
  return "Strict auth ownership checks present";
});

// 11. Check PWA service worker active registration vs intentional legacy cleanup SW
await runCheck("pwa_sw", "Service Worker offline caching check (index.html & public/sw.js)", async () => {
  const sw = fs.readFileSync("public/sw.js", "utf8");
  const idx = fs.readFileSync("index.html", "utf8");
  if (/unregister\s*\(\s*\)/.test(sw) && /unregister\s*\(\s*\)/.test(idx)) {
    throw new Error(
      "Offline PWA caching is intentionally disabled: both index.html and public/sw.js run cleanup unregister logic to remove stale legacy app-shell caches and prevent caching authenticated responses"
    );
  }
  return "Service Worker registration active";
});

const passed = results.filter((r) => r.status === "PASS").length;
const failed = results.filter((r) => r.status === "FAIL").length;
console.log(JSON.stringify({ summary: { total: results.length, passed, failed }, results }, null, 2));
if (failed > 0) {
  process.exit(1);
}
