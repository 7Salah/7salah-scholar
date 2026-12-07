import { Building2, FlaskConical, GraduationCap, Landmark, Pencil, Plus } from "lucide-react";
import type { ProfileCopy } from "../i18n";
import type { UserProfile } from "../types";

interface AboutBlockProps {
  profile: UserProfile;
  bioText: string;
  tags: string[];
  isOwner: boolean;
  copy: ProfileCopy;
  onEditClick: () => void;
}

export function AboutBlock({
  profile,
  bioText,
  tags,
  isOwner,
  copy,
  onEditClick
}: AboutBlockProps) {
  const cleanText = bioText.trim();

  return (
    <div className="space-y-3">
      {/* Bio Card */}
      <section aria-labelledby="about-heading" className="profile-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 id="about-heading" className="text-[16px] font-extrabold text-[var(--text-primary)]">
            {copy.aboutTitle}
          </h2>
          {isOwner && (
            <button
              type="button"
              onClick={onEditClick}
              className="min-h-[32px] px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)] hover:border-[#D4AE74] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <Pencil className="w-3 h-3 text-[#C99A5B]" aria-hidden="true" />
              <span>{copy.editProfile}</span>
            </button>
          )}
        </div>

        {cleanText ? (
          <p className="text-[14.5px] sm:text-[15.5px] leading-[1.85] text-[var(--text-primary)] whitespace-pre-line break-words">
            {cleanText}
          </p>
        ) : isOwner ? (
          <button
            type="button"
            onClick={onEditClick}
            className="w-full min-h-[46px] px-4 py-3 rounded-2xl border-2 border-dashed border-[#D4AE74] bg-[var(--tag-bg)]/55 hover:bg-[var(--tag-bg)] text-[var(--tag-text)] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.emptyBioCta}</span>
          </button>
        ) : (
          <p className="text-sm text-[var(--text-secondary)]">{copy.notSpecified}</p>
        )}
      </section>

      {/* Institutional & Research Details */}
      <section className="profile-card p-4 sm:p-5 space-y-3">
        <h3 className="text-[15.5px] font-extrabold text-[var(--text-primary)]">
          {copy.aboutInstitutionTitle}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-card)] flex items-start gap-2.5">
            <Landmark className="w-4 h-4 text-[#C99A5B] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                {copy.universityLabel}
              </div>
              <div className="text-sm font-bold text-[var(--text-primary)] break-words">
                {profile.university || copy.notSpecified}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-card)] flex items-start gap-2.5">
            <Building2 className="w-4 h-4 text-[#C99A5B] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                {copy.facultyLabel}
              </div>
              <div className="text-sm font-bold text-[var(--text-primary)] break-words">
                {profile.faculty || copy.notSpecified}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-card)] flex items-start gap-2.5">
            <GraduationCap className="w-4 h-4 text-[#C99A5B] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                {copy.levelLabel} · {copy.majorLabel}
              </div>
              <div className="text-sm font-bold text-[var(--text-primary)] break-words">
                {[profile.level, profile.major].filter(Boolean).join(" — ") || copy.notSpecified}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-card)] flex items-start gap-2.5">
            <FlaskConical className="w-4 h-4 text-[#C99A5B] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                {copy.researchFieldLabel}
              </div>
              <div className="text-sm font-bold text-[var(--text-primary)] break-words">
                {profile.researchField || copy.notSpecified}
              </div>
            </div>
          </div>
        </div>

        {tags.length > 0 && (
          <div className="pt-2 border-t border-[var(--border-card)] flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full text-xs font-bold bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {profile.institutionId && (
          <p className="text-xs text-[var(--text-secondary)] pt-1">{copy.aboutJoinedNote}</p>
        )}
      </section>
    </div>
  );
}
