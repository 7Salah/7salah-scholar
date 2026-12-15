import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");

function routeBlock(method, route, nextMarker) {
  const start = source.indexOf(`app.${method}("${route}"`);
  assert.notEqual(start, -1, `Missing route: ${method} ${route}`);
  const end = source.indexOf(nextMarker, start);
  assert.notEqual(end, -1, `Could not isolate route block: ${method} ${route}`);
  return source.slice(start, end);
}

const roomCreate = routeBlock("post", "/api/rooms", 'app.delete("/api/rooms/:id"');
assert.match(roomCreate, /requireAuth/);
assert.match(roomCreate, /hostId:\s*req\.user!\.uid/);

const roomDelete = routeBlock("delete", "/api/rooms/:id", '// ---- Collaborative Community Feed');
assert.match(roomDelete, /requireAuth/);
assert.match(roomDelete, /store\.rooms\[idx\]\.hostId\s*!==\s*req\.user!\.uid/);
assert.doesNotMatch(roomDelete, /req\.query\.peerId|req\.body\?\.peerId/);

const postDelete = routeBlock("delete", "/api/community/posts/:id", 'app.get("/api/community/influencers"');
assert.match(postDelete, /requireAuth/);
assert.match(postDelete, /store\.posts\[idx\]\.userId\s*!==\s*req\.user!\.uid/);
assert.doesNotMatch(postDelete, /req\.query\.userId|req\.body\?\.userId/);

const groupCreate = routeBlock("post", "/api/groups", 'app.post("/api/groups/:id/join-verified"');
assert.match(groupCreate, /requireAuth/);
assert.match(groupCreate, /creatorId\s*=\s*req\.user!\.uid/);

const groupRead = routeBlock("get", "/api/groups/:id/messages", 'app.post("/api/groups/:id/messages"');
assert.match(groupRead, /resolveOptionalAuth/);
assert.match(groupRead, /group\.visibility\s*===\s*"private"/);
assert.match(groupRead, /isVerifiedGroupMember\(group, auth\.user\.uid\)/);

const groupWrite = routeBlock("post", "/api/groups/:id/messages", '// ---- HTTP + WebSocket Server');
assert.match(groupWrite, /requireAuth/);
assert.match(groupWrite, /isVerifiedGroupMember\(group, req\.user!\.uid\)/);
assert.match(groupWrite, /userId:\s*req\.user!\.uid/);
assert.doesNotMatch(groupWrite, /req\.body\?\.userId/);

const roomRead = routeBlock("get", "/api/rooms/:idOrCode", 'app.post("/api/rooms"');
assert.match(roomRead, /resolveOptionalAuth/);
assert.match(roomRead, /room\.visibility\s*===\s*"private"/);
assert.match(roomRead, /key\s*!==\s*room\.code\.toUpperCase\(\)/);

console.log("Security route guard checks passed.");
