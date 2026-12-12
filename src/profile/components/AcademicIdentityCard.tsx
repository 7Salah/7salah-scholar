import { useEffect, useState } from "react";
import { BarChart3, FlaskConical, GraduationCap, Landmark, Pencil, Users } from "lucide-react";
import { resolveAppAssetUrl } from "../../lib/mediaUrl";
import { DEFAULT_CAMPUS_COVER_URL } from "../profileService";
import type { ProfileCopy } from "../i18n";

interface AcademicIdentityCardProps {
  level: string;
  university: string;
  major: string;
  researchField: string;
  coverUrl?: string;
  isOwner: boolean;
  copy: ProfileCopy;
  onEditClick: () => void;
}

export function AcademicIdentityCard({
  level,
  university,
  major,
  researchField,
  coverUrl,
  isOwner,
  copy,
  onEditClick
}: AcademicIdentityCardProps) {
  const [customFailed, setCustomFailed] = useState(false);
  const [defaultFailed, setDefaultFailed] = useState(false);

  useEffect(() => {
    setCustomFailed(false);
  }, [coverUrl]);

  const resolvedCustom = coverUrl ? resolveAppAssetUrl(coverUrl) : "";
  const resolvedSrc =
    !customFailed && resolvedCustom
      ? resolvedCustom
      : !defaultFailed
        ? DEFAULT_CAMPUS_COVER_URL
        : "";

  const fields = [
    {
      key: "level",
      label: copy.levelLabel,
      value: level.trim(),
      icon: BarChart3
    },
    {
      key: "university",
      label: copy.universityLabel,
      value: university.trim(),
      icon: Landmark
    },
    {
      key: "major",
      label: copy.majorLabel,
      value: major.trim(),
      icon: Users
    },
    {
      key: "researchField",
      label: copy.researchFieldLabel,
      value: researchField.trim(),
      icon: FlaskConical
    }
  ];

  const hasAny = fields.some((f) => Boolean(f.value));
  if (!isOwner && !hasAny) return null;

  return (
    <section
      aria-labelledby="academic-identity-heading"
      className="relative overflow-hidden rounded-[20px] border border-[#D4AE74]/40 shadow-[0_14px_34px_-14px_rgba(5,10,46,0.45)] text-white"
      style={{
        background: "linear-gradient(135deg, #050A2E 0%, #0E1546 58%, #14226B 100%)"
      }}
    >
      {/* Subtle monochrome campus architecture silhouette */}
      {resolvedSrc && (
        <img
          src={resolvedSrc}
          alt=""
          aria-hidden="true"
          onError={() => {
            if (!customFailed && resolvedCustom) setCustomFailed(true);
            else setDefaultFailed(true);
          }}
          className="pointer-events-none select-none absolute inset-y-0 end-0 w-[44%] h-full object-cover opacity-[0.16] mix-blend-luminosity"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            copy.dir === "rtl"
              ? "linear-gradient(90deg, rgba(5,10,46,0.25) 0%, rgba(14,21,70,0.88) 42%, rgba(5,10,46,0.96) 100%)"
              : "linear-gradient(270deg, rgba(5,10,46,0.25) 0%, rgba(14,21,70,0.88) 42%, rgba(5,10,46,0.96) 100%)"
        }}
      />

      <div className="relative z-10 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <h2
            id="academic-identity-heading"
            className="text-[15.5px] sm:text-[17px] font-extrabold text-white inline-flex items-center gap-2"
          >
            <GraduationCap className="w-5 h-5 text-[#E5C793] shrink-0" aria-hidden="true" />
            <span>{copy.academicIdentityTitle}</span>
          </h2>

          {isOwner && (
            <button
              type="button"
              onClick={onEditClick}
              aria-label={copy.editProfile}
              className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/18 border border-[#D4AE74]/35 text-[11.5px] font-bold text-[#F7EEDD] inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Pencil className="w-3 h-3 text-[#E5C793]" aria-hidden="true" />
              <span>{copy.editProfile}</span>
            </button>
          )}
        </div>

        {/* 4 Structured Academic Fields */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-0 md:divide-x rtl:md:divide-x-reverse md:divide-white/15">
          {fields.map((item) => {
            const Icon = item.icon;
            const hasVal = Boolean(item.value);
            return (
              <div
                key={item.key}
                className="md:px-3.5 md:first:ps-0 md:last:pe-0 min-w-0"
              >
                <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#C6D2F0]">
                  <Icon className="w-3.5 h-3.5 text-[#E5C793] shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </div>
                <div
                  className={`mt-1 text-[13.5px] sm:text-[14.5px] font-extrabold leading-snug break-words ${
                    hasVal ? "text-white" : "text-white/55 font-medium"
                  }`}
                >
                  {hasVal ? item.value : copy.notSpecified}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
