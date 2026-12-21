// Data-reduction + daily upload quota test, local only, no production:
//  1. Quota helpers: 20 uploads / 100MB per day, reset next day.
//  2. Real server with a seeded temporary store: group and directory
//     responses carry no inviteCode/creatorId/ban state/daily XP, and
//     banned profiles are hidden.
// Authenticated creator/owner views need a real Firebase token and are
// covered by the serializer logic, not exercised here.
// Run: node --import tsx scripts/test-data-reduction.mjs
import assert from "node:assert";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  MEDIA_DAILY_BYTE_LIMIT,
  checkMediaUploadQuota,
  currentMediaUsage,
  recordMediaUpload
} from "../src/lib/mediaUploadQuota.ts";

let passed = 0;
function ok(name) {
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

// 1. Daily upload quota.
let usage = currentMediaUsage(undefined, "2026-12-21");
for (let i = 0; i < 20; i += 1) {
  assert.equal(checkMediaUploadQuota(usage, 1024).allowed, true);
  usage = recordMediaUpload(usage, 1024);
}
assert.equal(usage.count, 20);
assert.equal(checkMediaUploadQuota(usage, 1).allowed, false);
assert.equal(checkMediaUploadQuota(usage, 1).uploadsRemaining, 0);
ok("quota: 20th upload allowed, 21st rejected");

const byteUsage = { day: "2026-12-21", count: 1, bytes: MEDIA_DAILY_BYTE_LIMIT - 10 };
assert.equal(checkMediaUploadQuota(byteUsage, 10).allowed, true);
assert.equal(checkMediaUploadQuota(byteUsage, 11).allowed, false);
assert.equal(checkMediaUploadQuota(byteUsage, 11).bytesRemaining, 10);
ok("quota: 100MB daily byte cap enforced exactly");

const nextDay = currentMediaUsage(usage, "2026-12-22");
assert.deepEqual(nextDay, { day: "2026-12-22", count: 0, bytes: 0 });
ok("quota: usage resets on a new day");

// 2. Real server, seeded temporary store, no secrets.
const port = 18792;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "data-reduction-"));
const now = Date.now();
const profile = (id, extra = {}) => ({
  id,
  username: id,
  name: `Name ${id}`,
  field: "Social Sciences",
  university: "Oran 2",
  level: "L1",
  bio: "",
  avatar: "🎓",
  updatedAt: now,
  ...extra
});
fs.writeFileSync(
  path.join(dataDir, "academic-network.json"),
  JSON.stringify({
    profiles: {
      alice: profile("alice", { verified: true }),
      mallory: profile("mallory", { banned: true, isModerator: true })
    },
    connections: [],
    rooms: [],
    roomMessages: {},
    roomShared: {},
    posts: [],
    groups: [
      {
        id: "grp_public",
        title: "Public group",
        field: "Social Sciences",
        level: "L1",
        university: "Oran 2",
        description: "",
        visibility: "public",
        inviteCode: "SECRET-CODE",
        creatorId: "alice",
        creatorName: "Name alice",
        members: [{ id: "alice", name: "Name alice", handle: "alice", joinedAt: now }],
        roomId: "room_1",
        createdAt: now,
        lastAt: now
      }
    ],
    groupMessages: {},
    mediaUploadUsage: {}
  })
);

const server = spawn(
  process.execPath,
  ["--import", "tsx", "server.ts", `--port=${port}`],
  {
    cwd: path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."),
    env: { ...process.env, DATA_DIR: dataDir, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"]
  }
);
let serverLog = "";
server.stdout.on("data", (d) => (serverLog += d));
server.stderr.on("data", (d) => (serverLog += d));

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/groups`);
      if (res.ok) return res.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`server did not start:\n${serverLog}`);
}

try {
  const groupsBody = await waitForServer();
  assert.equal(groupsBody.groups.length, 1);
  const group = groupsBody.groups[0];
  assert.equal("inviteCode" in group, false);
  assert.equal("creatorId" in group, false);
  assert.equal(group.isVerifiedCreator, false);
  assert.equal(group.isVerifiedMember, false);
  assert.equal(group.title, "Public group");
  assert.equal(group.members.length, 1);
  assert.equal(JSON.stringify(groupsBody).includes("SECRET-CODE"), false);
  ok("groups: anonymous list has no inviteCode/creatorId, flags false");

  const dirRes = await fetch(`http://127.0.0.1:${port}/api/directory`);
  assert.equal(dirRes.ok, true);
  const dirBody = await dirRes.json();
  assert.deepEqual(dirBody.profiles.map((p) => p.id), ["alice"]);
  const alice = dirBody.profiles[0];
  for (const field of ["banned", "isModerator", "dailyXp", "dailyLimit", "updatedAt"]) {
    assert.equal(field in alice, false, `directory leaked ${field}`);
  }
  assert.equal(alice.verified, true);
  ok("directory: banned hidden, explicit columns only, no daily XP");

  const singleRes = await fetch(`http://127.0.0.1:${port}/api/directory/alice`);
  assert.equal(singleRes.ok, true);
  const singleBody = await singleRes.json();
  assert.equal("dailyXp" in singleBody.profile, false);
  assert.equal("banned" in singleBody.profile, false);
  assert.equal(singleBody.profile.username, "alice");
  ok("directory profile: anonymous view has no daily XP or ban state");

  const bannedRes = await fetch(`http://127.0.0.1:${port}/api/directory/mallory`);
  assert.equal(bannedRes.status, 404);
  ok("directory profile: banned account returns 404");

  console.log(`\n${passed} passed`);
} finally {
  server.kill("SIGTERM");
  fs.rmSync(dataDir, { recursive: true, force: true });
}
