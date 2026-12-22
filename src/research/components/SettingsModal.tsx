import React, { useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  Shield,
  Sun,
  Trash2,
  X
} from "lucide-react";
import {
  clearBrowserAccountStorage,
  formatDeletionStageError,
  runStagedAccountDeletion,
  type AccountDeletionResult
} from "../../lib/accountDeletionFlow";
import {
  deleteCurrentAuthUser,
  getCurrentUserProviderIds,
  reauthenticateCurrentUserWithGoogle,
  sendEmailSignInLink,
  signOutScholar
} from "../../lib/firebase";
import type { AppLanguage } from "../../lib/languageStore";
import { deleteServerAccountData } from "../api";
import { deleteAllUserFirestoreData } from "../firestoreService";
import { getStrings } from "../i18n";
import { clearAllHistory } from "../quality";
import { BriefLanguage, QuotaStatus } from "../types";

interface SettingsModalProps {
  open: boolean;
  uiLang: BriefLanguage;
  appLang: AppLanguage;
  darkMode: boolean;
  user: User | null;
  quota: QuotaStatus | null;
  onClose: () => void;
  onChangeLang: (lang: AppLanguage) => void;
  onToggleDarkMode: (nextDark?: boolean) => void;
  onOpenAuth: () => void;
  onOpenProfile?: () => void;
  onOpenPremium: () => void;
  onAccountDeleted: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  uiLang,
  appLang,
  darkMode,
  user,
  quota,
  onClose,
  onChangeLang,
  onToggleDarkMode,
  onOpenAuth,
  onOpenProfile,
  onOpenPremium,
  onAccountDeleted
}) => {
  const t = getStrings(uiLang);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [deletedOk, setDeletedOk] = useState(false);
  const [deleteResult, setDeleteResult] = useState<AccountDeletionResult | null>(null);
  const [reauthNote, setReauthNote] = useState("");

  if (!open) return null;

  const settingsHeading =
    appLang === "ar"
      ? "الإعدادات واللغة والمظهر"
      : appLang === "fr"
        ? "Paramètres, langue et thème"
        : "Settings, Language & Appearance";
  const langSectionLabel =
    appLang === "ar" ? "لغة الواجهة" : appLang === "fr" ? "Langue de l'application" : "App Language";
  const themeSectionLabel =
    appLang === "ar" ? "المظهر" : appLang === "fr" ? "Apparence" : "Appearance";
  const lightOptionLabel =
    appLang === "ar" ? "الوضع الفاتح" : appLang === "fr" ? "Mode clair" : "Light mode";
  const darkOptionLabel =
    appLang === "ar" ? "الوضع الداكن" : appLang === "fr" ? "Mode sombre" : "Dark mode";
  const guestAccountText =
    appLang === "ar"
      ? "تصفح بوضع الضيف — سجّل دخولك لحفظ أبحاثك ومزامنة حسابك."
      : appLang === "fr"
        ? "Mode invité — connectez-vous pour synchroniser vos recherches."
        : "Guest mode — sign in to sync your research library across devices.";

  const handleSignOut = async () => {
    try {
      await signOutScholar();
    } catch {
      // ignore sign-out transport errors
    } finally {
      onClose();
    }
  };

  const providerIds = user ? getCurrentUserProviderIds() : [];
  const hasGoogleProvider = providerIds.includes("google.com");

  const handleDeleteAccount = async () => {
    if (!user || deleting) return;
    setDeleting(true);
    setError("");
    setDeleteResult(null);
    setReauthNote("");
    try {
      const result = await runStagedAccountDeletion(user.uid, {
        deleteFirestore: async (uid) => {
          await deleteAllUserFirestoreData(uid);
        },
        deleteServer: async () => {
          await deleteServerAccountData(uiLang);
        },
        revokeSupabaseSession: async (uid) => {
          const [{ revokeSupabaseBeforeAccountDeletion }, chatMod] = await Promise.all([
            import("../../lib/unifiedAuthLifecycle"),
            import("../../lib/supabaseChat")
          ]);
          return revokeSupabaseBeforeAccountDeletion(uid, {
            getSupabaseSessionUserId: async () => (await chatMod.getCurrentChatSessionUser())?.id ?? null,
            signOutSupabaseGlobal: () => chatMod.signOutChatSessionGlobal()
          });
        },
        clearLocal: (uid) => {
          clearAllHistory();
          clearBrowserAccountStorage(uid);
        },
        deleteAuth: async () => {
          await deleteCurrentAuthUser();
        }
      });

      if (!result.ok) {
        setDeleteResult(result);
        setError(formatDeletionStageError(result, appLang));
        return;
      }

      setDeletedOk(true);
      onAccountDeleted();
      if (result.supabaseAccountDeletionPending) {
        const { formatSupabasePendingDeletionNotice } = await import("../../lib/unifiedAuthLifecycle");
        setError(formatSupabasePendingDeletionNotice(appLang));
      }
      setTimeout(() => {
        setConfirmDelete(false);
        setDeletedOk(false);
        setDeleteResult(null);
        onClose();
      }, result.supabaseAccountDeletionPending ? 4000 : 1000);
    } finally {
      setDeleting(false);
    }
  };

  const handleReauthGoogle = async () => {
    if (!user || deleting) return;
    setDeleting(true);
    setReauthNote("");
    try {
      await reauthenticateCurrentUserWithGoogle();
      setReauthNote(
        appLang === "ar"
          ? "تم تأكيد هويتك بنجاح. اضغط الآن لإكمال حذف الحساب."
          : appLang === "fr"
            ? "Identité confirmée. Cliquez maintenant pour terminer la suppression."
            : "Identity verified. Click retry to finish deleting your account."
      );
    } catch (err) {
      setReauthNote(err instanceof Error ? err.message : t.genericError);
    } finally {
      setDeleting(false);
    }
  };

  const handleSendReauthEmailLink = async () => {
    if (!user?.email || deleting) return;
    setDeleting(true);
    setReauthNote("");
    try {
      await sendEmailSignInLink(user.email);
      setReauthNote(
        appLang === "ar"
          ? "أُرسل رابط تحقق إلى بريدك الإلكتروني. افتحه ثم أعد المحاولة."
          : appLang === "fr"
            ? "Lien de vérification envoyé à votre e-mail. Ouvrez-le puis réessayez."
            : "Verification link sent to your email. Open it and retry."
      );
    } catch (err) {
      setReauthNote(err instanceof Error ? err.message : t.genericError);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={settingsHeading}
      dir={appLang === "ar" ? "rtl" : "ltr"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
    >
      <div className="research-card w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label={t.closePlayer}
          className="absolute top-4 end-4 min-h-[36px] min-w-[36px] rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <h2 className="text-lg font-extrabold text-[var(--text-primary)] pe-10">
          {settingsHeading}
        </h2>

        {/* Language Selector */}
        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
            <Globe className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            <span>{langSectionLabel}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "ar", label: "العربية" },
                { id: "en", label: "English" },
                { id: "fr", label: "Français" }
              ] as const
            ).map((opt) => {
              const active = appLang === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeLang(opt.id)}
                  className={`min-h-[38px] px-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--gold)] bg-[var(--tag-bg)] text-[var(--gold-text)] shadow-xs"
                      : "border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Appearance / Theme Selector */}
        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
            {darkMode ? (
              <Moon className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-[var(--gold-dark)]" />
            )}
            <span>{themeSectionLabel}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onToggleDarkMode(false)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-extrabold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                !darkMode
                  ? "border-[var(--gold)] bg-[var(--tag-bg)] text-[var(--gold-text)] shadow-xs"
                  : "border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>{lightOptionLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleDarkMode(true)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-extrabold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                darkMode
                  ? "border-[var(--gold)] bg-[var(--tag-bg)] text-[var(--gold-text)] shadow-xs"
                  : "border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>{darkOptionLabel}</span>
            </button>
          </div>
        </div>

        {/* Account Section */}
        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            {t.settingsAccountSection}
          </p>
          {user ? (
            <p className="text-sm font-bold text-[var(--text-primary)] break-all" dir="ltr">
              {user.email}
            </p>
          ) : (
            <p className="text-xs text-[var(--text-primary)] leading-relaxed">{guestAccountText}</p>
          )}
          {quota && (
            <p className="text-xs text-[var(--text-secondary)] tabular-nums">
              {t.settingsQuotaLabel}: {quota.remainingToday} / {quota.dailyLimit}
            </p>
          )}
        </div>

        <div className="flex items-start gap-2 text-xs text-[var(--text-secondary)] leading-relaxed">
          <Shield className="w-4 h-4 text-[var(--gold-dark)] shrink-0 mt-0.5" />
          <span>{t.settingsPrivacyNote}</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {!user && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl btn-gold-gradient text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t.signInBtn}</span>
            </button>
          )}
          {user && onOpenProfile && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile();
              }}
              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FFB020]/60 bg-[var(--tag-bg)] text-xs font-bold text-[var(--tag-text)] hover:brightness-95 cursor-pointer"
            >
              {t.viewProfileBtn}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPremium();
            }}
            className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[var(--gold)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
          >
            {t.footerPremiumLink}
          </button>
          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] hover:border-[var(--gold)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.signOutBtn}</span>
            </button>
          )}
        </div>

        {user && (
          <div className="pt-3 border-t border-[var(--border-card)] space-y-3">
          {deletedOk ? (
            <div className="rounded-xl border border-[var(--status-ok)]/35 bg-[var(--status-ok-bg)] p-3 text-xs font-semibold text-[var(--status-ok)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.deleteSuccessMsg}</span>
            </div>
          ) : !confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--status-err)]/35 bg-[var(--status-err-bg)] text-xs font-bold text-[var(--status-err)] inline-flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.deleteAccountBtn}</span>
            </button>
          ) : (
            <div className="rounded-xl border border-[var(--status-err)]/40 bg-[var(--status-err-bg)] p-3.5 space-y-3">
              <div className="flex items-start gap-2 text-xs font-bold text-[var(--status-err)]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p>{t.deleteConfirmTitle}</p>
                  <p className="mt-1 font-normal text-[var(--text-primary)]">
                    {t.deleteConfirmDesc}
                  </p>
                </div>
              </div>
              {error && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--status-err)] leading-relaxed">{error}</p>
                  {deleteResult?.requiresReauth && (
                    <div className="flex flex-wrap gap-2">
                      {hasGoogleProvider && (
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => void handleReauthGoogle()}
                          className="min-h-[38px] px-3 rounded-lg bg-[#7C3AED] text-[#E5C793] text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {appLang === "ar"
                            ? "إعادة التحقق عبر Google"
                            : appLang === "fr"
                              ? "Réauthentifier avec Google"
                              : "Reauthenticate with Google"}
                        </button>
                      )}
                      {user.email && !hasGoogleProvider && (
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => void handleSendReauthEmailLink()}
                          className="min-h-[38px] px-3 rounded-lg bg-[#7C3AED] text-[#E5C793] text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {appLang === "ar"
                            ? "إرسال رابط تحقق إلى البريد"
                            : appLang === "fr"
                              ? "Envoyer un lien de vérification"
                              : "Send verification link"}
                        </button>
                      )}
                    </div>
                  )}
                  {reauthNote && (
                    <p className="text-[11px] font-semibold text-[var(--text-primary)]">{reauthNote}</p>
                  )}
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDeleteAccount()}
                  className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-[var(--status-err)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {deleting
                      ? t.deletingAccountBtn
                      : deleteResult && !deleteResult.ok
                        ? appLang === "ar"
                          ? "إعادة المحاولة"
                          : appLang === "fr"
                            ? "Réessayer"
                            : "Retry"
                        : t.deleteConfirmYes}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => {
                    setConfirmDelete(false);
                    setError("");
                    setDeleteResult(null);
                    setReauthNote("");
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  {t.deleteConfirmCancel}
                </button>
              </div>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};
