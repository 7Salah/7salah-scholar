import React, { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { Check, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { isDisposableEmail, isValidEmailFormat, normalizeEmail } from "../../lib/disposable-emails";
import {
  fetchWaitlistStatusApi,
  joinWaitlistApi,
  updateWaitlistPriceApi
} from "../api";
import {
  getWaitlistEntryFromFirestore,
  saveWaitlistEntryToFirestore,
  updateWaitlistPriceInFirestore
} from "../firestoreService";
import { getStrings } from "../i18n";
import { BriefLanguage, PriceChoice } from "../types";

interface PremiumWaitlistPageProps {
  uiLang: BriefLanguage;
  user: User | null;
}

type SelectablePrice = Exclude<PriceChoice, "unanswered">;

export const PremiumWaitlistPage: React.FC<PremiumWaitlistPageProps> = ({
  uiLang,
  user
}) => {
  const t = getStrings(uiLang);
  const [email, setEmail] = useState(user?.email || "");
  const [joined, setJoined] = useState(false);
  const [alreadyJoined, setAlreadyJoined] = useState(false);
  const [priceChoice, setPriceChoice] = useState<PriceChoice>("unanswered");
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingPrice, setSavingPrice] = useState(false);
  const [priceSaved, setPriceSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.email) {
      setEmail(user.email);
    }
  }, [user?.email]);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      setLoadingStatus(true);
      try {
        if (user?.uid) {
          const fsStatus = await getWaitlistEntryFromFirestore(user.uid).catch(() => null);
          if (active && fsStatus?.joined) {
            setJoined(true);
            setAlreadyJoined(true);
            setPriceChoice(fsStatus.priceChoice || "unanswered");
            return;
          }
        }
        const serverStatus = await fetchWaitlistStatusApi(uiLang, user?.email || undefined);
        if (active && serverStatus.joined) {
          setJoined(true);
          setAlreadyJoined(true);
          setPriceChoice(serverStatus.priceChoice || "unanswered");
        }
      } catch {
        // ignore check failure
      } finally {
        if (active) setLoadingStatus(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, [user?.uid, user?.email, uiLang]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const targetEmail = normalizeEmail(user?.email || email);
    if (!isValidEmailFormat(targetEmail)) {
      setError(t.invalidEmailError);
      return;
    }
    if (isDisposableEmail(targetEmail)) {
      setError(t.disposableEmailError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await joinWaitlistApi(targetEmail, uiLang);
      if (user?.uid) {
        await saveWaitlistEntryToFirestore(user.uid, targetEmail, uiLang).catch(() => {});
      }
      setJoined(true);
      setAlreadyJoined(res.alreadyJoined);
      setPriceChoice(res.entry.priceChoice || "unanswered");
    } catch (err: any) {
      setError(err?.message || t.genericError);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectPrice = async (choice: SelectablePrice) => {
    setSavingPrice(true);
    setError("");
    setPriceSaved(false);
    try {
      const targetEmail = normalizeEmail(user?.email || email);
      await updateWaitlistPriceApi(choice, uiLang, targetEmail || undefined);
      if (user?.uid) {
        await updateWaitlistPriceInFirestore(user.uid, uiLang, choice).catch(() => {});
      }
      setPriceChoice(choice);
      setPriceSaved(true);
    } catch (err: any) {
      setError(err?.message || t.genericError);
    } finally {
      setSavingPrice(false);
    }
  };

  const priceOptions: Array<{ value: SelectablePrice; label: string }> = [
    { value: "nothing", label: t.priceNothing },
    { value: "under_2", label: t.priceUnder2 },
    { value: "2_to_5", label: t.price2to5 },
    { value: "5_to_10", label: t.price5to10 }
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <section className="research-card p-5 sm:p-7 space-y-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--gold-text)]">
            <Sparkles className="w-4 h-4" />
            <span>{t.premiumFreeNotice}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)]">
            {t.premiumTitle}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {t.premiumSubtitle}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
            {t.premiumBenefitsTitle}
          </h2>
          <ul className="space-y-2.5">
            {t.premiumBenefits.map((benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-2.5 text-sm text-[var(--text-primary)]"
              >
                <Check className="w-4 h-4 text-[var(--status-ok)] shrink-0 mt-0.5" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>

        {loadingStatus ? (
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] py-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>...</span>
          </div>
        ) : joined ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--status-ok)]/35 bg-[var(--status-ok-bg)] p-4 space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--status-ok)]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t.waitlistThanksTitle}</span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-primary)]">
                {alreadyJoined ? t.waitlistAlreadyJoinedNote : t.waitlistThanksBody}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-4 space-y-3">
              <p className="text-sm font-bold text-[var(--text-primary)]">
                {t.waitlistPriceQuestion}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {priceOptions.map((opt) => {
                  const active = priceChoice === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={savingPrice}
                      onClick={() => handleSelectPrice(opt.value)}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                        active
                          ? "border-[var(--gold)] bg-[var(--tag-bg)] text-[var(--tag-text)]"
                          : "border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--gold)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {priceSaved && (
                <p className="text-xs font-semibold text-[var(--status-ok)]">
                  {t.priceSavedNote}
                </p>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleJoin} className="space-y-3">
            <div>
              <label
                htmlFor="waitlist-email-input"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                {t.waitlistEmailLabel}
              </label>
              <input
                id="waitlist-email-input"
                type="email"
                required
                dir="ltr"
                value={email}
                readOnly={Boolean(user?.email)}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.waitlistEmailPlaceholder}
                disabled={submitting}
                className="w-full min-h-[46px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3.5 py-2 text-[16px] sm:text-sm text-[var(--text-primary)] focus:border-[var(--gold)] focus:outline-none disabled:opacity-70"
              />
            </div>

            {error && (
              <p className="text-xs font-semibold text-[var(--status-err)]">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting || !email.trim()}
              className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl btn-gold-gradient font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? t.joiningWaitlistBtn : t.joinWaitlistBtn}</span>
            </button>
          </form>
        )}
      </section>
    </div>
  );
};
