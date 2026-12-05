import React, { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { CheckCircle2, Loader2, ThumbsDown, ThumbsUp } from "lucide-react";
import { submitBriefFeedbackApi } from "../api";
import { saveFeedbackToFirestore } from "../firestoreService";
import { getStrings } from "../i18n";
import { BriefLanguage, FeedbackRating } from "../types";

interface BriefFeedbackBarProps {
  uiLang: BriefLanguage;
  briefId: string;
  topic: string;
  briefLang: BriefLanguage;
  user: User | null;
}

export const BriefFeedbackBar: React.FC<BriefFeedbackBarProps> = ({
  uiLang,
  briefId,
  topic,
  briefLang,
  user
}) => {
  const t = getStrings(uiLang);
  const [selected, setSelected] = useState<FeedbackRating | null>(null);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setSelected(null);
    setComment("");
    setSubmitted(false);
    setError("");
  }, [briefId]);

  const handleSubmit = async (ratingToSave: FeedbackRating, commentText: string) => {
    setSubmitting(true);
    setError("");
    try {
      await submitBriefFeedbackApi(
        {
          topic,
          language: briefLang,
          rating: ratingToSave,
          comment: commentText.trim()
        },
        uiLang
      );
      if (user?.uid) {
        await saveFeedbackToFirestore(user.uid, {
          topic,
          language: briefLang,
          rating: ratingToSave,
          comment: commentText.trim()
        }).catch(() => {});
      }
      setSubmitted(true);
    } catch (err: any) {
      setError(err?.message || t.genericError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="research-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <span className="text-sm font-bold text-[var(--text-primary)]">
          {t.feedbackPromptTitle}
        </span>

        {!submitted && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setSelected("helpful")}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                selected === "helpful"
                  ? "border-[var(--status-ok)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                  : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--gold)]"
              }`}
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              <span>{t.helpfulBtn}</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => setSelected("not_helpful")}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                selected === "not_helpful"
                  ? "border-[var(--status-err)] bg-[var(--status-err-bg)] text-[var(--status-err)]"
                  : "border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--gold)]"
              }`}
            >
              <ThumbsDown className="w-3.5 h-3.5" />
              <span>{t.notHelpfulBtn}</span>
            </button>
          </div>
        )}
      </div>

      {submitted ? (
        <div className="rounded-xl border border-[var(--status-ok)]/35 bg-[var(--status-ok-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--status-ok)] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{t.feedbackThanksMsg}</span>
        </div>
      ) : (
        selected && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit(selected, comment);
            }}
            className="flex flex-col sm:flex-row gap-2 pt-1"
          >
            <input
              type="text"
              maxLength={240}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t.feedbackCommentPlaceholder}
              disabled={submitting}
              className="flex-1 min-h-[42px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3.5 py-2 text-[16px] sm:text-xs text-[var(--text-primary)] focus:border-[var(--gold)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] px-4 py-2 rounded-xl btn-gold-gradient text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{t.feedbackSubmitBtn}</span>
            </button>
          </form>
        )
      )}

      {error && <p className="text-xs font-medium text-[var(--status-err)]">{error}</p>}
    </section>
  );
};
