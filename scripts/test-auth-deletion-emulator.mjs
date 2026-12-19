import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const projectId = (process.env.FIREBASE_EMULATOR_PROJECT_ID || "demo-7salah-scholar").trim();
const authHost = (process.env.FIREBASE_AUTH_EMULATOR_HOST || "").trim();

function isLoopbackEmulatorHost(rawHost) {
  if (!rawHost) return false;
  const match = rawHost.match(/^(127\.0\.0\.1|localhost|\[::1\]):(\d+)$/i);
  if (!match) return false;
  const port = Number(match[2]);
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

if (!isLoopbackEmulatorHost(authHost)) {
  console.error(
    "BLOCKED: FIREBASE_AUTH_EMULATOR_HOST must be set to a loopback host (e.g. 127.0.0.1:9099). Refusing to touch any live Firebase Auth project."
  );
  process.exit(1);
}

if (!projectId.startsWith("demo-")) {
  console.error(
    `BLOCKED: Refusing to run Auth deletion test against non-demo projectId "${projectId}". Use a "demo-*" emulator project.`
  );
  process.exit(1);
}

console.log(
  `[auth-emulator] Starting isolated Auth deletion test (project=${projectId}, host=${authHost})`
);

const app = initializeApp({ projectId }, "auth-deletion-emulator-test");
const auth = getAuth(app);

const aliceUid = "emu_alice_delete_me";
const bobUid = "emu_bob_keep_me";

try {
  // Ensure clean slate inside the isolated emulator
  for (const uid of [aliceUid, bobUid]) {
    try {
      await auth.deleteUser(uid);
    } catch (err) {
      if (err?.code !== "auth/user-not-found") throw err;
    }
  }

  await auth.createUser({
    uid: aliceUid,
    email: "alice.delete@example.test",
    emailVerified: true,
    displayName: "Alice Emulator"
  });
  await auth.createUser({
    uid: bobUid,
    email: "bob.keep@example.test",
    emailVerified: true,
    displayName: "Bob Emulator"
  });

  // Delete target user strictly inside the emulator
  await auth.deleteUser(aliceUid);

  // Confirm target user is gone
  let aliceGone = false;
  try {
    await auth.getUser(aliceUid);
  } catch (err) {
    assert.equal(err?.code, "auth/user-not-found", "Deleted user lookup must return auth/user-not-found");
    aliceGone = true;
  }
  assert.equal(aliceGone, true, "Target user must no longer exist in Auth Emulator");

  // Confirm repeated delete surfaces auth/user-not-found cleanly for idempotent retry handling
  let repeatNotFound = false;
  try {
    await auth.deleteUser(aliceUid);
  } catch (err) {
    assert.equal(err?.code, "auth/user-not-found", "Second delete must report auth/user-not-found");
    repeatNotFound = true;
  }
  assert.equal(repeatNotFound, true, "Repeated delete check must execute");

  // Confirm unrelated user remains intact
  const bobRecord = await auth.getUser(bobUid);
  assert.equal(bobRecord.uid, bobUid, "Unrelated user must remain intact");
  assert.equal(bobRecord.email, "bob.keep@example.test");

  // Confirm deleting a non-existent UID fails cleanly with auth/user-not-found
  let missingUserRejected = false;
  try {
    await auth.deleteUser("emu_nonexistent_uid_999");
  } catch (err) {
    assert.equal(
      err?.code,
      "auth/user-not-found",
      "Deleting a non-existent UID must throw auth/user-not-found"
    );
    missingUserRejected = true;
  }
  assert.equal(missingUserRejected, true, "Non-existent UID delete check must execute");

  // Confirm client identity-deletion endpoint rejects missing and invalid tokens (permission/auth failure)
  const deleteEndpoint = `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:delete?key=fake-api-key`;
  const missingTokenRes = await fetch(deleteEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({})
  });
  const missingTokenBody = await missingTokenRes.json().catch(() => ({}));
  const missingTokenMsg = String(missingTokenBody?.error?.message || "");
  assert.equal(
    missingTokenRes.ok,
    false,
    "accounts:delete without idToken must be rejected by Auth Emulator"
  );
  assert.equal(missingTokenRes.status >= 400, true, "Expected HTTP 4xx/5xx for missing idToken");
  assert.match(
    missingTokenMsg,
    /MISSING_ID_TOKEN|INVALID_ID_TOKEN|ID_TOKEN/i,
    `Unexpected missing-token error message: ${missingTokenMsg}`
  );
  console.log(
    `[auth-emulator] Missing-token delete rejected as expected (HTTP ${missingTokenRes.status}, ${missingTokenMsg}).`
  );

  const invalidTokenRes = await fetch(deleteEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken: "invalid-emulator-token" })
  });
  const invalidTokenBody = await invalidTokenRes.json().catch(() => ({}));
  const invalidTokenMsg = String(invalidTokenBody?.error?.message || "");
  assert.equal(
    invalidTokenRes.ok,
    false,
    "accounts:delete with invalid idToken must be rejected by Auth Emulator"
  );
  assert.equal(invalidTokenRes.status >= 400, true, "Expected HTTP 4xx/5xx for invalid idToken");
  assert.match(
    invalidTokenMsg,
    /INVALID_ID_TOKEN|CREDENTIAL|TOKEN/i,
    `Unexpected invalid-token error message: ${invalidTokenMsg}`
  );
  console.log(
    `[auth-emulator] Invalid-token delete rejected as expected (HTTP ${invalidTokenRes.status}, ${invalidTokenMsg}).`
  );

  // Confirm unrelated user is STILL intact after rejected deletion attempts
  const bobAfter = await auth.getUser(bobUid);
  assert.equal(bobAfter.uid, bobUid, "Unrelated user must survive rejected deletion attempts");

  console.log(
    "Firebase Auth Emulator deletion tests passed: target deleted, repeat/missing UID handled, missing/invalid token deletes rejected, unrelated user preserved."
  );
} finally {
  try {
    await auth.deleteUser(bobUid);
  } catch (err) {
    if (err?.code !== "auth/user-not-found") {
      console.warn("[auth-emulator] Cleanup warning:", err?.code || err?.message);
    }
  }
  await deleteApp(app);
}
