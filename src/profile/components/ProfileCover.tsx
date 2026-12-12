import { useEffect, useState } from "react";
import { Camera, GraduationCap } from "lucide-react";
import { resolveAppAssetUrl } from "../../lib/mediaUrl";
import { DEFAULT_CAMPUS_COVER_URL } from "../profileService";

interface ProfileCoverProps {
  coverUrl?: string;
  userName: string;
  isOwner: boolean;
  editLabel: string;
  onEditCover: () => void;
}

export function ProfileCover({
  coverUrl,
  userName,
  isOwner,
  editLabel,
  onEditCover
}: ProfileCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [defaultFailed, setDefaultFailed] = useState(false);

  const normalizedCustom = coverUrl ? resolveAppAssetUrl(coverUrl) : "";
  const resolvedSrc =
    !imgFailed && normalizedCustom
      ? normalizedCustom
      : !defaultFailed
        ? DEFAULT_CAMPUS_COVER_URL
        : "";

  useEffect(() => {
    setImgFailed(false);
  }, [coverUrl]);

  return (
    <div
      className="relative w-full h-[175px] sm:h-[230px] md:h-[260px] overflow-hidden select-none"
      style={{
        background: "linear-gradient(125deg, #050A2E 0%, #0E1546 58%, #14226B 100%)"
      }}
    >
      {resolvedSrc && (
        <img
          src={resolvedSrc}
          alt={userName}
          width={1200}
          height={320}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => {
            if (normalizedCustom && !imgFailed) {
              setImgFailed(true);
            } else {
              setDefaultFailed(true);
            }
          }}
          className="absolute inset-0 w-full h-full object-cover object-left"
        />
      )}

      {/* Navy gradient harmonization veil so custom covers blend cleanly with brand navy */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(5,10,46,0.12) 0%, rgba(14,21,70,0.45) 48%, rgba(5,10,46,0.92) 78%, rgba(5,10,46,0.97) 100%)"
        }}
      />

      {/* Subtle watermark & editorial motto on trailing navy side */}
      <div
        aria-hidden="true"
        dir="ltr"
        className="pointer-events-none absolute top-4 right-4 sm:top-7 sm:right-8 flex flex-col items-end text-right max-w-[44%]"
      >
        <GraduationCap className="w-12 h-12 sm:w-16 sm:h-16 text-white/[0.08] -mb-5 -mr-1" />
        <span className="text-[14px] sm:text-[20px] font-extrabold italic tracking-tight text-white/95 drop-shadow-sm leading-tight">
          Learn Smarter.
        </span>
        <span className="text-[14px] sm:text-[20px] font-extrabold italic tracking-tight text-[#E5C793] drop-shadow-sm leading-tight">
          Grow Further.
        </span>
        <span className="mt-1 h-[2px] w-20 sm:w-28 rounded-full bg-gradient-to-r from-transparent via-[#D4AE74] to-[#E5C793]" />
      </div>

      {/* Gold-trimmed curved wave footer */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 92"
        preserveAspectRatio="none"
        className="absolute bottom-0 inset-x-0 w-full h-[46px] sm:h-[62px] pointer-events-none"
      >
        <defs>
          <linearGradient id="coverGoldCurve" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#C99A5B" />
            <stop offset="50%" stopColor="#E5C793" />
            <stop offset="100%" stopColor="#C99A5B" />
          </linearGradient>
        </defs>
        <path
          d="M0 16 Q 600 96 1200 16 L 1200 92 L 0 92 Z"
          fill="url(#coverGoldCurve)"
        />
        <path
          d="M0 30 Q 600 104 1200 30 L 1200 92 L 0 92 Z"
          fill="var(--bg-card)"
        />
      </svg>

      {isOwner && (
        <button
          type="button"
          onClick={onEditCover}
          aria-label={editLabel}
          title={editLabel}
          className="absolute bottom-9 start-3 sm:bottom-11 sm:start-5 z-10 min-h-[40px] min-w-[40px] px-2.5 sm:px-3 rounded-full bg-[#050A2E]/78 hover:bg-[#050A2E] text-white border border-[#D4AE74]/60 backdrop-blur-sm flex items-center gap-1.5 text-xs font-semibold transition-transform duration-150 hover:scale-[1.03] cursor-pointer shadow-md"
        >
          <Camera className="w-4 h-4 text-[#E5C793]" aria-hidden="true" />
          <span className="hidden sm:inline">{editLabel}</span>
        </button>
      )}
    </div>
  );
}
