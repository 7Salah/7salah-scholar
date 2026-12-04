import { Plus } from "lucide-react";
import type { ProfileCopy } from "../i18n";

interface AboutBlockProps {
  text: string;
  isOwner: boolean;
  spanFullWidth?: boolean;
  copy: ProfileCopy;
  onEditClick: () => void;
}

export function AboutBlock({
  text,
  isOwner,
  spanFullWidth = false,
  copy,
  onEditClick
}: AboutBlockProps) {
  const cleanText = text.trim();

  if (!isOwner && !cleanText) {
    return null;
  }

  return (
    <section
      aria-labelledby="about-heading"
      className={`profile-card p-5 sm:p-6 ${spanFullWidth ? "min-[900px]:col-span-2" : ""}`}
    >
      <h2
        id="about-heading"
        className="text-[17px] font-extrabold text-[var(--text-primary)] mb-3"
      >
        {copy.aboutTitle}
      </h2>

      {cleanText ? (
        <p className="text-[16px] leading-[1.9] text-[var(--text-primary)] max-w-none whitespace-pre-line break-words">
          {cleanText}
        </p>
      ) : (
        <button
          type="button"
          onClick={onEditClick}
          className="w-full min-h-[48px] px-4 py-3 rounded-[14px] border-2 border-dashed border-[#D4AE74] bg-[var(--tag-bg)]/55 hover:bg-[var(--tag-bg)] text-[var(--tag-text)] font-bold text-[14.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{copy.emptyBioCta}</span>
        </button>
      )}
    </section>
  );
}
