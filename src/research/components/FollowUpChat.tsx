import React, { useState } from "react";
import { MessageSquare, Search, Send } from "lucide-react";
import { getStrings } from "../i18n";
import { BriefLanguage, FollowUpMessage, ResearchBrief } from "../types";

interface FollowUpChatProps {
  uiLang: BriefLanguage;
  brief: ResearchBrief;
  messages: FollowUpMessage[];
  loading: boolean;
  onAsk: (question: string) => void;
  onTriggerNewSearch: (query: string) => void;
}

export const FollowUpChat: React.FC<FollowUpChatProps> = ({
  uiLang,
  brief,
  messages,
  loading,
  onAsk,
  onTriggerNewSearch
}) => {
  const t = getStrings(uiLang);
  const [question, setQuestion] = useState("");

  const sourceMap = new Map(brief.sources.map((s) => [s.id, s]));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || loading) return;
    setQuestion("");
    onAsk(trimmed);
  };

  return (
    <section className="research-card p-4 sm:p-6 space-y-4">
      <div>
        <h3 className="text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[var(--gold-dark)]" />
          <span>{t.followUpTitle}</span>
        </h3>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{t.followUpSubtitle}</p>
      </div>

      {messages.length > 0 && (
        <div className="space-y-3 max-h-[380px] overflow-y-auto pe-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl p-3.5 text-xs sm:text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)] ms-6"
                  : "bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-primary)] me-6 space-y-2"
              }`}
            >
              {msg.role === "assistant" && msg.foundInBrief === false && (
                <div className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-md bg-[var(--status-warn-bg)] text-[var(--status-warn)] border border-[var(--status-warn)]/30">
                  {t.followUpNotFoundBadge}
                </div>
              )}

              <p className="whitespace-pre-line">{msg.text}</p>

              {msg.citedSourceIds && msg.citedSourceIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {msg.citedSourceIds.map((id) => {
                    const src = sourceMap.get(id);
                    if (!src) return null;
                    return (
                      <a
                        key={id}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[var(--bg-card)] border border-[var(--border-card)] text-[var(--gold-text)] hover:border-[var(--gold)]"
                      >
                        [{id}] {src.site}
                      </a>
                    );
                  })}
                </div>
              )}

              {msg.role === "assistant" &&
                msg.foundInBrief === false &&
                msg.suggestedNewSearchQuery && (
                  <button
                    type="button"
                    onClick={() => onTriggerNewSearch(msg.suggestedNewSearchQuery!)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg btn-gold-gradient text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{t.followUpSearchNewBtn}</span>
                  </button>
                )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t.followUpPlaceholder}
          disabled={loading}
          className="flex-1 min-h-[44px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-3.5 py-2 text-[16px] sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--gold)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="min-h-[44px] px-4 py-2 rounded-xl btn-gold-gradient font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 disabled:opacity-50 shrink-0"
        >
          <Send className="w-4 h-4" />
          <span>{t.followUpSend}</span>
        </button>
      </form>
    </section>
  );
};
