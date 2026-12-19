/**
 * Unified Firebase Auth + Supabase Auth/Chat lifecycle coordinator.
 *
 * Security invariants:
 * - Never assumes Firebase UID equals Supabase UID (they are separate identity providers).
 * - Never assumes deleting a Firebase account deletes a Supabase Auth user or messages.
 * - Browser code uses ONLY the publishable/anon Supabase key; deleting a Supabase `auth.users`
 *   record requires a separate server-side endpoint / Edge Function with `service_role`.
 * - Reports partial failures honestly rather than silently claiming full sign-out or deletion.
 */

export interface StorageLike {
  length: number;
  key: (index: number) => string | null;
  removeItem: (key: string) => void;
}

export interface UnifiedSignOutDeps {
  signOutFirebase: () => Promise<void>;
  getSupabaseSessionUserId: () => Promise<string | null>;
  signOutSupabaseGlobal: () => Promise<void>;
  clearChatCaches?: () => void;
}

export interface UnifiedSignOutResult {
  ok: boolean;
  firebaseSignedOut: boolean;
  supabaseSessionWasActive: boolean;
  supabaseSignedOut: boolean;
  errors: Array<{ provider: "firebase" | "supabase"; message: string }>;
}

export interface SupabaseDeletionPrepDeps {
  getSupabaseSessionUserId: () => Promise<string | null>;
  signOutSupabaseGlobal: () => Promise<void>;
  clearChatCaches?: () => void;
}

export interface SupabaseDeletionPrepResult {
  ok: boolean;
  firebaseUid: string;
  supabaseUserId: string | null;
  supabaseSessionWasActive: boolean;
  supabaseRevoked: boolean;
  /**
   * True whenever a separate Supabase Chat session was detected during account deletion.
   * Client-side code cannot delete `auth.users` in Supabase without a server-side endpoint.
   */
  supabaseAccountDeletionPending: boolean;
  identitiesMatchWarning: boolean;
  error?: string;
}

const STATIC_CHAT_STORAGE_KEYS = [
  "7s_supa_auth",
  "chat_directory_v1",
  "chat_public_groups_v1"
];

export function clearChatBrowserCaches(storage?: StorageLike | null): void {
  const target =
    storage ??
    (typeof window !== "undefined" && window.localStorage ? window.localStorage : null);
  if (!target) return;

  for (const key of STATIC_CHAT_STORAGE_KEYS) {
    try {
      target.removeItem(key);
    } catch {
      // Ignore storage access errors in strict privacy mode
    }
  }

  try {
    const dynamicKeys: string[] = [];
    for (let i = 0; i < target.length; i++) {
      const k = target.key(i);
      if (!k) continue;
      if (
        k.startsWith("chat_conversations_v1_") ||
        k.startsWith("chat_messages_v1_") ||
        k.startsWith("7s_swr_chat_")
      ) {
        dynamicKeys.push(k);
      }
    }
    for (const k of dynamicKeys) {
      target.removeItem(k);
    }
  } catch {
    // Ignore enumeration errors
  }
}

function errorMessage(err: unknown): string {
  if (err instanceof Error && err.message.trim()) return err.message.trim();
  return String(err || "Unknown error");
}

export async function runUnifiedSignOut(
  deps: UnifiedSignOutDeps
): Promise<UnifiedSignOutResult> {
  const errors: Array<{ provider: "firebase" | "supabase"; message: string }> = [];
  let firebaseSignedOut = false;
  let supabaseSessionWasActive = false;
  let supabaseSignedOut = false;

  try {
    const supaUid = await deps.getSupabaseSessionUserId();
    supabaseSessionWasActive = Boolean(supaUid);
  } catch {
    // Proceed conservatively and still attempt remote Supabase sign-out
    supabaseSessionWasActive = true;
  }

  try {
    await deps.signOutFirebase();
    firebaseSignedOut = true;
  } catch (err) {
    errors.push({ provider: "firebase", message: errorMessage(err) });
  }

  if (supabaseSessionWasActive) {
    try {
      await deps.signOutSupabaseGlobal();
      supabaseSignedOut = true;
    } catch (err) {
      errors.push({ provider: "supabase", message: errorMessage(err) });
    }
  } else {
    supabaseSignedOut = true;
  }

  if (deps.clearChatCaches) {
    deps.clearChatCaches();
  } else {
    clearChatBrowserCaches();
  }

  return {
    ok: errors.length === 0,
    firebaseSignedOut,
    supabaseSessionWasActive,
    supabaseSignedOut,
    errors
  };
}

export async function revokeSupabaseBeforeAccountDeletion(
  firebaseUid: string,
  deps: SupabaseDeletionPrepDeps
): Promise<SupabaseDeletionPrepResult> {
  let supabaseUserId: string | null = null;
  try {
    supabaseUserId = await deps.getSupabaseSessionUserId();
  } catch (err) {
    return {
      ok: false,
      firebaseUid,
      supabaseUserId: null,
      supabaseSessionWasActive: true,
      supabaseRevoked: false,
      supabaseAccountDeletionPending: true,
      identitiesMatchWarning: false,
      error: errorMessage(err)
    };
  }

  if (!supabaseUserId) {
    if (deps.clearChatCaches) deps.clearChatCaches();
    else clearChatBrowserCaches();
    return {
      ok: true,
      firebaseUid,
      supabaseUserId: null,
      supabaseSessionWasActive: false,
      supabaseRevoked: true,
      supabaseAccountDeletionPending: false,
      identitiesMatchWarning: false
    };
  }

  const identitiesMatchWarning = supabaseUserId !== firebaseUid;
  try {
    await deps.signOutSupabaseGlobal();
  } catch (err) {
    return {
      ok: false,
      firebaseUid,
      supabaseUserId,
      supabaseSessionWasActive: true,
      supabaseRevoked: false,
      supabaseAccountDeletionPending: true,
      identitiesMatchWarning,
      error: errorMessage(err)
    };
  }

  if (deps.clearChatCaches) deps.clearChatCaches();
  else clearChatBrowserCaches();

  return {
    ok: true,
    firebaseUid,
    supabaseUserId,
    supabaseSessionWasActive: true,
    supabaseRevoked: true,
    supabaseAccountDeletionPending: true,
    identitiesMatchWarning
  };
}

export function formatSupabasePendingDeletionNotice(
  lang: "ar" | "en" | "fr"
): string {
  if (lang === "ar") {
    return "تم إنهاء جلسة الدردشة (Supabase) على جميع الأجهزة، لكن حذف حساب الدردشة ورسائله في Supabase يتطلب إجراءً منفصلاً من جهة الخادم ولا يتم تلقائياً عند حذف حساب Firebase.";
  }
  if (lang === "fr") {
    return "La session de chat (Supabase) a été révoquée sur tous les appareils, mais la suppression définitive du compte et des messages Supabase nécessite une action serveur séparée.";
  }
  return "Your Supabase chat session was revoked across devices, but permanently deleting your Supabase chat account and messages requires a separate server-side action and is not automatic when deleting Firebase.";
}
