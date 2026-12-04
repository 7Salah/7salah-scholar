import { useEffect, useState } from "react";
import { Camera } from "lucide-react";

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

  useEffect(() => {
    setImgFailed(false);
  }, [coverUrl]);

  const showCustomCover = Boolean(coverUrl && !imgFailed);

  return (
    <div
      className="relative w-full h-[200px] md:h-[280px] overflow-hidden select-none"
      style={{
        background:
          "linear-gradient(135deg, #050A2E 0%, #0E1546 54%, #14226B 100%)"
      }}
    >
      {showCustomCover ? (
        <>
          <img
            src={coverUrl}
            alt={userName}
            width={1000}
            height={280}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#050A2E]/65 via-[#050A2E]/15 to-transparent"
          />
        </>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 320"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <defs>
            <radialGradient id="coverGoldGlow" cx="76%" cy="24%" r="55%">
              <stop offset="0%" stopColor="#D4AE74" stopOpacity="0.24" />
              <stop offset="65%" stopColor="#14226B" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#050A2E" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="waveGold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#C99A5B" stopOpacity="0.88" />
              <stop offset="50%" stopColor="#D4AE74" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#E6C994" stopOpacity="0.88" />
            </linearGradient>
          </defs>

          <rect width="1200" height="320" fill="url(#coverGoldGlow)" />

          {/* Subtle academic architectural geometry */}
          <g stroke="#D4AE74" strokeOpacity="0.14" strokeWidth="1.2" fill="none">
            <circle cx="980" cy="86" r="110" />
            <circle cx="980" cy="86" r="175" />
            <circle cx="200" cy="70" r="88" />
            <path d="M0 190 Q 320 125 650 185 T 1200 150" />
          </g>

          {/* Curved warm beige wave along the bottom */}
          <path
            d="M0 264 C 280 218, 520 304, 840 248 C 1020 216, 1130 232, 1200 250 L 1200 320 L 0 320 Z"
            fill="url(#waveGold)"
          />
          <path
            d="M0 282 C 300 238, 560 314, 880 266 C 1040 242, 1140 256, 1200 270 L 1200 320 L 0 320 Z"
            fill="var(--bg-card)"
          />
        </svg>
      )}

      {showCustomCover && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 72"
          preserveAspectRatio="none"
          className="absolute bottom-0 inset-x-0 w-full h-9 md:h-12 pointer-events-none"
        >
          <path
            d="M0 32 C 320 0, 620 64, 920 28 C 1060 12, 1145 24, 1200 36 L 1200 72 L 0 72 Z"
            fill="#D4AE74"
            fillOpacity="0.92"
          />
          <path
            d="M0 44 C 340 16, 640 70, 940 38 C 1070 24, 1150 36, 1200 46 L 1200 72 L 0 72 Z"
            fill="var(--bg-card)"
          />
        </svg>
      )}

      {isOwner && (
        <button
          type="button"
          onClick={onEditCover}
          aria-label={editLabel}
          title={editLabel}
          className="absolute top-3 end-3 z-10 min-h-[44px] min-w-[44px] px-3 rounded-full bg-[#050A2E]/70 hover:bg-[#050A2E]/90 text-white border border-[#D4AE74]/50 backdrop-blur-sm flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Camera className="w-4 h-4 text-[#D4AE74]" aria-hidden="true" />
          <span className="hidden sm:inline">{editLabel}</span>
        </button>
      )}
    </div>
  );
}
