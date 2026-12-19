import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  formatDeletionStageError,
  runStagedAccountDeletion
} from "../src/lib/accountDeletionFlow.ts";
import {
  appendMediaManifestEntry,
  planTrackedMediaCleanup,
  readMediaManifest,
  verifyMediaMagicBytes
} from "../src/lib/mediaUploadSecurity.ts";

function makeFakeState() {
  return {
    firestore: new Map([
      ["alice", { briefs: ["a1", "a2"], waitlist: true }],
      ["bob", { briefs: ["b1"], waitlist: true }]
    ]),
    sqlUsers: new Set(["alice", "bob"]),
    memberships: [
      { instId: 1, memberKey: "alice" },
      { instId: 1, memberKey: "bob" }
    ],
    analytics: new Set(["alice", "bob"]),
    localStorage: new Map([
      ["alice", ["7s_profile_v2_alice", "7s_saved_posts_v1_alice"]],
      ["bob", ["7s_profile_v2_bob", "7s_saved_posts_v1_bob"]]
    ]),
    authUsers: new Set(["alice", "bob"])
  };
}

function makeDeps(state, failures = {}) {
  const calls = [];
  return {
    calls,
    deps: {
      deleteFirestore: async (uid) => {
        calls.push("firestore");
        if (failures.firestore) throw failures.firestore;
        state.firestore.delete(uid);
      },
      deleteServer: async () => {
        calls.push("server");
        if (failures.server) throw failures.server;
        state.memberships = state.memberships.filter((m) => m.memberKey !== "alice");
        state.sqlUsers.delete("alice");
        state.analytics.delete("alice");
      },
      clearLocal: (uid) => {
        calls.push("local");
        if (failures.local) throw failures.local;
        state.localStorage.delete(uid);
      },
      deleteAuth: async () => {
        calls.push("auth");
        if (failures.auth) throw failures.auth;
        state.authUsers.delete("alice");
      }
    }
  };
}

// 1. Firestore failure stops immediately (server, local, auth never called; bob untouched)
{
  const state = makeFakeState();
  const { calls, deps } = makeDeps(state, {
    firestore: Object.assign(new Error("permission-denied"), { code: "permission-denied" })
  });
  const res = await runStagedAccountDeletion("alice", deps);
  assert.equal(res.ok, false);
  assert.equal(res.failedStage, "firestore");
  assert.equal(res.requiresReauth, false);
  assert.deepEqual(calls, ["firestore"]);
  assert.deepEqual(res.completedStages, []);
  assert.equal(state.sqlUsers.has("alice"), true);
  assert.equal(state.analytics.has("alice"), true);
  assert.equal(state.authUsers.has("alice"), true);
  assert.equal(state.firestore.has("bob"), true);
  assert.match(formatDeletionStageError(res, "ar"), /Firestore/);
}

// 2. Server 503 ACCOUNT_DELETION_RETRY stops before local and auth (bob untouched)
{
  const state = makeFakeState();
  const { calls, deps } = makeDeps(state, {
    server: Object.assign(new Error("ACCOUNT_DELETION_RETRY"), { code: "ACCOUNT_DELETION_RETRY" })
  });
  const res = await runStagedAccountDeletion("alice", deps);
  assert.equal(res.ok, false);
  assert.equal(res.failedStage, "server");
  assert.equal(res.code, "ACCOUNT_DELETION_RETRY");
  assert.equal(res.retryable, true);
  assert.deepEqual(calls, ["firestore", "server"]);
  assert.deepEqual(res.completedStages, ["firestore"]);
  assert.equal(state.localStorage.has("alice"), true);
  assert.equal(state.authUsers.has("alice"), true);
  assert.equal(state.sqlUsers.has("bob"), true);
  assert.equal(state.memberships.filter((m) => m.memberKey === "bob").length, 1);
}

// 3. auth/requires-recent-login triggers requiresReauth without false success
{
  const state = makeFakeState();
  const { calls, deps } = makeDeps(state, {
    auth: Object.assign(new Error("Recent login required"), { code: "auth/requires-recent-login" })
  });
  const res = await runStagedAccountDeletion("alice", deps);
  assert.equal(res.ok, false);
  assert.equal(res.failedStage, "auth");
  assert.equal(res.requiresReauth, true);
  assert.equal(res.retryable, true);
  assert.deepEqual(calls, ["firestore", "server", "local", "auth"]);
  assert.deepEqual(res.completedStages, ["firestore", "server", "local"]);
  assert.equal(state.authUsers.has("alice"), true, "Auth user must still exist until reauth + delete succeeds");
  assert.equal(state.authUsers.has("bob"), true);
  assert.match(formatDeletionStageError(res, "en"), /reauthenticate/i);

  // 4. Safe idempotent retry after reauthentication succeeds and never touches bob
  const retry = makeDeps(state);
  const retryRes = await runStagedAccountDeletion("alice", retry.deps);
  assert.equal(retryRes.ok, true);
  assert.equal(retryRes.requiresReauth, false);
  assert.deepEqual(retryRes.completedStages, ["firestore", "server", "local", "auth"]);
  assert.equal(state.firestore.has("alice"), false);
  assert.equal(state.sqlUsers.has("alice"), false);
  assert.equal(state.analytics.has("alice"), false);
  assert.equal(state.localStorage.has("alice"), false);
  assert.equal(state.authUsers.has("alice"), false);
  // Bob completely intact
  assert.equal(state.firestore.has("bob"), true);
  assert.equal(state.sqlUsers.has("bob"), true);
  assert.equal(state.analytics.has("bob"), true);
  assert.equal(state.localStorage.has("bob"), true);
  assert.equal(state.authUsers.has("bob"), true);
  assert.equal(state.memberships.filter((m) => m.memberKey === "bob").length, 1);
}

// 5. Auth deletion permission failure stops with explicit error and never reports fake success
{
  const state = makeFakeState();
  const { calls, deps } = makeDeps(state, {
    auth: Object.assign(new Error("Insufficient permission to delete identity"), {
      code: "auth/insufficient-permission"
    })
  });
  const res = await runStagedAccountDeletion("alice", deps);
  assert.equal(res.ok, false);
  assert.equal(res.failedStage, "auth");
  assert.equal(res.code, "auth/insufficient-permission");
  assert.equal(res.requiresReauth, false);
  assert.equal(res.retryable, true);
  assert.deepEqual(calls, ["firestore", "server", "local", "auth"]);
  assert.deepEqual(res.completedStages, ["firestore", "server", "local"]);
  assert.equal(state.authUsers.has("alice"), true, "Auth user must remain when permission is denied");
  assert.equal(state.authUsers.has("bob"), true, "Unrelated user must remain intact");
  assert.match(formatDeletionStageError(res, "ar"), /Firebase Authentication/);
  assert.match(formatDeletionStageError(res, "ar"), /auth\/insufficient-permission/);
}

// 6. Missing UID rejected safely before invoking any stage
{
  const state = makeFakeState();
  const { calls, deps } = makeDeps(state);
  const res = await runStagedAccountDeletion("", deps);
  assert.equal(res.ok, false);
  assert.equal(res.code, "MISSING_UID");
  assert.equal(res.retryable, false);
  assert.deepEqual(calls, []);
}

// 7. Media magic-bytes validation accepts genuine headers and rejects spoofed files
{
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  const gif = Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00", "binary");
  const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.from([0, 0, 0, 0]), Buffer.from("WEBP")]);
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypisom")]);
  const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81]);
  const spoofedHtml = Buffer.from("<script>alert(1)</script>                ");

  assert.equal(verifyMediaMagicBytes(png, "image/png"), true);
  assert.equal(verifyMediaMagicBytes(jpg, "image/jpeg"), true);
  assert.equal(verifyMediaMagicBytes(gif, "image/gif"), true);
  assert.equal(verifyMediaMagicBytes(webp, "image/webp"), true);
  assert.equal(verifyMediaMagicBytes(mp4, "video/mp4"), true);
  assert.equal(verifyMediaMagicBytes(webm, "video/webm"), true);

  assert.equal(verifyMediaMagicBytes(spoofedHtml, "image/png"), false);
  assert.equal(verifyMediaMagicBytes(spoofedHtml, "image/jpeg"), false);
  assert.equal(verifyMediaMagicBytes(spoofedHtml, "video/mp4"), false);
  assert.equal(verifyMediaMagicBytes(png, "image/jpeg"), false);
}

// 8. Media ownership manifest keeps ownership isolated and preserves shared media
{
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "7salah-media-manifest-"));
  try {
    const manifestPath = path.join(tmpDir, "media-manifest.json");
    appendMediaManifestEntry(manifestPath, {
      filename: "moment_alice_private.jpg",
      ownerUid: "alice",
      mimeType: "image/jpeg",
      mediaType: "image",
      sizeBytes: 1234,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    });
    appendMediaManifestEntry(manifestPath, {
      filename: "moment_alice_shared.png",
      ownerUid: "alice",
      mimeType: "image/png",
      mediaType: "image",
      sizeBytes: 5678,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    });
    appendMediaManifestEntry(manifestPath, {
      filename: "moment_bob_only.jpg",
      ownerUid: "bob",
      mimeType: "image/jpeg",
      mediaType: "image",
      sizeBytes: 910,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    });

    assert.equal(readMediaManifest(manifestPath).length, 3);
    const plan = planTrackedMediaCleanup(
      manifestPath,
      "alice",
      new Set(["moment_alice_shared.png"])
    );
    assert.deepEqual(
      plan.eligibleForPolicyReview.map((x) => x.filename),
      ["moment_alice_private.jpg"]
    );
    assert.deepEqual(
      plan.preservedShared.map((x) => x.filename),
      ["moment_alice_shared.png"]
    );
    assert.equal(plan.otherUsersCount, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

console.log(
  "Partial-failure, idempotent retry, reauth flow, magic-byte validation, and media ownership manifest tests passed."
);
