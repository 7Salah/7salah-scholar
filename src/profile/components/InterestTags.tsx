import { Plus } from "lucide-react";
import type { ProfileCopy } from "../i18n";

interface InterestTagsProps {
  tags: string[];
  isOwner: boolean;
  spanFullWidth?: boolean;
  copy: ProfileCopy;
  onEditClick: () => void;
}

export function InterestTags({
  tags,
  isOwner,
  spanFullWidth = false,
  copy,
  onEditClick
}: InterestTagsProps) {
  if (!isOwner && tags.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="interests-heading"
      className={`profile-card p-5 sm:p-6 ${spanFullWidth ? "min-[900px]:col-span-2" : ""}`}
    >
      <h2
        id="interests-heading"
        className="text-[17px] font-extrabold text-[var(--text-primary)] mb-3"
      >
        {copy.interestsTitle}
      </h2>

      {tags.length > 0 ? (
        <ul className="flex flex-wrap gap-2.5 list-none p-0 m-0">
          {tags.map((tag) => (
            <li
              key={tag}
              className="inline-flex items-center px-3.5 py-1.5 rounded-full text-[14px] font-bold bg-[var(--tag-bg)] border border-[var(--tag-border)] text-[var(--tag-text)] leading-snug"
            >
              <span aria-hidden="true" className="opacity-80 me-0.5">
                #
              </span>
              <span>{tag}</span>
            </li>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          onClick={onEditClick}
          className="w-full min-h-[48px] px-4 py-3 rounded-[14px] border-2 border-dashed border-[#D4AE74] bg-[var(--tag-bg)]/55 hover:bg-[var(--tag-bg)] text-[var(--tag-text)] font-bold text-[14.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{copy.emptyInterestsCta}</span>
        </button>
      )}
    </section>
  );
}
