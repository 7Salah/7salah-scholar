// Room-identity enforcement test, local only, no production connection:
//  1. socialAuthz helpers: private room/group access + invite-code match.
//  2. Real server WebSocket: room:join before hello gets no room state;
//     hello without a token, hello impersonating a peerId, and hello with a
//     fake token are all rejected with auth:error and close code 1008.
// Legitimate authenticated join/call cannot run here without a real Firebase
// ID token; the access helpers behind those paths are covered in part 1.
// Run: node --import tsx scripts/test-room-identity.mjs
import assert from "node:assert";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import WebSocket from "ws";
import {
  canAccessPrivateGroup,
  canAccessPrivateRoom,
  timingSafeCodeMatch
} from "../src/lib/socialAuthz.ts";

let passed = 0;
function ok(name) {
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

// 1. Access helpers behind private room:join.
const actor = (uid, extra = {}) => ({
  uid,
  emailVerified: true,
  isAdmin: false,
  isModerator: false,
  isBanned: false,
  ...extra
});
assert.equal(canAccessPrivateRoom(actor("host1"), "host1"), true);
assert.equal(canAccessPrivateRoom(actor("stranger"), "host1"), false);
assert.equal(canAccessPrivateRoom(actor("boss", { isAdmin: true }), "host1"), true);
assert.equal(canAccessPrivateRoom(actor("host1", { isBanned: true }), "host1"), false);
assert.equal(canAccessPrivateRoom(null, "host1"), false);
ok("canAccessPrivateRoom: host/admin only, banned and anonymous denied");

const group = { creatorId: "creator1", members: [{ id: "member1" }] };
assert.equal(canAccessPrivateGroup(actor("member1"), group), true);
assert.equal(canAccessPrivateGroup(actor("creator1"), group), true);
assert.equal(canAccessPrivateGroup(actor("stranger"), group), false);
assert.equal(canAccessPrivateGroup(null, group), false);
ok("canAccessPrivateGroup: verified member/creator only");

assert.equal(timingSafeCodeMatch("ABC-123", "abc-123"), true);
assert.equal(timingSafeCodeMatch("ABC-123", "ABC-124"), false);
assert.equal(timingSafeCodeMatch("ABC-123", ""), false);
ok("timingSafeCodeMatch: invite code exact (case-insensitive), wrong/empty denied");

// 2. Real server, temporary data dir, no secrets.
const port = 18791;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "room-identity-"));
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

function connect() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const messages = [];
    ws.on("message", (raw) => {
      try {
        messages.push(JSON.parse(String(raw)));
      } catch {}
    });
    ws.once("open", () => resolve({ ws, messages }));
    ws.once("error", reject);
  });
}

function waitFor(fn, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      const value = fn();
      if (value) return resolve(value);
      if (Date.now() - started > timeoutMs) return reject(new Error("timeout"));
      setTimeout(tick, 50);
    };
    tick();
  });
}

async function expectAuthRejected(name, frames) {
  const { ws, messages } = await connect();
  const closed = new Promise((resolve) => ws.once("close", (code) => resolve(code)));
  for (const frame of frames) ws.send(JSON.stringify(frame));
  const err = await waitFor(() => messages.find((m) => m.type === "auth:error"));
  assert.ok(err, `${name}: auth:error expected`);
  assert.equal(messages.some((m) => m.type === "hello:ack"), false);
  assert.equal(await closed, 1008);
  ok(name);
}

try {
  // Wait until the server accepts WebSocket connections.
  await waitFor(async () => true, 100).catch(() => {});
  let ready = false;
  for (let i = 0; i < 60 && !ready; i += 1) {
    try {
      const probe = await connect();
      probe.ws.close();
      ready = true;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  assert.ok(ready, `server did not start:\n${serverLog.slice(-2000)}`);

  // room:join before hello: silently ignored, no room state leaks.
  {
    const { ws, messages } = await connect();
    ws.send(JSON.stringify({ type: "room:join", roomId: "any-room" }));
    ws.send(JSON.stringify({ type: "call:invite", toPeerId: "someone" }));
    await new Promise((r) => setTimeout(r, 600));
    assert.equal(messages.some((m) => m.type === "room:state"), false);
    assert.equal(messages.some((m) => m.type === "hello:ack"), false);
    ws.close();
    ok("unauthenticated room:join/call:invite get no room state");
  }

  await expectAuthRejected("hello without token rejected and closed", [
    { type: "hello", name: "Guest" }
  ]);
  await expectAuthRejected("hello impersonating a peerId without token rejected", [
    { type: "hello", peerId: "victim-uid", name: "Victim", handle: "victim" }
  ]);
  await expectAuthRejected("hello with fake token rejected and closed", [
    { type: "hello", token: "fake.token.value", name: "Fake" }
  ]);
} finally {
  server.kill("SIGTERM");
  fs.rmSync(dataDir, { recursive: true, force: true });
}

console.log(`\n${passed} room-identity checks passed`);
