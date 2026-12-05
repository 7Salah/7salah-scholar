import { initializeApp } from 'firebase/app';
import {
  deleteUser,
  getAuth,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
  type User
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };
import { isDisposableEmail, isValidEmailFormat, normalizeEmail } from './disposable-emails';

const app = initializeApp(firebaseConfig);
const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

const PENDING_EMAIL_KEY = '7salah_pending_email_signin';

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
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

async function testConnection() {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

let inMemoryIdToken: string | null = null;
let currentUser: User | null = null;
const listeners = new Set<(user: User | null) => void>();

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (user) {
    try {
      inMemoryIdToken = await user.getIdToken();
    } catch {
      inMemoryIdToken = null;
    }
  } else {
    inMemoryIdToken = null;
  }
  listeners.forEach((cb) => {
    try {
      cb(user);
    } catch {}
  });
});

export async function signInWithGoogle(): Promise<User | null> {
  const result = await signInWithPopup(auth, googleAuthProvider);
  currentUser = result.user;
  inMemoryIdToken = await result.user.getIdToken();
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

  const redirectUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://localhost:3000/';

  await sendSignInLinkToEmail(auth, email, {
    url: redirectUrl,
    handleCodeInApp: true
  });

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PENDING_EMAIL_KEY, email);
    } catch {}
  }
}

export function isEmailLinkCallbackInUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return isSignInWithEmailLink(auth, window.location.href);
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
  const result = await signInWithEmailLink(auth, email, window.location.href);
  currentUser = result.user;
  inMemoryIdToken = await result.user.getIdToken();
  try {
    window.localStorage.removeItem(PENDING_EMAIL_KEY);
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    window.history.replaceState({}, document.title, cleanUrl);
  } catch {}
  return result.user;
}

export async function deleteCurrentAuthUser(): Promise<void> {
  const user = auth.currentUser || currentUser;
  if (!user) return;
  await deleteUser(user);
  inMemoryIdToken = null;
  currentUser = null;
}

export async function signOutScholar(): Promise<void> {
  inMemoryIdToken = null;
  currentUser = null;
  await signOut(auth);
}

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  const user = auth.currentUser || currentUser;
  if (!user) {
    inMemoryIdToken = null;
    return null;
  }
  try {
    inMemoryIdToken = await user.getIdToken(forceRefresh);
    return inMemoryIdToken;
  } catch {
    return inMemoryIdToken;
  }
}

export const ScholarAuth = {
  getUser: () => auth.currentUser || currentUser,
  getToken: () => inMemoryIdToken,
  getFreshIdToken,
  signInWithGoogle,
  sendEmailSignInLink,
  isEmailLinkCallbackInUrl,
  getPendingEmailForLink,
  completeEmailLinkSignIn,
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
