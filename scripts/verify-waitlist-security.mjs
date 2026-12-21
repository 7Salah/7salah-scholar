import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/account-routes.ts", import.meta.url), "utf8");

function routeBlock(route, nextRoute) {
  const start = source.indexOf(route);
  assert.notEqual(start, -1, `Missing route marker: ${route}`);
  const end = source.indexOf(nextRoute, start + route.length);
  assert.notEqual(end, -1, `Could not isolate route: ${route}`);
  return source.slice(start, end);
}

const status = routeBlock('app.get("/api/waitlist/status"', 'app.post("/api/waitlist"');
assert.match(status, /!authRes\.user/);
assert.match(status, /email_verified !== true/);
assert.match(status, /normalizeEmail\(authRes\.user\.email\)/);
assert.match(status, /getWaitlistStatus\(uid, email\)/);
assert.doesNotMatch(status, /req\.query\.email|cleanStr\(req\.query/);

const join = routeBlock('app.post("/api/waitlist"', 'app.patch("/api/waitlist/price"');
assert.match(join, /authRes\.user && \(authRes\.user\.email_verified !== true/);
assert.match(join, /normalizeEmail\(authRes\.user\?\.email \|\| req\.body\?\.email\)/);
assert.match(join, /upsertWaitlistEntry\(\{ uid, email, language: lang \}\)/);

const price = routeBlock('app.patch("/api/waitlist/price"', '// ---- Brief Feedback ----');
assert.match(price, /!authRes\.user/);
assert.match(price, /email_verified !== true/);
assert.match(price, /const uid = authRes\.user\.uid/);
assert.match(price, /normalizeEmail\(authRes\.user\.email\)/);
assert.match(price, /updateWaitlistPriceChoice\(\{ uid, email, priceChoice \}\)/);
assert.doesNotMatch(price, /req\.body\?\.email|req\.query\.email/);

console.log("Waitlist privacy guard checks passed.");
