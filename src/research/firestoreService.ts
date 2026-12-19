import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from "firebase/firestore";
import type { Firestore } from "firebase/firestore";
import type { User } from "firebase/auth";
import { getDb, handleFirestoreError, OperationType, withTimeout } from "../lib/firebase";
import {
  BriefLanguage,
  FeedbackRating,
  HistoryEntry,
  LinkReportReason,
  PriceChoice,
  ResearchBrief
} from "./types";

const FIRESTORE_TIMEOUT_MS = 8000;

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeId(raw: string, fallbackPrefix = "doc"): string {
  const cleaned = String(raw || "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

export async function ensureUserAccount(user: User, uiLang: BriefLanguage): Promise<void> {
  if (!user.uid || !user.email) return;
  const userPath = `users/${user.uid}`;
  try {
    const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
    const ref = doc(db, "users", user.uid);
    const snap = await withTimeout(getDoc(ref), FIRESTORE_TIMEOUT_MS, "Firestore ensureUserAccount");
    const email = user.email.trim().slice(0, 254);
    const displayName = (user.displayName || "").trim().slice(0, 120);
    if (!snap.exists()) {
      await withTimeout(
        setDoc(ref, {
          uid: user.uid,
          email,
          ...(displayName ? { displayName } : {}),
          uiLang,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }),
        FIRESTORE_TIMEOUT_MS,
        "Firestore createUser"
      );
    } else {
      const existing = snap.data();
      if (existing.uiLang !== uiLang || (displayName && existing.displayName !== displayName)) {
        await withTimeout(
          updateDoc(ref, {
            ...(displayName ? { displayName } : {}),
            uiLang,
            updatedAt: serverTimestamp()
          }),
          FIRESTORE_TIMEOUT_MS,
          "Firestore updateUser"
        );
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function loadUserBriefsFromFirestore(uid: string): Promise<HistoryEntry[]> {
  const path = `users/${uid}/briefs`;
  try {
    const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
    const q = query(
      collection(db, "users", uid, "briefs"),
      where("userId", "==", uid),
      orderBy("updatedAt", "desc"),
      limit(30)
    );
    const snap = await withTimeout(getDocs(q), FIRESTORE_TIMEOUT_MS, "Firestore loadUserBriefs");
    const items: HistoryEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (d && d.brief && typeof d.brief === "object") {
        items.push({
          brief: d.brief as ResearchBrief,
          levelCache: (d.levelCache || {}) as HistoryEntry["levelCache"],
          followUps: Array.isArray(d.followUps) ? d.followUps : [],
          studyPlan: d.studyPlan || null,
          completedStudySteps: Array.isArray(d.completedStudySteps)
            ? (d.completedStudySteps.filter((n: unknown) => Number.isInteger(n) && Number(n) > 0) as number[])
            : []
        });
      }
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserBriefToFirestore(uid: string, entry: HistoryEntry): Promise<void> {
  const briefId = sanitizeId(entry.brief.id, "brief");
  const docPath = `users/${uid}/briefs/${briefId}`;

  try {
    const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
    const ref = doc(db, "users", uid, "briefs", briefId);
    const snap = await withTimeout(getDoc(ref), FIRESTORE_TIMEOUT_MS, "Firestore getBrief");
    const cleanBrief = stripUndefined(entry.brief);
    const cleanLevelCache = stripUndefined(entry.levelCache || {});
    const cleanFollowUps = stripUndefined((entry.followUps || []).slice(-50));
    const cleanStudyPlan = entry.studyPlan ? stripUndefined(entry.studyPlan) : undefined;
    const cleanCompletedStudySteps = Array.from(
      new Set((entry.completedStudySteps || []).filter((n) => Number.isInteger(n) && n > 0))
    ).slice(0, 100);

    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        id: briefId,
        userId: uid,
        topic: String(entry.brief.topic || "").trim().slice(0, 400),
        language: entry.brief.language === "en" ? "en" : "ar",
        timeWindow: entry.brief.timeWindow || "any",
        level: entry.brief.level || "student",
        briefCreatedAt: String(entry.brief.createdAt || "").slice(0, 64),
        brief: cleanBrief,
        levelCache: cleanLevelCache,
        followUps: cleanFollowUps,
        completedStudySteps: cleanCompletedStudySteps,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      if (cleanStudyPlan) {
        payload.studyPlan = cleanStudyPlan;
      }
      await withTimeout(setDoc(ref, payload), FIRESTORE_TIMEOUT_MS, "Firestore saveBrief");
    } else {
      const updatePayload: Record<string, unknown> = {
        brief: cleanBrief,
        level: entry.brief.level || "student",
        levelCache: cleanLevelCache,
        followUps: cleanFollowUps,
        completedStudySteps: cleanCompletedStudySteps,
        updatedAt: serverTimestamp()
      };
      if (cleanStudyPlan) {
        updatePayload.studyPlan = cleanStudyPlan;
      }
      await withTimeout(updateDoc(ref, updatePayload), FIRESTORE_TIMEOUT_MS, "Firestore updateBrief");
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteUserBriefFromFirestore(uid: string, briefId: string): Promise<void> {
  const safeId = sanitizeId(briefId, "brief");
  const path = `users/${uid}/briefs/${safeId}`;
  try {
    const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
    await withTimeout(deleteDoc(doc(db, "users", uid, "briefs", safeId)), FIRESTORE_TIMEOUT_MS, "Firestore deleteBrief");
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllUserBriefsFromFirestore(uid: string): Promise<void> {
  const path = `users/${uid}/briefs`;
  try {
    const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
    const snap = await withTimeout(
      getDocs(query(collection(db, "users", uid, "briefs"), where("userId", "==", uid), limit(100))),
      FIRESTORE_TIMEOUT_MS,
      "Firestore listBriefsForClear"
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await withTimeout(batch.commit(), FIRESTORE_TIMEOUT_MS, "Firestore clearBriefs");
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getWaitlistEntryFromFirestore(
  uid: string
): Promise<{ joined: boolean; priceChoice?: PriceChoice } | null> {
  const path = `waitlist/${uid}`;
  try {
    const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
    const snap = await withTimeout(getDoc(doc(db, "waitlist", uid)), FIRESTORE_TIMEOUT_MS, "Firestore getWaitlist");
    if (!snap.exists()) return { joined: false };
    const data = snap.data();
    return {
      joined: true,
      priceChoice: (data.priceChoice || "unanswered") as PriceChoice
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveWaitlistEntryToFirestore(
  uid: string,
  email: string,
  language: BriefLanguage
): Promise<void> {
  const path = `waitlist/${uid}`;
  try {
    const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
    const ref = doc(db, "waitlist", uid);
    const existing = await withTimeout(getDoc(ref), FIRESTORE_TIMEOUT_MS, "Firestore checkWaitlist");
    if (existing.exists()) return;
    await withTimeout(
      setDoc(ref, {
        userId: uid,
        email: email.trim().toLowerCase().slice(0, 254),
        language,
        priceChoice: "unanswered",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }),
      FIRESTORE_TIMEOUT_MS,
      "Firestore saveWaitlist"
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateWaitlistPriceInFirestore(
  uid: string,
  language: BriefLanguage,
  priceChoice: PriceChoice
): Promise<void> {
  const path = `waitlist/${uid}`;
  try {
    const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
    const ref = doc(db, "waitlist", uid);
    await withTimeout(
      updateDoc(ref, {
        priceChoice,
        language,
        updatedAt: serverTimestamp()
      }),
      FIRESTORE_TIMEOUT_MS,
      "Firestore updateWaitlistPrice"
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveFeedbackToFirestore(
  uid: string,
  payload: { topic: string; language: BriefLanguage; rating: FeedbackRating; comment: string }
): Promise<void> {
  const feedbackId = `fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/feedback/${feedbackId}`;
  try {
    const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
    const comment = payload.comment.trim().slice(0, 280);
    await withTimeout(
      setDoc(doc(db, "users", uid, "feedback", feedbackId), {
        id: feedbackId,
        userId: uid,
        topic: payload.topic.trim().slice(0, 400),
        language: payload.language,
        rating: payload.rating,
        ...(comment ? { comment } : {}),
        createdAt: serverTimestamp()
      }),
      FIRESTORE_TIMEOUT_MS,
      "Firestore saveFeedback"
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveLinkReportToFirestore(
  uid: string,
  payload: {
    topic: string;
    sourceTitle: string;
    sourceUrl: string;
    reason: LinkReportReason;
    note: string;
    language: BriefLanguage;
  }
): Promise<void> {
  const reportId = `rpt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/linkReports/${reportId}`;
  try {
    const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
    const note = payload.note.trim().slice(0, 280);
    const sourceTitle = payload.sourceTitle.trim().slice(0, 300);
    await withTimeout(
      setDoc(doc(db, "users", uid, "linkReports", reportId), {
        id: reportId,
        userId: uid,
        topic: payload.topic.trim().slice(0, 400),
        ...(sourceTitle ? { sourceTitle } : {}),
        sourceUrl: payload.sourceUrl.trim().slice(0, 1000),
        reason: payload.reason,
        ...(note ? { note } : {}),
        language: payload.language,
        createdAt: serverTimestamp()
      }),
      FIRESTORE_TIMEOUT_MS,
      "Firestore saveLinkReport"
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export const USER_OWNED_FIRESTORE_SUBCOLLECTIONS = ["briefs", "feedback", "linkReports"] as const;

export async function deleteUserFirestoreDataFromDb(db: Firestore, uid: string): Promise<void> {
  for (const sub of USER_OWNED_FIRESTORE_SUBCOLLECTIONS) {
    const subPath = `users/${uid}/${sub}`;
    try {
      // Drain in bounded batches so accounts with more than 200 or legacy records (without userId) are fully deleted.
      while (true) {
        const snap = await withTimeout(
          getDocs(query(collection(db, "users", uid, sub), limit(200))),
          FIRESTORE_TIMEOUT_MS,
          `Firestore list ${sub}`
        );
        if (snap.empty) break;
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await withTimeout(batch.commit(), FIRESTORE_TIMEOUT_MS, `Firestore delete ${sub}`);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, subPath);
    }
  }

  try {
    const waitSnap = await withTimeout(getDoc(doc(db, "waitlist", uid)), FIRESTORE_TIMEOUT_MS, "Firestore checkWaitlistDelete");
    if (waitSnap.exists()) {
      await withTimeout(deleteDoc(doc(db, "waitlist", uid)), FIRESTORE_TIMEOUT_MS, "Firestore deleteWaitlist");
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `waitlist/${uid}`);
  }

  try {
    await withTimeout(deleteDoc(doc(db, "users", uid)), FIRESTORE_TIMEOUT_MS, "Firestore deleteUser");
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export async function deleteAllUserFirestoreData(uid: string): Promise<void> {
  const db = await withTimeout(getDb(), FIRESTORE_TIMEOUT_MS, "Firestore init");
  await deleteUserFirestoreDataFromDb(db, uid);
}
