import React from "react";

/** فيينو — فنك 2D أصلي: أذنان كبيرتان، وشاح فيروزي بنجمة صفراء. */
export const FinoMascot: React.FC<{ className?: string; mood?: "wave" | "study" | "celebrate" }> = ({
  className = "w-24 h-24",
  mood = "wave"
}) => (
  <svg viewBox="0 0 200 200" className={className} role="img" aria-label="فيينو">
    {/* ears */}
    <ellipse cx="48" cy="52" rx="26" ry="46" fill="#FF8A3D" transform="rotate(-18 48 52)" />
    <ellipse cx="152" cy="52" rx="26" ry="46" fill="#FF8A3D" transform="rotate(18 152 52)" />
    <ellipse cx="50" cy="56" rx="14" ry="32" fill="#FFD1DC" transform="rotate(-18 50 56)" />
    <ellipse cx="150" cy="56" rx="14" ry="32" fill="#FFD1DC" transform="rotate(18 150 56)" />
    <path d="M30 22 Q48 6 62 20 Q48 30 30 22Z" fill="#7C4A21" />
    <path d="M170 22 Q152 6 138 20 Q152 30 170 22Z" fill="#7C4A21" />
    {/* head */}
    <ellipse cx="100" cy="108" rx="58" ry="52" fill="#FF9E4F" />
    <ellipse cx="100" cy="132" rx="34" ry="26" fill="#FFF3E0" />
    {/* cheeks */}
    <circle cx="58" cy="122" r="9" fill="#FFB3C1" opacity="0.85" />
    <circle cx="142" cy="122" r="9" fill="#FFB3C1" opacity="0.85" />
    {/* eyes */}
    {mood === "celebrate" ? (
      <>
        <path d="M66 104 Q76 94 86 104" stroke="#3B2314" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M114 104 Q124 94 134 104" stroke="#3B2314" strokeWidth="5" fill="none" strokeLinecap="round" />
      </>
    ) : (
      <>
        <circle cx="76" cy="102" r="8" fill="#3B2314" />
        <circle cx="124" cy="102" r="8" fill="#3B2314" />
        <circle cx="79" cy="99" r="2.6" fill="#fff" />
        <circle cx="127" cy="99" r="2.6" fill="#fff" />
      </>
    )}
    {/* nose + mouth */}
    <ellipse cx="100" cy="124" rx="7" ry="5" fill="#3B2314" />
    <path d="M88 138 Q100 148 112 138" stroke="#3B2314" strokeWidth="4" fill="none" strokeLinecap="round" />
    {/* scarf */}
    <path d="M52 152 Q100 172 148 152 L142 172 Q100 190 58 172Z" fill="#14B8A6" />
    <path d="M132 166 L146 192 L124 188 L122 168Z" fill="#0D9488" />
    <path d="M100 160 l3.2 6.5 7.1 1 -5.1 5 1.2 7 -6.4-3.4 -6.4 3.4 1.2-7 -5.1-5 7.1-1Z" fill="#FFC93C" />
    {mood === "wave" && (
      <path d="M152 128 Q176 112 172 88" stroke="#FF8A3D" strokeWidth="13" fill="none" strokeLinecap="round" />
    )}
    {mood === "celebrate" && (
      <>
        <circle cx="26" cy="96" r="5" fill="#FFC93C" />
        <circle cx="176" cy="80" r="5" fill="#8B5CF6" />
        <rect x="160" y="116" width="9" height="9" rx="2" fill="#14B8A6" transform="rotate(24 164 120)" />
        <rect x="28" y="132" width="9" height="9" rx="2" fill="#FF8A3D" transform="rotate(-18 32 136)" />
      </>
    )}
  </svg>
);
