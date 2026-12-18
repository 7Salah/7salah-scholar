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

const projectId = "demo-7salah-scholar";
const rules = await readFile(new URL("../firestore.rules", import.meta.url), "utf8");
const testEnv = await initializeTestEnvironment({
  projectId,
  firestore: { rules }
});

const ownerId = "alice";
const otherId = "bob";

try {
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const uid of [ownerId, otherId]) {
      await setDoc(doc(db, "users", uid), {
        uid,
        email: `${uid}@example.test`,
        uiLang: "en",
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }
  });

  const aliceDb = testEnv.authenticatedContext(ownerId, { email_verified: true }).firestore();
  const bobDb = testEnv.authenticatedContext(otherId, { email_verified: true }).firestore();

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

  await assertFails(setDoc(doc(aliceDb, "users", ownerId, "briefs", "invalid_brief"), {
    ...validBrief,
    id: "invalid_brief",
    unexpectedClientField: "must be rejected"
  }));

  await assertSucceeds(getDocs(query(
    collection(aliceDb, "users", ownerId, "briefs"),
    where("userId", "==", ownerId)
  )));
  await assertFails(getDocs(collection(aliceDb, "users", otherId, "briefs")));

  const deletionUid = "delete_me";
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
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
      const data = {
        id,
        topic: "Legacy or current research record",
        language: "en",
        timeWindow: "any",
        level: "student",
        brief: {},
        createdAt: new Date(),
        updatedAt: new Date()
      };
      // Deliberately omit userId: the owning parent path is the ownership boundary.
      briefs.set(doc(db, "users", deletionUid, "briefs", id), data);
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

  const deletionDb = testEnv.authenticatedContext(deletionUid, { email_verified: true }).firestore();
  await deleteUserFirestoreDataFromDb(deletionDb, deletionUid);

  const remainingBriefs = await getDocs(collection(deletionDb, "users", deletionUid, "briefs"));
  const remainingFeedback = await getDocs(collection(deletionDb, "users", deletionUid, "feedback"));
  const remainingReports = await getDocs(collection(deletionDb, "users", deletionUid, "linkReports"));
  const remainingWaitlist = await getDoc(doc(deletionDb, "waitlist", deletionUid));
  const remainingUser = await getDoc(doc(deletionDb, "users", deletionUid));

  assert.equal(remainingBriefs.size, 0, "All 205 briefs, including legacy records without userId, must be deleted");
  assert.equal(remainingFeedback.size, 0, "All feedback records must be deleted");
  assert.equal(remainingReports.size, 0, "All link reports must be deleted");
  assert.equal(remainingWaitlist.exists(), false, "Waitlist entry must be deleted");
  assert.equal(remainingUser.exists(), false, "Parent user document must be deleted");

  console.log("Firestore Emulator tests passed: owner isolation, invalid-field rejection, 205-record pagination, legacy records, waitlist and parent cleanup.");
} finally {
  await testEnv.cleanup();
}
