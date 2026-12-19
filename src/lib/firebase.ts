import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  deleteUser,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendSignInLinkToEmail,
  setPersistence,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
  type Auth,
  type User
} from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };
import { isDisposableEmail, isValidEmailFormat, normalizeEmail } from './disposable-emails';

const PENDING_EMAIL_KEY = '7salah_pending_email_signin';
const STARTUP_TIMEOUT_MS = 8000;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;
let dbInstance: Firestore | null = null;
let dbPromise: Promise<Firestore> | null = null;
let authListenerInitialized = false;
let firestoreConnectionTested = false;

let inMemoryIdToken: string | null = null;
let currentUser: User | null = null;
const listeners = new Set<(user: User | null) => void>();

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const rec = err as { name?: unknown; code?: unknown; message?: unknown };
  const name = String(rec.name || '');
  const code = String(rec.code || '');
  const msg = String(rec.message || '');
  return (
    name === 'AbortError' ||
    code === 'ABORT_ERR' ||
    /abort|signal is aborted|transaction was aborted/i.test(msg)
  );
}

export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (val) => {
        if (timer) clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        if (timer) clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function ensureApp(): FirebaseApp {
  if (!appInstance) {
    appInstance = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  }
  return appInstance;
}

function ensureAuth(): Auth {
  if (!authInstance) {
    const app = ensureApp();
    authInstance = getAuth(app);
    googleProviderInstance = new GoogleAuthProvider();
    void setPersistence(authInstance, browserLocalPersistence).catch(() => {});
  }
  return authInstance;
}

export function getCurrentFirebaseUser(): User | null {
  return authInstance?.currentUser || currentUser;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const activeUser = getCurrentFirebaseUser();
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: activeUser?.uid,
      email: activeUser?.email,
      emailVerified: activeUser?.emailVerified,
      isAnonymous: activeUser?.isAnonymous,
      tenantId: activeUser?.tenantId,
      providerInfo:
        activeUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function getDb(): Promise<Firestore> {
  if (dbInstance) return dbInstance;
  if (!dbPromise) {
    dbPromise = (async () => {
      const { doc, getDocFromServer, getFirestore } = await import('firebase/firestore');
      const app = ensureApp();
      const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
      const firestore = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
      dbInstance = firestore;

      if (!firestoreConnectionTested && typeof window !== 'undefined') {
        firestoreConnectionTested = true;
        void withTimeout(
          getDocFromServer(doc(firestore, 'test', 'connection')),
          STARTUP_TIMEOUT_MS,
          'Firestore testConnection'
        ).catch((error) => {
          if (isAbortError(error)) return;
          if (error instanceof Error && error.message.includes('the client is offline')) {
            console.error('Please check your Firebase configuration.');
          }
        });
      }
      return firestore;
    })().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

function attachAuthListener(): void {
  if (authListenerInitialized || typeof window === 'undefined') return;
  authListenerInitialized = true;

  try {
    console.info('[7Salah Startup] 4/6 Initializing Firebase Auth in background...');
    const auth = ensureAuth();
    if (typeof (auth as unknown as { authStateReady?: () => Promise<void> }).authStateReady === 'function') {
      void (auth as unknown as { authStateReady: () => Promise<void> }).authStateReady().catch((err) => {
        if (isAbortError(err)) return;
        console.warn('[7Salah Startup] Firebase authStateReady skipped, staying in guest mode:', err);
      });
    }
    let firstEventLogged = false;

    onAuthStateChanged(
      auth,
      async (user) => {
        currentUser = user;
        if (user) {
          try {
            inMemoryIdToken = await withTimeout(
              user.getIdToken(),
              STARTUP_TIMEOUT_MS,
              'Firebase getIdToken'
            );
          } catch {
            inMemoryIdToken = null;
          }
        } else {
          inMemoryIdToken = null;
        }
        if (!firstEventLogged) {
          firstEventLogged = true;
          console.info(
            `[7Salah Startup] 5/6 Auth state resolved in background: ${user ? 'signed-in' : 'guest'}`
          );
        }
        listeners.forEach((cb) => {
          try {
            void Promise.resolve(cb(user)).catch((err) => {
              if (isAbortError(err)) return;
              console.warn('[7Salah Startup] Auth listener error ignored:', err);
            });
          } catch {}
        });
      },
      (err) => {
        if (!isAbortError(err)) {
          console.warn('[7Salah Startup] Firebase auth listener error, staying in guest mode:', err);
        }
        listeners.forEach((cb) => {
          try {
            void Promise.resolve(cb(null)).catch(() => {});
          } catch {}
        });
      }
    );
  } catch (err) {
    if (!isAbortError(err)) {
      console.warn('[7Salah Startup] Firebase Auth init failed, staying in guest mode:', err);
    }
    listeners.forEach((cb) => {
      try {
        void Promise.resolve(cb(null)).catch(() => {});
      } catch {}
    });
  }
}

export function initFirebaseAuthBackground(): void {
  attachAuthListener();
}

export async function signInWithGoogle(): Promise<User | null> {
  attachAuthListener();
  const auth = ensureAuth();
  const provider = googleProviderInstance || new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  currentUser = result.user;
  inMemoryIdToken = await withTimeout(
    result.user.getIdToken(),
    STARTUP_TIMEOUT_MS,
    'Firebase getIdToken'
  );
  return result.user;
}

export async function sendEmailSignInLink(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmailFormat(email)) {
    throw new Error('INVALID_EMAIL');
  }
  if (isDisposableEmail(email)) {
    throw new Error('DISPOSABLE_EMAIL');
  }

  attachAuthListener();
  const auth = ensureAuth();
  const redirectUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://localhost:3000/';

  await withTimeout(
    sendSignInLinkToEmail(auth, email, {
      url: redirectUrl,
      handleCodeInApp: true
    }),
    STARTUP_TIMEOUT_MS,
    'sendSignInLinkToEmail'
  );

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PENDING_EMAIL_KEY, email);
    } catch {}
  }
}

export function isEmailLinkCallbackInUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const href = window.location.href;
    if (!href.includes('oobCode=') && !href.includes('mode=signIn')) {
      return false;
    }
    const auth = ensureAuth();
    return isSignInWithEmailLink(auth, href);
  } catch {
    return false;
  }
}

export function getPendingEmailForLink(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(PENDING_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

export async function completeEmailLinkSignIn(rawEmail: string): Promise<User> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmailFormat(email)) {
    throw new Error('INVALID_EMAIL');
  }
  if (isDisposableEmail(email)) {
    throw new Error('DISPOSABLE_EMAIL');
  }
  attachAuthListener();
  const auth = ensureAuth();
  const result = await withTimeout(
    signInWithEmailLink(auth, email, window.location.href),
    STARTUP_TIMEOUT_MS,
    'signInWithEmailLink'
  );
  currentUser = result.user;
  inMemoryIdToken = await withTimeout(
    result.user.getIdToken(),
    STARTUP_TIMEOUT_MS,
    'Firebase getIdToken'
  );
  try {
    window.localStorage.removeItem(PENDING_EMAIL_KEY);
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    window.history.replaceState({}, document.title, cleanUrl);
  } catch {}
  return result.user;
}

export function getCurrentUserProviderIds(): string[] {
  const user = getCurrentFirebaseUser();
  if (!user || !Array.isArray(user.providerData)) return [];
  return Array.from(
    new Set(user.providerData.map((p) => String(p?.providerId || '')).filter(Boolean))
  );
}

export async function reauthenticateCurrentUserWithGoogle(): Promise<User> {
  attachAuthListener();
  const auth = ensureAuth();
  const user = auth.currentUser || currentUser;
  if (!user) {
    throw new Error('AUTH_REQUIRED');
  }
  const provider = googleProviderInstance || new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await reauthenticateWithPopup(user, provider);
  currentUser = result.user;
  inMemoryIdToken = await withTimeout(
    result.user.getIdToken(true),
    STARTUP_TIMEOUT_MS,
    'Firebase refreshIdToken'
  );
  return result.user;
}

export async function reauthenticateCurrentUserWithEmailLink(
  rawEmail: string,
  linkUrl?: string
): Promise<User> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmailFormat(email)) {
    throw new Error('INVALID_EMAIL');
  }
  const user = getCurrentFirebaseUser();
  if (!user) {
    throw new Error('AUTH_REQUIRED');
  }
  const href =
    linkUrl || (typeof window !== 'undefined' ? window.location.href : '');
  if (!href) {
    throw new Error('MISSING_EMAIL_LINK');
  }
  const credential = EmailAuthProvider.credentialWithLink(email, href);
  const result = await withTimeout(
    reauthenticateWithCredential(user, credential),
    STARTUP_TIMEOUT_MS,
    'reauthenticateWithCredential'
  );
  currentUser = result.user;
  inMemoryIdToken = await withTimeout(
    result.user.getIdToken(true),
    STARTUP_TIMEOUT_MS,
    'Firebase refreshIdToken'
  );
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(PENDING_EMAIL_KEY);
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, document.title, cleanUrl);
    } catch {}
  }
  return result.user;
}

export async function deleteCurrentAuthUser(): Promise<void> {
  const user = getCurrentFirebaseUser();
  if (!user) {
    throw new Error('AUTH_REQUIRED');
  }
  await deleteUser(user);
  inMemoryIdToken = null;
  currentUser = null;
}

export async function signOutScholar(): Promise<void> {
  inMemoryIdToken = null;
  currentUser = null;
  const errors: unknown[] = [];

  if (authInstance) {
    try {
      await signOut(authInstance);
    } catch (err) {
      errors.push(err);
    }
  }

  // Always revoke any active Supabase Chat session and clear cached conversations on sign-out.
  try {
    const { runUnifiedSignOut } = await import("./unifiedAuthLifecycle");
    const chatMod = await import("./supabaseChat");
    const unified = await runUnifiedSignOut({
      signOutFirebase: async () => {},
      getSupabaseSessionUserId: async () => (await chatMod.getCurrentChatSessionUser())?.id ?? null,
      signOutSupabaseGlobal: () => chatMod.signOutChatSessionGlobal()
    });
    if (!unified.ok && unified.errors.length > 0) {
      console.warn("[auth] Partial sign-out warning:", unified.errors);
    }
  } catch (err) {
    console.warn("[auth] Supabase chat sign-out check failed:", err);
  }

  if (errors.length > 0) {
    throw errors[0];
  }
}

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  const user = getCurrentFirebaseUser();
  if (!user) {
    inMemoryIdToken = null;
    return null;
  }
  try {
    inMemoryIdToken = await withTimeout(
      user.getIdToken(forceRefresh),
      STARTUP_TIMEOUT_MS,
      'getFreshIdToken'
    );
    return inMemoryIdToken;
  } catch {
    return inMemoryIdToken;
  }
}

export const ScholarAuth = {
  initBackground: initFirebaseAuthBackground,
  getUser: getCurrentFirebaseUser,
  getToken: () => inMemoryIdToken,
  getFreshIdToken,
  signInWithGoogle,
  sendEmailSignInLink,
  isEmailLinkCallbackInUrl,
  getPendingEmailForLink,
  completeEmailLinkSignIn,
  getCurrentUserProviderIds,
  reauthenticateCurrentUserWithGoogle,
  reauthenticateCurrentUserWithEmailLink,
  deleteCurrentAuthUser,
  signOut: signOutScholar,
  onChange: (cb: (user: User | null) => void) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }
};

declare global {
  interface Window {
    ScholarAuth?: typeof ScholarAuth;
  }
}

if (typeof window !== 'undefined') {
  window.ScholarAuth = ScholarAuth;
}
