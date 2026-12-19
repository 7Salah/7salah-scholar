/**
 * Isolated Security & Authorization Test Suite for 7Salah Scholar Social & Media APIs.
 *
 * Uses an ephemeral temp DATA_DIR and an in-process Express server on 127.0.0.1:0
 * with a synthetic token verifier injected ONLY in this test harness.
 * Never connects to production Firebase, PostgreSQL, Supabase, or real user data.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import express from "express";
import {
  canAccessPrivateGroup,
  canAccessPrivateRoom,
  canDeletePost,
  canDeleteRoom,
  createSocialAuthResolver,
  createUploadsAccessGuard,
  hasIdentityMismatch,
  timingSafeCodeMatch,
  verifyLocalMediaAttachmentOwnership
} from "../src/lib/socialAuthz.ts";
import { appendMediaManifestEntry } from "../src/lib/mediaUploadSecurity.ts";
import { isDisposableEmail } from "../src/lib/disposable-emails.ts";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "7salah-sec-test-"));
const uploadsDir = path.join(tmpDir, "uploads");
const manifestPath = path.join(tmpDir, "media-manifest.json");
fs.mkdirSync(uploadsDir, { recursive: true });

// Minimal valid 1x1 PNG bytes
const VALID_PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex"
);

const TOKENS = {
  tok_alice: { uid: "uid_alice", email: "alice@univ.dz", email_verified: true, name: "Alice" },
  tok_bob: { uid: "uid_bob", email: "bob@univ.dz", email_verified: true, name: "Bob" },
  tok_admin: { uid: "uid_admin", email: "admin@univ.dz", email_verified: true, name: "Admin" },
  tok_admin_unverified: { uid: "uid_admin_unv", email: "admin@univ.dz", email_verified: false },
  tok_mod: { uid: "uid_mod", email: "mod@univ.dz", email_verified: true, name: "Mod" },
  tok_banned: { uid: "uid_banned", email: "banned@univ.dz", email_verified: true },
  tok_disposable: { uid: "uid_disp", email: "x@mailinator.com", email_verified: true }
};

const profiles = {
  uid_alice: { isModerator: false, banned: false },
  uid_bob: { isModerator: false, banned: false },
  uid_mod: { isModerator: true, banned: false },
  uid_banned: { isModerator: true, banned: true }
};

const rooms = [
  { id: "room_alice_pub", hostId: "uid_alice", visibility: "public" },
  { id: "room_alice_priv", hostId: "uid_alice", visibility: "private" },
  { id: "room_bob_pub", hostId: "uid_bob", visibility: "public" }
];

const posts = [
  { id: "post_alice_1", userId: "uid_alice" },
  { id: "post_alice_2", userId: "uid_alice" },
  { id: "post_alice_3", userId: "uid_alice" },
  { id: "post_bob_1", userId: "uid_bob" }
];

const groups = [
  {
    id: "grp_priv",
    visibility: "private",
    creatorId: "uid_alice",
    inviteCode: "ABC-123",
    members: [{ id: "uid_alice" }]
  },
  {
    id: "grp_pub",
    visibility: "public",
    creatorId: "uid_bob",
    inviteCode: "XYZ-789",
    members: [{ id: "uid_bob" }]
  }
];

const socialAuth = createSocialAuthResolver({
  verifyIdToken: async (token) => {
    const rec = TOKENS[token];
    if (!rec) throw new Error("invalid token");
    return rec;
  },
  isDisposableEmail,
  isAdminEmail: (email, verified) => verified === true && email === "admin@univ.dz",
  getProfile: (uid) => profiles[uid]
});

const activeFile = "moment_alice_active.png";
const pendingFile = "moment_alice_pending.png";
fs.writeFileSync(path.join(uploadsDir, activeFile), VALID_PNG);
fs.writeFileSync(path.join(uploadsDir, pendingFile), VALID_PNG);
fs.writeFileSync(path.join(uploadsDir, ".hidden.png"), VALID_PNG);
fs.writeFileSync(path.join(uploadsDir, "secret.json"), "{}");

appendMediaManifestEntry(manifestPath, {
  filename: activeFile,
  ownerUid: "uid_alice",
  mimeType: "image/png",
  mediaType: "image",
  sizeBytes: VALID_PNG.length,
  createdAt: new Date().toISOString(),
  retentionStatus: "active"
});
appendMediaManifestEntry(manifestPath, {
  filename: pendingFile,
  ownerUid: "uid_alice",
  mimeType: "image/png",
  mediaType: "image",
  sizeBytes: VALID_PNG.length,
  createdAt: new Date().toISOString(),
  retentionStatus: "pending_policy_review"
});

const app = express();
app.use(express.json());
const uploadsGuard = createUploadsAccessGuard({
  uploadsDir,
  manifestPath,
  resolveOptionalActor: socialAuth.resolveOptionalActor
});
app.use("/uploads", uploadsGuard, express.static(uploadsDir));

app.delete("/api/rooms/:id", async (req, res) => {
  const actor = await socialAuth.requireActor(req, res);
  if (!actor) return;
  const idx = rooms.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Not found" });
  if (!canDeleteRoom(actor, rooms[idx].hostId)) {
    return res.status(403).json({ code: "FORBIDDEN" });
  }
  rooms.splice(idx, 1);
  res.json({ ok: true });
});

app.delete("/api/community/posts/:id", async (req, res) => {
  const actor = await socialAuth.requireActor(req, res);
  if (!actor) return;
  const idx = posts.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Not found" });
  if (!canDeletePost(actor, posts[idx].userId)) {
    return res.status(403).json({ code: "FORBIDDEN" });
  }
  posts.splice(idx, 1);
  res.json({ ok: true });
});

app.get("/api/rooms/:id", async (req, res) => {
  const room = rooms.find((r) => r.id === req.params.id);
  if (!room) return res.status(404).json({ error: "Not found" });
  if (room.visibility === "private") {
    const authRes = await socialAuth.resolveOptionalActor(req);
    if (!authRes.actor) return res.status(authRes.status || 401).json({ code: authRes.code || "UNAUTHORIZED" });
    if (!canAccessPrivateRoom(authRes.actor, room.hostId)) {
      return res.status(403).json({ code: "FORBIDDEN" });
    }
  }
  res.json({ room });
});

app.get("/api/groups/:id/messages", async (req, res) => {
  const group = groups.find((g) => g.id === req.params.id);
  if (!group) return res.status(404).json({ error: "Not found" });
  if (group.visibility === "private") {
    const authRes = await socialAuth.resolveOptionalActor(req);
    if (!authRes.actor) return res.status(authRes.status || 401).json({ code: authRes.code || "UNAUTHORIZED" });
    if (!canAccessPrivateGroup(authRes.actor, group)) {
      return res.status(403).json({ code: "FORBIDDEN" });
    }
  }
  res.json({ messages: [] });
});

app.post("/api/community/posts", async (req, res) => {
  const actor = await socialAuth.requireActor(req, res);
  if (!actor) return;
  if (hasIdentityMismatch(req.body?.userId, actor.uid)) {
    return res.status(403).json({ code: "IDENTITY_MISMATCH" });
  }
  const mediaCheck = verifyLocalMediaAttachmentOwnership({
    manifestPath,
    mediaUrl: req.body?.mediaUrl,
    actor
  });
  if (!mediaCheck.allowed) {
    return res.status(mediaCheck.code === "MEDIA_MANIFEST_UNAVAILABLE" ? 503 : 403).json({
      code: mediaCheck.code
    });
  }
  res.json({ ok: true, ownerUid: actor.uid });
});

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

const reqJson = (method, p, { token, body } = {}) =>
  fetch(`${baseUrl}${p}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {})
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });

const results = [];
const check = async (name, fn) => {
  await fn();
  results.push(name);
};

try {
  // Phase 1: Room deletion authorization & ownership
  await check("Unauthenticated DELETE /api/rooms/:id returns 401", async () => {
    const r = await reqJson("DELETE", "/api/rooms/room_alice_pub");
    assert.equal(r.status, 401);
  });
  await check("Invalid Bearer token DELETE /api/rooms/:id returns 401", async () => {
    const r = await reqJson("DELETE", "/api/rooms/room_alice_pub", { token: "bogus" });
    assert.equal(r.status, 401);
  });
  await check("Disposable email DELETE /api/rooms/:id returns 403", async () => {
    const r = await reqJson("DELETE", "/api/rooms/room_alice_pub", { token: "tok_disposable" });
    assert.equal(r.status, 403);
  });
  await check("Unverified admin email cannot delete another user's room (403)", async () => {
    const r = await reqJson("DELETE", "/api/rooms/room_alice_pub", { token: "tok_admin_unverified" });
    assert.equal(r.status, 403);
  });
  await check("Bob cannot delete Alice's room even by spoofing peerId=uid_alice (403)", async () => {
    const r = await reqJson("DELETE", "/api/rooms/room_alice_pub?peerId=uid_alice", {
      token: "tok_bob",
      body: { peerId: "uid_alice" }
    });
    assert.equal(r.status, 403);
  });
  await check("Moderator cannot delete another user's room (policy: host or admin only)", async () => {
    const r = await reqJson("DELETE", "/api/rooms/room_alice_pub", { token: "tok_mod" });
    assert.equal(r.status, 403);
  });
  await check("Banned user cannot delete room (403)", async () => {
    const r = await reqJson("DELETE", "/api/rooms/room_alice_pub", { token: "tok_banned" });
    assert.equal(r.status, 403);
  });
  await check("Alice CAN delete her own room (200)", async () => {
    const r = await reqJson("DELETE", "/api/rooms/room_alice_pub", { token: "tok_alice" });
    assert.equal(r.status, 200);
  });
  await check("Verified Admin CAN delete Bob's room (200)", async () => {
    const r = await reqJson("DELETE", "/api/rooms/room_bob_pub", { token: "tok_admin" });
    assert.equal(r.status, 200);
  });

  // Phase 1: Post deletion authorization & ownership
  await check("Unauthenticated DELETE /api/community/posts/:id returns 401", async () => {
    const r = await reqJson("DELETE", "/api/community/posts/post_alice_1");
    assert.equal(r.status, 401);
  });
  await check("Bob cannot delete Alice's post even by spoofing userId=uid_alice (403)", async () => {
    const r = await reqJson("DELETE", "/api/community/posts/post_alice_1?userId=uid_alice", {
      token: "tok_bob",
      body: { userId: "uid_alice" }
    });
    assert.equal(r.status, 403);
  });
  await check("Banned moderator cannot delete another user's post (403)", async () => {
    const r = await reqJson("DELETE", "/api/community/posts/post_alice_1", { token: "tok_banned" });
    assert.equal(r.status, 403);
  });
  await check("Alice CAN delete her own post (200)", async () => {
    const r = await reqJson("DELETE", "/api/community/posts/post_alice_1", { token: "tok_alice" });
    assert.equal(r.status, 200);
  });
  await check("Active verified moderator CAN delete post per documented policy (200)", async () => {
    const r = await reqJson("DELETE", "/api/community/posts/post_alice_2", { token: "tok_mod" });
    assert.equal(r.status, 200);
  });
  await check("Verified Admin CAN delete post (200)", async () => {
    const r = await reqJson("DELETE", "/api/community/posts/post_alice_3", { token: "tok_admin" });
    assert.equal(r.status, 200);
  });

  // Phase 2: Private room / group / media ownership / uploads guard
  await check("Private room denied to guest (401) and non-host Bob (403), allowed to Alice (200)", async () => {
    assert.equal((await reqJson("GET", "/api/rooms/room_alice_priv")).status, 401);
    assert.equal((await reqJson("GET", "/api/rooms/room_alice_priv?peerId=uid_alice", { token: "tok_bob" })).status, 403);
    assert.equal((await reqJson("GET", "/api/rooms/room_alice_priv", { token: "tok_alice" })).status, 200);
    assert.equal((await reqJson("GET", "/api/rooms/room_alice_priv", { token: "tok_admin" })).status, 200);
  });
  await check("Private group messages denied to guest (401) and non-member Bob (403), allowed to Alice (200)", async () => {
    assert.equal((await reqJson("GET", "/api/groups/grp_priv/messages")).status, 401);
    assert.equal((await reqJson("GET", "/api/groups/grp_priv/messages", { token: "tok_bob" })).status, 403);
    assert.equal((await reqJson("GET", "/api/groups/grp_priv/messages", { token: "tok_alice" })).status, 200);
    assert.equal((await reqJson("GET", "/api/groups/grp_pub/messages")).status, 200);
  });
  await check("Post creation blocks identity mismatch and unowned local media attachment", async () => {
    const spoof = await reqJson("POST", "/api/community/posts", {
      token: "tok_bob",
      body: { userId: "uid_alice", body: "spoof" }
    });
    assert.equal(spoof.status, 403);
    const stealMedia = await reqJson("POST", "/api/community/posts", {
      token: "tok_bob",
      body: { mediaUrl: `/uploads/${activeFile}`, body: "steal" }
    });
    assert.equal(stealMedia.status, 403);
    const unrecorded = await reqJson("POST", "/api/community/posts", {
      token: "tok_alice",
      body: { mediaUrl: "/uploads/unknown_file.png", body: "ghost" }
    });
    assert.equal(unrecorded.status, 403);
    const ownOk = await reqJson("POST", "/api/community/posts", {
      token: "tok_alice",
      body: { mediaUrl: `/uploads/${activeFile}`, body: "mine" }
    });
    assert.equal(ownOk.status, 200);
  });
  await check("Uploads guard serves active media, restricts pending media, and blocks dotfiles/json/traversal", async () => {
    const activeRes = await reqJson("GET", `/uploads/${activeFile}`);
    assert.equal(activeRes.status, 200);
    assert.equal(activeRes.headers.get("x-content-type-options"), "nosniff");

    assert.equal((await reqJson("GET", `/uploads/${pendingFile}`)).status, 403);
    assert.equal((await reqJson("GET", `/uploads/${pendingFile}`, { token: "tok_bob" })).status, 403);
    assert.equal((await reqJson("GET", `/uploads/${pendingFile}`, { token: "tok_alice" })).status, 200);
    assert.equal((await reqJson("GET", `/uploads/${pendingFile}`, { token: "tok_admin" })).status, 200);

    assert.equal((await reqJson("GET", "/uploads/.hidden.png")).status, 404);
    assert.equal((await reqJson("GET", "/uploads/secret.json")).status, 404);
    assert.equal((await reqJson("GET", "/uploads/..%2Fmedia-manifest.json")).status, 404);
  });
  await check("Timing-safe invite code match & pure policy helpers", async () => {
    assert.equal(timingSafeCodeMatch("ABC-123", "abc-123"), true);
    assert.equal(timingSafeCodeMatch("ABC-123", "ABC-124"), false);
    assert.equal(timingSafeCodeMatch("ABC-123", "AB"), false);
    assert.equal(hasIdentityMismatch("uid_other", "uid_alice"), true);
    assert.equal(hasIdentityMismatch("uid_alice", "uid_alice"), false);
    assert.equal(hasIdentityMismatch("", "uid_alice"), false);
    assert.equal(canDeleteRoom({ uid: "uid_alice", emailVerified: true, isAdmin: false, isModerator: false, isBanned: false }, "uid_alice"), true);
    assert.equal(canDeletePost({ uid: "uid_bob", emailVerified: true, isAdmin: false, isModerator: false, isBanned: false }, "uid_alice"), false);
  });

  console.log(JSON.stringify({ status: "PASSED", passed: results.length, checks: results }, null, 2));
} finally {
  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
