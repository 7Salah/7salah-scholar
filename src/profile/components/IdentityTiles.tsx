import { BookOpen, Building2, GraduationCap, Plus } from "lucide-react";
import type { ProfileCopy } from "../i18n";

interface IdentityTilesProps {
  level: string;
  major: string;
  university: string;
  isOwner: boolean;
  copy: ProfileCopy;
  onEditClick: () => void;
}

export function IdentityTiles({
  level,
  major,
  university,
  isOwner,
  copy,
  onEditClick
}: IdentityTilesProps) {
  const allTiles = [
    {
      key: "level",
      label: copy.levelLabel,
      value: level.trim(),
      icon: GraduationCap
    },
    {
      key: "major",
      label: copy.majorLabel,
      value: major.trim(),
      icon: BookOpen
    },
    {
      key: "university",
      label: copy.universityLabel,
      value: university.trim(),
      icon: Building2
    }
  ];

  const visibleTiles = isOwner ? allTiles : allTiles.filter((t) => Boolean(t.value));
  const missingAcademic = !major.trim() || !university.trim();

  if (!isOwner && visibleTiles.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="identity-heading"
      className="profile-card p-5 sm:p-6 min-[900px]:col-span-2"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2
          id="identity-heading"
          className="text-[17px] font-extrabold text-[var(--text-primary)]"
        >
          {copy.academicIdentityTitle}
        </h2>
      </div>

      {visibleTiles.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3">
          {visibleTiles.map((tile) => {
            const Icon = tile.icon;
            const hasValue = Boolean(tile.value);
            return (
              <div
                key={tile.key}
                className="rounded-[14px] p-3.5 bg-[var(--bg-surface)] border border-[var(--border-card)] flex items-start gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--tag-bg)] border border-[var(--tag-border)]/60 flex items-center justify-center shrink-0">
                  <Icon
                    className="w-5 h-5 text-[#8B642B] dark:text-[#D4AE74]"
                    aria-hidden="true"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                    {tile.label}
                  </div>
                  <div
                    className={`mt-0.5 text-[15.5px] font-bold leading-snug break-words ${
                      hasValue
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] opacity-75 font-medium"
                    }`}
                  >
                    {hasValue ? tile.value : copy.notSpecified}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isOwner && missingAcademic && (
        <button
          type="button"
          onClick={onEditClick}
          className="mt-3.5 w-full min-h-[48px] px-4 py-3 rounded-[14px] border-2 border-dashed border-[#D4AE74] bg-[var(--tag-bg)]/55 hover:bg-[var(--tag-bg)] text-[var(--tag-text)] font-bold text-[14.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{copy.emptyAcademicCta}</span>
        </button>
      )}
    </section>
  );
}
