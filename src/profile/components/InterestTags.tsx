import { useState } from "react";
import { Pencil, Plus, Star } from "lucide-react";
import type { ProfileCopy } from "../i18n";

interface InterestTagsProps {
  tags: string[];
  isOwner: boolean;
  copy: ProfileCopy;
  onEditClick: () => void;
}

export function InterestTags({
  tags,
  isOwner,
  copy,
  onEditClick
}: InterestTagsProps) {
  const [expanded, setExpanded] = useState(false);

  if (!isOwner && tags.length === 0) {
    return null;
  }

  const MAX_COLLAPSED = 4;
  const hasOverflow = tags.length > MAX_COLLAPSED;
  const visibleTags = expanded || !hasOverflow ? tags : tags.slice(0, MAX_COLLAPSED);
  const hiddenCount = tags.length - MAX_COLLAPSED;

  return (
    <section aria-labelledby="interests-heading" className="profile-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2
          id="interests-heading"
          className="text-[15.5px] sm:text-[17px] font-extrabold text-[var(--text-primary)] inline-flex items-center gap-2"
        >
          <Star className="w-4 h-4 sm:w-5 sm:h-5 text-[#C99A5B] fill-[#D4AE74]" aria-hidden="true" />
          <span>{copy.interestsTitle}</span>
        </h2>

        {isOwner && tags.length > 0 && (
          <button
            type="button"
            onClick={onEditClick}
            aria-label={copy.editProfile}
            className="min-h-[32px] px-2.5 rounded-lg bg-[var(--bg-surface)] hover:border-[#D4AE74] border border-[var(--border-card)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Pencil className="w-3 h-3 text-[#C99A5B]" aria-hidden="true" />
            <span className="hidden sm:inline">{copy.editProfile}</span>
          </button>
        )}
      </div>

      {tags.length > 0 ? (
        <ul className="flex flex-wrap items-center gap-2 list-none p-0 m-0">
          {visibleTags.map((tag) => (
            <li
              key={tag}
              className="inline-flex items-center px-3.5 py-1.5 rounded-full text-[13px] sm:text-[13.5px] font-bold bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-primary)] leading-snug"
            >
              <span>{tag}</span>
            </li>
          ))}

          {hasOverflow && (
            <li>
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                className="inline-flex items-center px-3 py-1.5 rounded-full text-[13px] font-extrabold bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)] hover:brightness-95 transition-all cursor-pointer tabular-nums"
              >
                {expanded ? copy.showLessTags : `+${hiddenCount}`}
              </button>
            </li>
          )}
        </ul>
      ) : (
        <button
          type="button"
          onClick={onEditClick}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl border-2 border-dashed border-[#D4AE74] bg-[var(--tag-bg)]/55 hover:bg-[var(--tag-bg)] text-[var(--tag-text)] font-bold text-[13.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{copy.emptyInterestsCta}</span>
        </button>
      )}
    </section>
  );
}
