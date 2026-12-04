import { useState } from "react";
import { BadgeCheck, Check, Copy, GraduationCap } from "lucide-react";
import type { ProfileCopy } from "../i18n";

interface ProfileHeaderProps {
  name: string;
  username: string;
  researcherUid: string;
  major: string;
  level: string;
  isVerified: boolean;
  isProfessor: boolean;
  copy: ProfileCopy;
  onCopyUid?: (uid: string) => void;
}

export function ProfileHeader({
  name,
  username,
  researcherUid,
  major,
  level,
  isVerified,
  isProfessor,
  copy,
  onCopyUid
}: ProfileHeaderProps) {
  const [copied, setCopied] = useState(false);

  const identityParts = [major.trim(), level.trim()].filter(Boolean);
  const identityLine = identityParts.join(" · ");

  const handleCopyUid = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(researcherUid);
      }
    } catch {
      // Clipboard may be restricted in sandboxed iframes; still show user feedback
    }
    setCopied(true);
    onCopyUid?.(researcherUid);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <header className="mt-4 px-4 text-center flex flex-col items-center">
      <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl">
        <h1 className="text-[26px] md:text-[32px] font-extrabold leading-tight tracking-tight text-[var(--text-primary)] text-balance">
          {name || "—"}
        </h1>

        {isVerified && (
          <span
            title={copy.verifiedBadge}
            aria-label={copy.verifiedBadge}
            className="inline-flex items-center justify-center text-[#C99A5B] dark:text-[#D4AE74] shrink-0"
          >
            <BadgeCheck className="w-6 h-6 md:w-7 md:h-7 fill-[#D4AE74]/20" aria-hidden="true" />
          </span>
        )}

        {isProfessor && (
          <span
            title={copy.professorBadge}
            aria-label={copy.professorBadge}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)] shrink-0 whitespace-nowrap"
          >
            <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copy.professorBadge}</span>
          </span>
        )}
      </div>

      <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-sm text-[var(--text-secondary)]">
        <span dir="ltr" className="font-medium tracking-tight">
          @{username}
        </span>
        <span aria-hidden="true" className="opacity-40">
          ·
        </span>
        <button
          type="button"
          onClick={handleCopyUid}
          aria-label={copy.copyUid}
          title={copy.copyUid}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#D4AE74] transition-colors cursor-pointer tabular-nums"
        >
          <span dir="ltr">{researcherUid}</span>
          {copied ? (
            <Check className="w-3.5 h-3.5 text-[var(--status-ok)]" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
          )}
        </button>
      </div>

      {identityLine && (
        <p className="mt-2.5 text-[15.5px] md:text-[16.5px] font-bold text-[var(--gold-text)] leading-snug">
          {identityLine}
        </p>
      )}
    </header>
  );
}
