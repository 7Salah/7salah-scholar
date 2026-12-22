import React, { useState } from "react";
import { CheckCircle2, GraduationCap, Loader2, Mail, Sparkles, X } from "lucide-react";
import { isDisposableEmail, isValidEmailFormat, normalizeEmail } from "../../lib/disposable-emails";
import {
  completeEmailLinkSignIn,
  sendEmailSignInLink,
  signInWithGoogle
} from "../../lib/firebase";
import { checkEmailBeforeLink } from "../api";
import { getStrings } from "../i18n";
import { BriefLanguage } from "../types";

interface AuthModalProps {
  open: boolean;
  uiLang: BriefLanguage;
  pendingEmailLinkCallback?: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  uiLang,
  pendingEmailLinkCallback = false,
  onClose,
  onSuccess
}) => {
  const t = getStrings(uiLang);
  const [email, setEmail] = useState("");
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [error, setError] = useState("");
  const [emblemFailed, setEmblemFailed] = useState(false);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setError("");
    setLoadingGoogle(true);
    try {
      const user = await signInWithGoogle();
      if (user?.email && isDisposableEmail(user.email)) {
        setError(t.disposableEmailError);
        return;
      }
      onSuccess?.();
      onClose();
    } catch (err: any) {
      if (err?.code === "auth/popup-closed-by-user") {
        setError("");
      } else if (err?.code === "auth/unauthorized-domain") {
        setError(uiLang === "ar" ? "تسجيل الدخول غير مفعّل على نطاق المعاينة هذا بعد. جرّب التصفح كضيف وغرف الدردشة، أو افتح النسخة الرسمية." : "Sign-in is not enabled on this preview domain yet.");
      } else {
        setError(err?.message || t.genericError);
      }
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const clean = normalizeEmail(email);

    if (!isValidEmailFormat(clean)) {
      setError(t.invalidEmailError);
      return;
    }
    if (isDisposableEmail(clean)) {
      setError(t.disposableEmailError);
      return;
    }

    setLoadingEmail(true);
    try {
      if (pendingEmailLinkCallback) {
        await completeEmailLinkSignIn(clean);
        onSuccess?.();
        onClose();
        return;
      }

      await checkEmailBeforeLink(clean, uiLang);
      await sendEmailSignInLink(clean);
      setEmailSent(true);
    } catch (err: any) {
      const code = err?.code || err?.message || "";
      if (code === "DISPOSABLE_EMAIL") {
        setError(t.disposableEmailError);
      } else if (code === "INVALID_EMAIL") {
        setError(t.invalidEmailError);
      } else if (code === "auth/unauthorized-domain") {
        setError(uiLang === "ar" ? "رابط الدخول غير مفعّل على نطاق المعاينة هذا بعد. جرّب التصفح كضيف وغرف الدردشة." : "Email link is not enabled on this preview domain yet.");
      } else if (code === "auth/operation-not-allowed") {
        setError(t.emailLinkDisabledError);
      } else {
        setError(err?.message || t.genericError);
      }
    } finally {
      setLoadingEmail(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pendingEmailLinkCallback ? t.completeEmailLinkTitle : t.authModalTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#4C1D95]/45 backdrop-blur-md p-4"
    >
      <div className="w-full max-w-md p-6 sm:p-7 space-y-5 relative rounded-3xl border border-white/45 dark:border-[#FFB020]/35 bg-white/82 dark:bg-[#0B1338]/82 backdrop-blur-2xl shadow-[0_24px_64px_rgba(5,10,46,0.32)]">
        <button
          type="button"
          onClick={onClose}
          aria-label={t.closePlayer}
          className="absolute top-4 end-4 min-h-[36px] min-w-[36px] rounded-full border border-[var(--border-card)] bg-white/70 dark:bg-[#101A49]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {pendingEmailLinkCallback ? (
          <form onSubmit={handleEmailSubmit} className="space-y-4 pt-1">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--text-primary)] pe-10">
                {t.completeEmailLinkTitle}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
                {t.completeEmailLinkSubtitle}
              </p>
            </div>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.emailLinkPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-card)] bg-white/75 dark:bg-[#081033]/75 px-3.5 py-2 text-[16px] sm:text-sm text-[var(--text-primary)] focus:border-[var(--gold)] focus:outline-none"
            />
            {error && (
              <p className="text-xs font-medium text-[var(--status-err)]">{error}</p>
            )}
            <button
              type="submit"
              disabled={loadingEmail}
              className="w-full min-h-[44px] rounded-xl btn-gold-gradient font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loadingEmail && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t.completeEmailLinkBtn}</span>
            </button>
          </form>
        ) : (
          <>
            <div className="space-y-2 pe-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--navy-deep)]/90 text-[#FFE29A] border border-[#FFB020]/40 text-[11px] font-bold">
                {!emblemFailed ? (
                  <img
                    src={`${import.meta.env.BASE_URL}assets/aistudio/1796885451652_6dea4665.jpg`}
                    alt=""
                    onError={() => setEmblemFailed(true)}
                    className="w-4 h-4 rounded-sm object-cover shrink-0"
                  />
                ) : (
                  <GraduationCap className="w-3.5 h-3.5 text-[#FFE29A] shrink-0" aria-hidden="true" />
                )}
                <span>7Salah Scholar</span>
                <Sparkles className="w-3 h-3" />
              </div>
              <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
                {t.authModalTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {uiLang === "ar"
                  ? "أهلاً بك في فضائك الأكاديمي — سجّل دخولك بجلسة دائمة لحفظ أبحاثك وملفك الشخصي بسلاسة."
                  : t.authModalSubtitle}
              </p>
            </div>

            <button
              type="button"
              disabled={loadingGoogle || loadingEmail}
              onClick={handleGoogleSignIn}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#FFB020]/45 bg-white/90 dark:bg-[#131F54]/85 hover:border-[#FFB020] text-sm font-extrabold text-[var(--text-primary)] inline-flex items-center justify-center gap-3 shadow-sm transition-all disabled:opacity-60 cursor-pointer"
            >
              {loadingGoogle ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span className="w-5 h-5 rounded-full bg-white text-[#4C1D95] font-extrabold text-xs inline-flex items-center justify-center border border-slate-200 shadow-2xs">
                  G
                </span>
              )}
              <span>{t.googleSignInBtn}</span>
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--border-card)]" />
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t.orDivider}
              </span>
              <div className="h-px flex-1 bg-[var(--border-card)]" />
            </div>

            {emailSent ? (
              <div className="rounded-xl border border-[var(--status-ok)]/35 bg-[var(--status-ok-bg)] p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--status-ok)]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t.emailLinkSentTitle}</span>
                </div>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                  {t.emailLinkSentBody}
                </p>
              </div>
            ) : (
              <form onSubmit={handleEmailSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="auth-email-link-input"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    {t.emailLinkLabel}
                  </label>
                  <input
                    id="auth-email-link-input"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.emailLinkPlaceholder}
                    disabled={loadingEmail}
                    dir="ltr"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3.5 py-2 text-[16px] sm:text-sm text-[var(--text-primary)] focus:border-[var(--gold)] focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-[var(--status-err)]/35 bg-[var(--status-err-bg)] px-3 py-2 text-xs font-medium text-[var(--status-err)]">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loadingEmail || !email.trim()}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl btn-gold-gradient font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loadingEmail ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                  <span>{loadingEmail ? t.sendingEmailLinkBtn : t.sendEmailLinkBtn}</span>
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};
