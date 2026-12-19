/**
 * Browser-safe and Node-testable staged account deletion orchestrator.
 *
 * Strict execution order:
 *   1. firestore  - Owner-scoped Firestore data (briefs, feedback, linkReports, waitlist, users/{uid})
 *   2. server     - Backend PostgreSQL identity + institution membership + analytics cleanup
 *   3. local      - Browser localStorage keys scoped to this account (current device only)
 *   4. auth       - Firebase Authentication identity deletion (client SDK; requires recent login)
 *
 * Guarantees:
 *   - Stops immediately at the first failing stage.
 *   - Never swallows errors and never reports ok: true unless every stage completed.
 *   - Safe to retry idempotently after a partial failure or reauthentication.
 *   - Zero Node built-in imports so Vite bundles it cleanly.
 */

export type AccountDeletionStage = "firestore" | "server" | "supabase" | "local" | "auth";

export const ACCOUNT_DELETION_STAGE_ORDER: readonly AccountDeletionStage[] = [
  "firestore",
  "server",
  "supabase",
  "local",
  "auth"
] as const;

export interface SupabaseRevocationOutcome {
  ok: boolean;
  supabaseUserId: string | null;
  supabaseAccountDeletionPending: boolean;
  error?: string;
}

export interface AccountDeletionDependencies {
  deleteFirestore: (uid: string) => Promise<void>;
  deleteServer: () => Promise<void>;
  revokeSupabaseSession?: (uid: string) => Promise<SupabaseRevocationOutcome>;
  clearLocal: (uid: string) => Promise<void> | void;
  deleteAuth: () => Promise<void>;
}

export interface AccountDeletionResult {
  ok: boolean;
  completedStages: AccountDeletionStage[];
  failedStage?: AccountDeletionStage;
  code?: string;
  message?: string;
  requiresReauth: boolean;
  retryable: boolean;
  supabaseAccountDeletionPending?: boolean;
  supabaseUserId?: string | null;
}

export function extractDeletionErrorCode(err: unknown): string {
  if (!err || typeof err !== "object") return "UNKNOWN_ERROR";
  const rec = err as { code?: unknown; message?: unknown };
  if (typeof rec.code === "string" && rec.code.trim()) {
    return rec.code.trim();
  }
  const msg = typeof rec.message === "string" ? rec.message : "";
  if (/auth\/requires-recent-login/i.test(msg)) return "auth/requires-recent-login";
  if (/ACCOUNT_DELETION_RETRY/i.test(msg)) return "ACCOUNT_DELETION_RETRY";
  if (/permission[-_ ]denied|PERMISSION_DENIED/i.test(msg)) return "permission-denied";
  if (/AUTH_REQUIRED|UNAUTHORIZED/i.test(msg)) return "UNAUTHORIZED";
  if (/timed out/i.test(msg)) return "TIMEOUT";
  return "UNKNOWN_ERROR";
}

export function extractDeletionErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message.trim()) return err.message.trim();
  if (typeof err === "string" && err.trim()) return err.trim();
  return "Unexpected error during account deletion.";
}

export function isRequiresRecentLoginError(err: unknown): boolean {
  return extractDeletionErrorCode(err) === "auth/requires-recent-login";
}

export function clearBrowserAccountStorage(uid: string): void {
  if (typeof window === "undefined") return;
  const keys = new Set<string>([
    "7s_prof",
    "7s_peer_id",
    "7s_decks",
    "7s_supa_auth",
    "7salah_pending_email_signin",
    "7s_research_history_v1"
  ]);
  if (uid) {
    keys.add(`7s_profile_v2_${uid}`);
    keys.add(`7s_saved_posts_v1_${uid}`);
  }
  for (const key of keys) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage access errors (e.g., strict private browsing)
    }
  }
}

export async function runStagedAccountDeletion(
  uid: string,
  deps: AccountDeletionDependencies
): Promise<AccountDeletionResult> {
  if (!uid || typeof uid !== "string") {
    return {
      ok: false,
      completedStages: [],
      failedStage: "auth",
      code: "MISSING_UID",
      message: "Authenticated user ID is required to delete the account.",
      requiresReauth: false,
      retryable: false
    };
  }

  const completedStages: AccountDeletionStage[] = [];
  let supabaseAccountDeletionPending = false;
  let supabaseUserId: string | null = null;

  const steps: Array<{ stage: AccountDeletionStage; run: () => Promise<void> | void }> = [
    { stage: "firestore", run: () => deps.deleteFirestore(uid) },
    { stage: "server", run: () => deps.deleteServer() },
    ...(deps.revokeSupabaseSession
      ? [
          {
            stage: "supabase" as AccountDeletionStage,
            run: async () => {
              const res = await deps.revokeSupabaseSession!(uid);
              supabaseUserId = res.supabaseUserId;
              supabaseAccountDeletionPending = Boolean(res.supabaseAccountDeletionPending);
              if (!res.ok) {
                throw new Error(res.error || "SUPABASE_SESSION_REVOKE_FAILED");
              }
            }
          }
        ]
      : []),
    { stage: "local", run: () => deps.clearLocal(uid) },
    { stage: "auth", run: () => deps.deleteAuth() }
  ];

  for (const step of steps) {
    try {
      await step.run();
      completedStages.push(step.stage);
    } catch (err) {
      const code = extractDeletionErrorCode(err);
      const message = extractDeletionErrorMessage(err);
      const requiresReauth = step.stage === "auth" && code === "auth/requires-recent-login";
      return {
        ok: false,
        completedStages,
        failedStage: step.stage,
        code,
        message,
        requiresReauth,
        retryable: code !== "MISSING_UID",
        ...(supabaseAccountDeletionPending ? { supabaseAccountDeletionPending, supabaseUserId } : {})
      };
    }
  }

  return {
    ok: true,
    completedStages,
    requiresReauth: false,
    retryable: false,
    ...(supabaseAccountDeletionPending ? { supabaseAccountDeletionPending, supabaseUserId } : {})
  };
}

export function formatDeletionStageError(
  result: AccountDeletionResult,
  lang: "ar" | "en" | "fr"
): string {
  if (result.requiresReauth) {
    if (lang === "ar") {
      return "تتطلب هذه العملية إعادة التحقق من هويتك قبل حذف الحساب نهائياً. أعد تسجيل الدخول ثم اضغط إعادة المحاولة.";
    }
    if (lang === "fr") {
      return "Pour votre sécurité, veuillez vous réauthentifier avant de supprimer définitivement le compte, puis réessayer.";
    }
    return "For your security, please reauthenticate before deleting your account permanently, then retry.";
  }

  const stageLabel: Record<AccountDeletionStage, Record<"ar" | "en" | "fr", string>> = {
    firestore: {
      ar: "بيانات السحابة (Firestore)",
      en: "cloud data (Firestore)",
      fr: "données cloud (Firestore)"
    },
    server: {
      ar: "بيانات الخادم (PostgreSQL/التحليلات)",
      en: "server data (PostgreSQL/analytics)",
      fr: "données serveur (PostgreSQL/analytiques)"
    },
    supabase: {
      ar: "إنهاء جلسة الدردشة (Supabase)",
      en: "chat session revocation (Supabase)",
      fr: "révocation de la session de chat (Supabase)"
    },
    local: {
      ar: "البيانات المحلية في هذا المتصفح",
      en: "local browser data",
      fr: "données locales du navigateur"
    },
    auth: {
      ar: "هوية الحساب (Firebase Authentication)",
      en: "account identity (Firebase Authentication)",
      fr: "identité du compte (Firebase Authentication)"
    }
  };

  const label = result.failedStage ? stageLabel[result.failedStage][lang] : stageLabel.server[lang];
  const codeSuffix = result.code ? ` [${result.code}]` : "";

  if (lang === "ar") {
    return `لم يكتمل حذف الحساب — توقف عند مرحلة حذف ${label}${codeSuffix}. لم يتم عرض نجاح وهمي؛ يمكنك إعادة المحاولة بأمان.`;
  }
  if (lang === "fr") {
    return `La suppression du compte est incomplète — arrêt à l'étape ${label}${codeSuffix}. Vous pouvez réessayer en toute sécurité.`;
  }
  return `Account deletion did not finish — stopped while removing ${label}${codeSuffix}. You can safely retry.`;
}
