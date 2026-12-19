/**
 * Isolated unit tests for unified Firebase Auth + Supabase Auth/Chat lifecycle.
 * Zero real Firebase/Supabase accounts or network calls are touched.
 */
import assert from "node:assert/strict";
import {
  clearChatBrowserCaches,
  formatSupabasePendingDeletionNotice,
  revokeSupabaseBeforeAccountDeletion,
  runUnifiedSignOut
} from "../src/lib/unifiedAuthLifecycle.ts";
import { runStagedAccountDeletion } from "../src/lib/accountDeletionFlow.ts";

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(idx) {
      return Array.from(map.keys())[idx] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    removeItem(k) {
      map.delete(k);
    },
    keys() {
      return Array.from(map.keys());
    }
  };
}

const checks = [];
const run = async (name, fn) => {
  await fn();
  checks.push(name);
};

// 1. Unified sign-out revokes both Firebase & active Supabase and clears chat caches ONLY
await run("Unified sign-out terminates both Firebase & Supabase and preserves unrelated keys", async () => {
  const storage = makeMemoryStorage({
    "7s_supa_auth": "{\"token\":\"mock\"}",
    chat_directory_v1: "[]",
    chat_public_groups_v1: "[]",
    chat_conversations_v1_supa_123: "[]",
    chat_messages_v1_room_1: "[]",
    "7s_swr_chat_tmp": "[]",
    "7s_lang": "ar"
  });
  let fbCalled = false;
  let supaGlobalCalled = false;
  const res = await runUnifiedSignOut({
    signOutFirebase: async () => { fbCalled = true; },
    getSupabaseSessionUserId: async () => "supa_user_uuid_1",
    signOutSupabaseGlobal: async () => { supaGlobalCalled = true; },
    clearChatCaches: () => clearChatBrowserCaches(storage)
  });
  assert.equal(res.ok, true);
  assert.equal(fbCalled, true);
  assert.equal(supaGlobalCalled, true);
  assert.equal(res.firebaseSignedOut, true);
  assert.equal(res.supabaseSignedOut, true);
  assert.equal(res.supabaseSessionWasActive, true);
  assert.deepEqual(storage.keys(), ["7s_lang"]);
});

// 2. Partial failure reported honestly when Supabase sign-out throws
await run("Unified sign-out reports partial failure when Supabase global revoke fails", async () => {
  const storage = makeMemoryStorage({ "7s_supa_auth": "mock" });
  const res = await runUnifiedSignOut({
    signOutFirebase: async () => {},
    getSupabaseSessionUserId: async () => "supa_user_uuid_2",
    signOutSupabaseGlobal: async () => { throw new Error("network unreachable"); },
    clearChatCaches: () => clearChatBrowserCaches(storage)
  });
  assert.equal(res.ok, false);
  assert.equal(res.firebaseSignedOut, true);
  assert.equal(res.supabaseSignedOut, false);
  assert.equal(res.errors.length, 1);
  assert.equal(res.errors[0].provider, "supabase");
  assert.equal(storage.getItem("7s_supa_auth"), null);
});

// 3. No active Supabase session -> skips remote revoke cleanly
await run("Unified sign-out skips remote Supabase revoke when no chat session exists", async () => {
  let supaGlobalCalled = false;
  const res = await runUnifiedSignOut({
    signOutFirebase: async () => {},
    getSupabaseSessionUserId: async () => null,
    signOutSupabaseGlobal: async () => { supaGlobalCalled = true; },
    clearChatCaches: () => {}
  });
  assert.equal(res.ok, true);
  assert.equal(res.supabaseSessionWasActive, false);
  assert.equal(supaGlobalCalled, false);
});

// 4. Pre-deletion revocation with active distinct Supabase UID flags pending server deletion
await run("Pre-deletion revocation handles distinct Firebase vs Supabase UIDs honestly", async () => {
  const storage = makeMemoryStorage({ "7s_supa_auth": "mock", chat_messages_v1_c1: "[]" });
  let revoked = false;
  const prep = await revokeSupabaseBeforeAccountDeletion("fb_uid_abc", {
    getSupabaseSessionUserId: async () => "supa_uuid_xyz",
    signOutSupabaseGlobal: async () => { revoked = true; },
    clearChatCaches: () => clearChatBrowserCaches(storage)
  });
  assert.equal(prep.ok, true);
  assert.equal(revoked, true);
  assert.equal(prep.supabaseUserId, "supa_uuid_xyz");
  assert.equal(prep.supabaseRevoked, true);
  assert.equal(prep.supabaseAccountDeletionPending, true);
  assert.equal(prep.identitiesMatchWarning, true);
  assert.equal(storage.getItem("7s_supa_auth"), null);
  assert.ok(formatSupabasePendingDeletionNotice("ar").includes("Supabase"));
  assert.ok(formatSupabasePendingDeletionNotice("en").includes("Supabase"));
  assert.ok(formatSupabasePendingDeletionNotice("fr").includes("Supabase"));
});

// 5. Staged deletion stops cleanly if Supabase revocation fails (never silently drops session)
await run("Staged account deletion halts at supabase stage if global revocation fails", async () => {
  let authDeleted = false;
  const res = await runStagedAccountDeletion("fb_uid_1", {
    deleteFirestore: async () => {},
    deleteServer: async () => {},
    revokeSupabaseSession: async (uid) =>
      revokeSupabaseBeforeAccountDeletion(uid, {
        getSupabaseSessionUserId: async () => "supa_uid_1",
        signOutSupabaseGlobal: async () => { throw new Error("SUPABASE_REVOKE_ERR"); },
        clearChatCaches: () => {}
      }),
    clearLocal: () => {},
    deleteAuth: async () => { authDeleted = true; }
  });
  assert.equal(res.ok, false);
  assert.equal(res.failedStage, "supabase");
  assert.equal(res.supabaseAccountDeletionPending, true);
  assert.equal(authDeleted, false);
});

// 6. Staged deletion succeeds cleanly and propagates pending Supabase deletion notice
await run("Staged account deletion completes and flags supabaseAccountDeletionPending=true", async () => {
  const res = await runStagedAccountDeletion("fb_uid_1", {
    deleteFirestore: async () => {},
    deleteServer: async () => {},
    revokeSupabaseSession: async (uid) =>
      revokeSupabaseBeforeAccountDeletion(uid, {
        getSupabaseSessionUserId: async () => "supa_uid_1",
        signOutSupabaseGlobal: async () => {},
        clearChatCaches: () => {}
      }),
    clearLocal: () => {},
    deleteAuth: async () => {}
  });
  assert.equal(res.ok, true);
  assert.deepEqual(res.completedStages, ["firestore", "server", "supabase", "local", "auth"]);
  assert.equal(res.supabaseAccountDeletionPending, true);
  assert.equal(res.supabaseUserId, "supa_uid_1");
});

console.log(JSON.stringify({ status: "PASSED", passed: checks.length, checks }, null, 2));
