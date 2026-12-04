import { useEffect, useId, useState } from "react";
import { BadgeCheck, GraduationCap, X } from "lucide-react";
import type { ProfileCopy } from "../i18n";
import type { FollowPerson } from "../types";

interface FollowersModalProps {
  open: boolean;
  mode: "followers" | "following";
  people: FollowPerson[];
  copy: ProfileCopy;
  onClose: () => void;
}

export function FollowersModal({
  open,
  mode,
  people,
  copy,
  onClose
}: FollowersModalProps) {
  const titleId = useId();
  const [followMap, setFollowMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const next: Record<string, boolean> = {};
    people.forEach((p) => {
      next[p.id] = Boolean(p.isFollowing);
    });
    setFollowMap(next);
  }, [people, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#050A2E]/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        dir={copy.dir}
        className="w-full sm:max-w-[480px] max-h-[82dvh] flex flex-col bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-card)] rounded-t-[24px] sm:rounded-[18px] shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-card)] flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-[17px] font-extrabold">
            {mode === "followers" ? copy.followersModalTitle : copy.followingModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <ul className="divide-y divide-[var(--border-card)] overflow-y-auto p-2 m-0 list-none">
          {people.map((person) => {
            const isFollowed = Boolean(followMap[person.id]);
            const initial = Array.from(person.name)[0] || "؟";
            return (
              <li key={person.id} className="p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#0E1546] to-[#14226B] border-2 border-[#D4AE74] text-[#F7EEDD] font-extrabold text-base flex items-center justify-center shrink-0">
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[15px] truncate">{person.name}</span>
                      {person.isVerified && (
                        <BadgeCheck
                          className="w-4 h-4 text-[#C99A5B] dark:text-[#D4AE74] shrink-0"
                          aria-label={copy.verifiedBadge}
                        />
                      )}
                      {person.isProfessor && (
                        <GraduationCap
                          className="w-4 h-4 text-[#8B642B] dark:text-[#D4AE74] shrink-0"
                          aria-label={copy.professorBadge}
                        />
                      )}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {person.major} · {person.level}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setFollowMap((prev) => ({
                      ...prev,
                      [person.id]: !prev[person.id]
                    }))
                  }
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isFollowed
                      ? "bg-[var(--bg-surface)] border border-[var(--border-card)] text-[var(--text-primary)]"
                      : "btn-gold-gradient"
                  }`}
                >
                  {isFollowed ? copy.following : copy.follow}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
