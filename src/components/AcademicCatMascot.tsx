import React from "react";

export type CatMascotMood = "loading" | "celebrate" | "empty";

interface AcademicCatMascotProps {
  mood?: CatMascotMood;
  caption?: string;
  subcaption?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Playful Academic Cat Mascot ("القط الأكاديمي المرح")
 * Lightweight inline vector graphic matching 7Salah Scholar's deep navy, electric blue & gold palette.
 * Zero text/numerals baked into artwork; GPU-safe subtle transforms respecting reduced motion.
 */
export const AcademicCatMascot: React.FC<AcademicCatMascotProps> = ({
  mood = "loading",
  caption,
  subcaption,
  compact = false,
  className = ""
}) => {
  const sizeClass = compact ? "w-16 h-16" : "w-24 h-24 sm:w-28 sm:h-28";

  return (
    <div className={`flex flex-col items-center justify-center text-center select-none ${className}`}>
      <div
        className={`relative ${sizeClass} flex items-center justify-center ${
          mood === "celebrate"
            ? "motion-safe:animate-[bounce_1.3s_ease-in-out_2]"
            : mood === "loading"
              ? "motion-safe:animate-[pulse_1.8s_ease-in-out_infinite]"
              : ""
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 128 128" fill="none" className="w-full h-full drop-shadow-md">
          <defs>
            <linearGradient id="catBgGrad" x1="12" y1="8" x2="116" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#14226B" />
              <stop offset="100%" stopColor="#050A2E" />
            </linearGradient>
            <linearGradient id="goldGrad" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F4D992" />
              <stop offset="55%" stopColor="#D4AE74" />
              <stop offset="100%" stopColor="#C99A5B" />
            </linearGradient>
          </defs>

          {/* Soft circular badge frame */}
          <circle cx="64" cy="66" r="54" fill="url(#catBgGrad)" stroke="url(#goldGrad)" strokeWidth="2.5" />

          {/* Celebration sparkles / loading stars */}
          {mood === "celebrate" && (
            <>
              <path d="M22 36L24.5 41.5L30 44L24.5 46.5L22 52L19.5 46.5L14 44L19.5 41.5L22 36Z" fill="#F4D992" />
              <path d="M107 34L109 38.5L113.5 40.5L109 42.5L107 47L105 42.5L100.5 40.5L105 38.5L107 34Z" fill="#F4D992" />
              <circle cx="30" cy="84" r="3" fill="#D4AE74" />
              <circle cx="101" cy="78" r="2.5" fill="#F7EEDD" />
            </>
          )}
          {mood === "loading" && (
            <>
              <circle cx="24" cy="46" r="2.5" fill="#F4D992" opacity="0.85" />
              <circle cx="104" cy="48" r="2.5" fill="#D4AE74" opacity="0.85" />
              <circle cx="96" cy="30" r="1.8" fill="#F7EEDD" opacity="0.7" />
            </>
          )}

          {/* Cat Ears */}
          <path d="M36 56L33 28L54 44Z" fill="#F7EEDD" stroke="#D4AE74" strokeWidth="2" strokeLinejoin="round" />
          <path d="M92 56L95 28L74 44Z" fill="#F7EEDD" stroke="#D4AE74" strokeWidth="2" strokeLinejoin="round" />
          <path d="M40 50L38 35L50 44Z" fill="#E8C290" />
          <path d="M88 50L90 35L78 44Z" fill="#E8C290" />

          {/* Graduation Mortarboard Cap */}
          <polygon points="64,14 94,25 64,36 34,25" fill="#0E1546" stroke="url(#goldGrad)" strokeWidth="2" strokeLinejoin="round" />
          <path d="M48 31V39C48 41.5 55 44 64 44C73 44 80 41.5 80 39V31" fill="#14226B" stroke="#D4AE74" strokeWidth="1.6" />
          {/* Cap Tassel */}
          <path d="M88 27V39" stroke="#F4D992" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="88" cy="41" r="2.6" fill="#F4D992" />

          {/* Cat Head */}
          <ellipse cx="64" cy="69" rx="30" ry="25" fill="#F7EEDD" />

          {/* Cheek blushes */}
          <ellipse cx="44" cy="73" rx="4.5" ry="2.6" fill="#F3A683" opacity="0.65" />
          <ellipse cx="84" cy="73" rx="4.5" ry="2.6" fill="#F3A683" opacity="0.65" />

          {/* Academic Gold Glasses */}
          <circle cx="52" cy="65" r="8.5" stroke="#C99A5B" strokeWidth="2.2" fill="#FFFFFF" fillOpacity="0.35" />
          <circle cx="76" cy="65" r="8.5" stroke="#C99A5B" strokeWidth="2.2" fill="#FFFFFF" fillOpacity="0.35" />
          <path d="M60.5 65H67.5" stroke="#C99A5B" strokeWidth="2.2" strokeLinecap="round" />

          {/* Eyes per mood */}
          {mood === "celebrate" ? (
            <>
              <path d="M47.5 65.5C49 62.5 54 62.5 56 65.5" stroke="#050A2E" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="76" cy="65" r="3.1" fill="#050A2E" />
              <circle cx="77" cy="63.8" r="1.1" fill="#FFFFFF" />
            </>
          ) : mood === "empty" ? (
            <>
              <circle cx="52" cy="64.5" r="3.1" fill="#050A2E" />
              <circle cx="76" cy="64.5" r="3.1" fill="#050A2E" />
              <circle cx="53.1" cy="63.3" r="1.1" fill="#FFFFFF" />
              <circle cx="77.1" cy="63.3" r="1.1" fill="#FFFFFF" />
            </>
          ) : (
            <>
              <circle cx="52" cy="65" r="3.2" fill="#050A2E" />
              <circle cx="76" cy="65" r="3.2" fill="#050A2E" />
              <circle cx="53.2" cy="63.6" r="1.1" fill="#FFFFFF" />
              <circle cx="77.2" cy="63.6" r="1.1" fill="#FFFFFF" />
            </>
          )}

          {/* Nose & Mouth */}
          <polygon points="61.5,71 66.5,71 64,74" fill="#D97B72" />
          {mood === "celebrate" ? (
            <path d="M58 76.5C60 79.5 63 79.5 64 76C65 79.5 68 79.5 70 76.5" stroke="#050A2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          ) : mood === "empty" ? (
            <path d="M59 77C61 78.2 63 77.5 64 75.5C65 77.5 67 78.2 69 77" stroke="#050A2E" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <path d="M58.5 76C60.5 78.5 63 78.5 64 75.5C65 78.5 67.5 78.5 69.5 76" stroke="#050A2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          )}

          {/* Whiskers */}
          <path d="M35 67L43 68M34 72L42 72" stroke="#9AA5C4" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M93 67L85 68M94 72L86 72" stroke="#9AA5C4" strokeWidth="1.6" strokeLinecap="round" />

          {/* Tiny Open Scholarly Book / Celebrating Paw */}
          {mood === "celebrate" ? (
            <g>
              <ellipse cx="96" cy="91" rx="8.5" ry="7.5" fill="#F7EEDD" stroke="#D4AE74" strokeWidth="1.8" />
              <circle cx="93.5" cy="87.5" r="1.6" fill="#E8C290" />
              <circle cx="97" cy="86.5" r="1.6" fill="#E8C290" />
              <circle cx="100" cy="88.5" r="1.6" fill="#E8C290" />
            </g>
          ) : (
            <g>
              <path d="M40 94L64 99L88 94V109L64 114L40 109V94Z" fill="#0E1546" stroke="url(#goldGrad)" strokeWidth="2" strokeLinejoin="round" />
              <path d="M64 99V114" stroke="#D4AE74" strokeWidth="1.8" />
              <path d="M45 99L59 102M45 104L59 107M83 99L69 102M83 104L69 107" stroke="#F7EEDD" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
            </g>
          )}
        </svg>
      </div>

      {caption && (
        <p className="mt-2.5 text-sm font-extrabold text-white leading-snug max-w-xs">{caption}</p>
      )}
      {subcaption && (
        <p className="mt-1 text-xs font-medium text-[#C5D1EE] leading-relaxed max-w-xs">
          {subcaption}
        </p>
      )}
    </div>
  );
};
