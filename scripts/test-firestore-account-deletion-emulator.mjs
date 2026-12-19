import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch
} from "firebase/firestore";
import { deleteUserFirestoreDataFromDb } from "../src/research/firestoreService.ts";

const projectId = (process.env.FIREBASE_EMULATOR_PROJECT_ID || "demo-7salah-scholar").trim();
const rules = await readFile(new URL("../firestore.rules", import.meta.url), "utf8");

function asModularDb(compatOrModular) {
  return compatOrModular && compatOrModular._delegate ? compatOrModular._delegate : compatOrModular;
}

function parseLoopbackEmulatorHost(rawHost) {
  if (!rawHost) return null;
  const match = rawHost.match(/^(127\.0\.0\.1|localhost|\[::1\]):(\d+)$/i);
  if (!match) return null;
  const host = match[1];
  const port = Number(match[2]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host, port };
}

const emulatorHostEnv = (process.env.FIRESTORE_EMULATOR_HOST || "").trim();
const emulatorConfig = parseLoopbackEmulatorHost(emulatorHostEnv);
if (!emulatorConfig) {
  console.error(
    "BLOCKED: FIRESTORE_EMULATOR_HOST must be set to a loopback host (e.g. 127.0.0.1:8080). Refusing to touch any live Firestore project."
  );
  process.exit(1);
}

if (!projectId.startsWith("demo-")) {
  console.error(
    `BLOCKED: Refusing to run Firestore deletion test against non-demo projectId "${projectId}". Use a "demo-*" emulator project.`
  );
  process.exit(1);
}

console.log(
  `[firestore-emulator] Starting rules + account-deletion suite (project=${projectId}, host=${emulatorConfig.host}:${emulatorConfig.port})`
);

const testEnv = await initializeTestEnvironment({
  projectId,
  firestore: {
    rules,
    ...(emulatorConfig || {})
  }
});

const ownerId = "alice";
const otherId = "bob";
const deletionUid = "delete_me";

async function runStage(name, fn) {
  console.log(`[firestore-emulator] -> ${name}`);
  await fn();
  console.log(`[firestore-emulator] OK ${name}`);
}

try {
  await runStage("clearFirestore", async () => {
    await testEnv.clearFirestore();
  });

  await runStage("seed alice & bob", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = asModularDb(context.firestore());
      for (const uid of [ownerId, otherId]) {
        await setDoc(doc(db, "users", uid), {
          uid,
          email: `${uid}@example.test`,
          uiLang: "en",
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
      await setDoc(doc(db, "users", otherId, "briefs", "bob_brief"), {
        id: "bob_brief",
        userId: otherId,
        topic: "Bob private research",
        language: "en",
        timeWindow: "any",
        level: "student",
        brief: {},
        createdAt: new Date(),
        updatedAt: new Date()
      });
      await setDoc(doc(db, "waitlist", otherId), {
        userId: otherId,
        email: `${otherId}@example.test`,
        language: "en",
        priceChoice: "unanswered",
        createdAt: new Date(),
        updatedAt: new Date()
      });
    });
  });

  const unauthDb = asModularDb(testEnv.unauthenticatedContext().firestore());
  const aliceDb = asModularDb(
    testEnv.authenticatedContext(ownerId, { email_verified: true }).firestore()
  );
  const bobDb = asModularDb(
    testEnv.authenticatedContext(otherId, { email_verified: true }).firestore()
  );

  await runStage("owner isolation & schema validation", async () => {
    await assertFails(getDoc(doc(unauthDb, "users", ownerId)));
    await assertFails(getDocs(collection(unauthDb, "users", ownerId, "briefs")));
    await assertSucceeds(getDoc(doc(aliceDb, "users", ownerId)));
    await assertFails(getDoc(doc(aliceDb, "users", otherId)));
    await assertFails(getDoc(doc(bobDb, "users", ownerId)));

    const validBrief = {
      id: "valid_brief",
      userId: ownerId,
      topic: "Research methods",
      language: "en",
      timeWindow: "any",
      level: "student",
      brief: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await assertSucceeds(setDoc(doc(aliceDb, "users", ownerId, "briefs", "valid_brief"), validBrief));
    await assertFails(
      setDoc(doc(aliceDb, "users", ownerId, "briefs", "invalid_brief"), {
        ...validBrief,
        id: "invalid_brief",
        unexpectedClientField: "must be rejected"
      })
    );
    await assertSucceeds(
      getDocs(query(collection(aliceDb, "users", ownerId, "briefs"), where("userId", "==", ownerId)))
    );
    await assertFails(getDocs(collection(aliceDb, "users", otherId, "briefs")));
  });

  await runStage("seed delete_me with 205 briefs (legacy without userId), feedback, linkReports, waitlist", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = asModularDb(context.firestore());
      await setDoc(doc(db, "users", deletionUid), {
        uid: deletionUid,
        email: "delete-me@example.test",
        uiLang: "en",
        createdAt: new Date(),
        updatedAt: new Date()
      });
      await setDoc(doc(db, "waitlist", deletionUid), {
        userId: deletionUid,
        email: "delete-me@example.test",
        language: "en",
        priceChoice: "unanswered",
        createdAt: new Date(),
        updatedAt: new Date()
      });
      const briefs = writeBatch(db);
      for (let index = 0; index < 205; index += 1) {
        const id = `brief_${String(index).padStart(3, "0")}`;
        briefs.set(doc(db, "users", deletionUid, "briefs", id), {
          id,
          topic: "Legacy or current research record",
          language: "en",
          timeWindow: "any",
          level: "student",
          brief: {},
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
      await briefs.commit();

      const feedback = writeBatch(db);
      for (let index = 0; index < 2; index += 1) {
        const id = `feedback_${index}`;
        feedback.set(doc(db, "users", deletionUid, "feedback", id), {
          id,
          topic: "Legacy feedback",
          language: "en",
          rating: "helpful",
          createdAt: new Date()
        });
      }
      await feedback.commit();

      await setDoc(doc(db, "users", deletionUid, "linkReports", "legacy_report"), {
        id: "legacy_report",
        topic: "Legacy report",
        sourceUrl: "https://example.test/source",
        reason: "other",
        language: "en",
        createdAt: new Date()
      });
    });
  });

  const deletionDb = asModularDb(
    testEnv.authenticatedContext(deletionUid, { email_verified: true }).firestore()
  );

  await runStage("deleteUserFirestoreDataFromDb drains all records", async () => {
    await deleteUserFirestoreDataFromDb(deletionDb, deletionUid);

    const remainingBriefs = await getDocs(collection(deletionDb, "users", deletionUid, "briefs"));
    const remainingFeedback = await getDocs(collection(deletionDb, "users", deletionUid, "feedback"));
    const remainingReports = await getDocs(collection(deletionDb, "users", deletionUid, "linkReports"));
    const remainingWaitlist = await getDoc(doc(deletionDb, "waitlist", deletionUid));
    const remainingUser = await getDoc(doc(deletionDb, "users", deletionUid));

    assert.equal(remainingBriefs.size, 0, "All 205 briefs (including legacy docs without userId) must be deleted");
    assert.equal(remainingFeedback.size, 0, "All feedback records must be deleted");
    assert.equal(remainingReports.size, 0, "All link reports must be deleted");
    assert.equal(remainingWaitlist.exists(), false, "Waitlist entry must be deleted");
    assert.equal(remainingUser.exists(), false, "Parent user document must be deleted");
  });

  await runStage("idempotent retry leaves zero errors and preserves other users", async () => {
    await deleteUserFirestoreDataFromDb(deletionDb, deletionUid);

    const bobUser = await getDoc(doc(bobDb, "users", otherId));
    const bobBrief = await getDoc(doc(bobDb, "users", otherId, "briefs", "bob_brief"));
    const bobWaitlist = await getDoc(doc(bobDb, "waitlist", otherId));
    assert.equal(bobUser.exists(), true, "Other user's parent document must remain intact");
    assert.equal(bobBrief.exists(), true, "Other user's brief must remain intact");
    assert.equal(bobWaitlist.exists(), true, "Other user's waitlist entry must remain intact");
  });

  console.log(
    "Firestore Emulator tests passed: owner isolation, invalid-field rejection, 205-record pagination, legacy records, waitlist/parent cleanup, idempotent retry, and cross-user isolation."
  );
} finally {
  await testEnv.cleanup();
}
