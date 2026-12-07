import React, { useState } from "react";
import type { User } from "firebase/auth";
import { AlertTriangle, CheckCircle2, Loader2, LogOut, Shield, Trash2, X } from "lucide-react";
import { deleteCurrentAuthUser, signOutScholar } from "../../lib/firebase";
import { deleteServerAccountData } from "../api";
import { deleteAllUserFirestoreData } from "../firestoreService";
import { getStrings } from "../i18n";
import { clearAllHistory } from "../quality";
import { BriefLanguage, QuotaStatus } from "../types";

interface SettingsModalProps {
  open: boolean;
  uiLang: BriefLanguage;
  user: User | null;
  quota: QuotaStatus | null;
  onClose: () => void;
  onOpenProfile?: () => void;
  onOpenPremium: () => void;
  onAccountDeleted: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  uiLang,
  user,
  quota,
  onClose,
  onOpenProfile,
  onOpenPremium,
  onAccountDeleted
}) => {
  const t = getStrings(uiLang);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [deletedOk, setDeletedOk] = useState(false);

  if (!open || !user) return null;

  const handleSignOut = async () => {
    try {
      await signOutScholar();
    } catch {
      // ignore sign-out transport errors
    } finally {
      onClose();
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setError("");
    try {
      await deleteAllUserFirestoreData(user.uid);
      await deleteServerAccountData(uiLang);
      clearAllHistory();
      await deleteCurrentAuthUser();
      setDeletedOk(true);
      onAccountDeleted();
      setTimeout(() => {
        setConfirmDelete(false);
        setDeletedOk(false);
        onClose();
      }, 1000);
    } catch (err: any) {
      if (err?.code === "auth/requires-recent-login") {
        setError(t.deleteReauthError);
      } else {
        setError(err?.message || t.genericError);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.settingsTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
    >
      <div className="research-card w-full max-w-md p-5 sm:p-6 space-y-4 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label={t.closePlayer}
          className="absolute top-4 end-4 min-h-[36px] min-w-[36px] rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>

        <h2 className="text-lg font-extrabold text-[var(--text-primary)] pe-10">
          {t.settingsTitle}
        </h2>

        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            {t.settingsAccountSection}
          </p>
          <p className="text-sm font-bold text-[var(--text-primary)] break-all" dir="ltr">
            {user.email}
          </p>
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
          {onOpenProfile && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile();
              }}
              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4AE74]/60 bg-[var(--tag-bg)] text-xs font-bold text-[var(--tag-text)] hover:brightness-95"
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
            className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl btn-gold-gradient text-xs font-bold"
          >
            {t.footerPremiumLink}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] hover:border-[var(--gold)] inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.signOutBtn}</span>
          </button>
        </div>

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
                <p className="text-xs font-semibold text-[var(--status-err)]">{error}</p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteAccount}
                  className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-[var(--status-err)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{deleting ? t.deletingAccountBtn : t.deleteConfirmYes}</span>
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => {
                    setConfirmDelete(false);
                    setError("");
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t.deleteConfirmCancel}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
