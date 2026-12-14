import { useState } from "react";
import {
  Award,
  BadgeCheck,
  BookOpen,
  Building2,
  Check,
  Copy,
  GraduationCap,
  Pencil,
  ShieldCheck
} from "lucide-react";
import type { ProfileCopy } from "../i18n";
import type { AccountType } from "../types";

interface ProfileHeaderProps {
  name: string;
  username: string;
  researcherUid: string;
  university: string;
  major: string;
  level: string;
  bioLine: string;
  accountType?: AccountType;
  institutionVerified?: boolean;
  isVerified: boolean;
  isProfessor: boolean;
  isInfluentialVerified?: boolean;
  isOwner: boolean;
  copy: ProfileCopy;
  onCopyUid?: (uid: string) => void;
  onEditBio?: () => void;
}

export function ProfileHeader({
  name,
  username,
  researcherUid,
  university,
  major,
  level,
  bioLine,
  accountType = "student",
  institutionVerified = false,
  isVerified,
  isProfessor,
  isInfluentialVerified = false,
  isOwner,
  copy,
  onCopyUid,
  onEditBio
}: ProfileHeaderProps) {
  const [copied, setCopied] = useState(false);

  const studyParts = [level.trim(), major.trim()].filter(Boolean);
  const studySummary = studyParts.join(" – ");
  const hasUni = Boolean(university.trim());
  const cleanBio = bioLine.trim();
  const isInstitution = accountType === "institution";

  const handleCopyUid = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(researcherUid);
      }
    } catch {
      // Clipboard fallback
    }
    setCopied(true);
    onCopyUid?.(researcherUid);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <header className="mt-3 px-3 sm:px-6 text-center flex flex-col items-center">
      {/* Name + Blue Checkmark + Read-Only Account Type & Role Badges */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-2xl">
        <h1 className="text-[22px] sm:text-[28px] font-extrabold leading-tight tracking-tight text-[var(--text-primary)]">
          {name || copy.guestNameFallback}
        </h1>

        {isVerified && (
          <span
            title={copy.verifiedBadge}
            aria-label={copy.verifiedBadge}
            className="inline-flex items-center justify-center text-[#2563EB] shrink-0"
          >
            <BadgeCheck className="w-5 h-5 sm:w-6 sm:h-6 fill-[#2563EB] text-white" aria-hidden="true" />
          </span>
        )}

        {isInstitution ? (
          <span
            title={institutionVerified ? copy.institutionVerifiedBadge : copy.institutionAccountBadge}
            aria-label={institutionVerified ? copy.institutionVerifiedBadge : copy.institutionAccountBadge}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-[#0E1546] text-[#F4D992] border border-[#D4AE74] shrink-0 whitespace-nowrap"
          >
            {institutionVerified ? (
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4AE74]" aria-hidden="true" />
            ) : (
              <Building2 className="w-3.5 h-3.5 text-[#D4AE74]" aria-hidden="true" />
            )}
            <span>
              {institutionVerified ? copy.institutionVerifiedBadge : copy.institutionAccountBadge}
            </span>
          </span>
        ) : (
          <span
            title={copy.studentAccountBadge}
            aria-label={copy.studentAccountBadge}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-secondary)] shrink-0 whitespace-nowrap"
          >
            <GraduationCap className="w-3.5 h-3.5 text-[#C99A5B]" aria-hidden="true" />
            <span>{copy.studentAccountBadge}</span>
          </span>
        )}

        {isProfessor && (
          <span
            title={copy.professorBadge}
            aria-label={copy.professorBadge}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)] shrink-0 whitespace-nowrap"
          >
            <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copy.professorBadge}</span>
          </span>
        )}

        {isInfluentialVerified && (
          <span
            title={copy.influentialVerifiedBadge}
            aria-label={copy.influentialVerifiedBadge}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-[#0E1546] text-[#F4D992] border border-[#D4AE74] shrink-0 whitespace-nowrap"
          >
            <Award className="w-3.5 h-3.5 text-[#D4AE74]" aria-hidden="true" />
            <span>{copy.influentialVerifiedBadge}</span>
          </span>
        )}
      </div>

      {/* Username & Researcher UID Chip */}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-[13.5px] text-[var(--text-secondary)]">
        <span dir="ltr" className="font-semibold tracking-tight">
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
          className="inline-flex items-center gap-1.5 min-h-[28px] px-2 py-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)] text-[11.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#D4AE74] transition-colors cursor-pointer tabular-nums"
        >
          <span dir="ltr">{researcherUid}</span>
          {copied ? (
            <Check className="w-3 h-3 text-[var(--status-ok)]" aria-hidden="true" />
          ) : (
            <Copy className="w-3 h-3 opacity-75" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* University | Level – Major compact icon summary line */}
      {(hasUni || studySummary) && (
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[13px] sm:text-[14px] font-semibold text-[var(--text-primary)]">
          {hasUni && (
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#0E1546] dark:text-[#D4AE74] shrink-0" aria-hidden="true" />
              <span>{university}</span>
            </span>
          )}
          {hasUni && studySummary && (
            <span aria-hidden="true" className="text-[var(--border-card)] font-normal">
              |
            </span>
          )}
          {studySummary && (
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-[#0E1546] dark:text-[#D4AE74] shrink-0" aria-hidden="true" />
              <span>{studySummary}</span>
            </span>
          )}
        </div>
      )}

      {/* Centered Bio / Motto */}
      {cleanBio ? (
        <p className="mt-2 max-w-xl text-[13.5px] sm:text-[14.5px] leading-relaxed font-medium text-[var(--text-secondary)] whitespace-pre-line break-words">
          {cleanBio}
        </p>
      ) : (
        isOwner && (
          <button
            type="button"
            onClick={onEditBio}
            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-[var(--gold-text)] bg-[var(--tag-bg)]/70 border border-dashed border-[#D4AE74] hover:bg-[var(--tag-bg)] transition-colors cursor-pointer"
          >
            <Pencil className="w-3 h-3" aria-hidden="true" />
            <span>{copy.emptyBioCta}</span>
          </button>
        )
      )}
    </header>
  );
}
