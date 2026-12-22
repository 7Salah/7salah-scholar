import React from "react";

/** فيينو — فنك صحراوي جزائري 2D: فراء رملي فاتح، أذنان ضخمتان ورديتا الداخل،
 *  وجه صغير مستدير، عيون كبيرة، خدود وردية، ذيل بطرف بني، وشاح فيروزي بنجمة. */
export const FinoMascot: React.FC<{ className?: string; mood?: "wave" | "study" | "celebrate" }> = ({
  className = "w-24 h-24",
  mood = "wave"
}) => (
  <svg viewBox="0 0 220 220" className={className} role="img" aria-label="فيينو الفنك">
    {/* tail with brown tip */}
    <path d="M168 158 Q214 150 206 104 Q202 78 182 84 Q196 104 188 128 Q182 146 162 146Z" fill="#EFD3A1" />
    <path d="M206 104 Q202 78 182 84 Q192 96 194 112 Q202 112 206 104Z" fill="#6B4A2F" />
    {/* huge ears */}
    <path d="M62 92 Q18 78 22 26 Q24 4 44 12 Q78 26 84 74Z" fill="#F2D5A0" />
    <path d="M158 92 Q202 78 198 26 Q196 4 176 12 Q142 26 136 74Z" fill="#F2D5A0" />
    <path d="M60 80 Q34 66 36 32 Q38 20 48 26 Q68 38 72 68Z" fill="#FFB7C9" />
    <path d="M160 80 Q186 66 184 32 Q182 20 172 26 Q152 38 148 68Z" fill="#FFB7C9" />
    <path d="M22 26 Q24 4 44 12 Q34 20 30 34Z" fill="#6B4A2F" />
    <path d="M198 26 Q196 4 176 12 Q186 20 190 34Z" fill="#6B4A2F" />
    {/* small round head */}
    <ellipse cx="110" cy="118" rx="56" ry="50" fill="#F6DCAC" />
    <ellipse cx="110" cy="140" rx="32" ry="24" fill="#FFF8EA" />
    {/* cheeks */}
    <ellipse cx="70" cy="132" rx="11" ry="7" fill="#FFAFBE" opacity="0.9" />
    <ellipse cx="150" cy="132" rx="11" ry="7" fill="#FFAFBE" opacity="0.9" />
    {/* big eyes */}
    {mood === "celebrate" ? (
      <>
        <path d="M76 112 Q87 100 98 112" stroke="#5B3427" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M122 112 Q133 100 144 112" stroke="#5B3427" strokeWidth="6" fill="none" strokeLinecap="round" />
      </>
    ) : (
      <>
        <ellipse cx="87" cy="112" rx="10" ry="13" fill="#7C2D3E" />
        <ellipse cx="133" cy="112" rx="10" ry="13" fill="#7C2D3E" />
        <circle cx="90" cy="107" r="3.6" fill="#fff" />
        <circle cx="136" cy="107" r="3.6" fill="#fff" />
        <circle cx="84" cy="117" r="1.8" fill="#fff" opacity="0.85" />
        <circle cx="130" cy="117" r="1.8" fill="#fff" opacity="0.85" />
      </>
    )}
    {/* nose + mouth */}
    <ellipse cx="110" cy="132" rx="6" ry="4.5" fill="#5B3427" />
    <path d="M98 145 Q110 155 122 145" stroke="#5B3427" strokeWidth="4" fill="none" strokeLinecap="round" />
    {/* body + paws */}
    <ellipse cx="110" cy="190" rx="42" ry="24" fill="#F2D5A0" />
    <ellipse cx="110" cy="194" rx="24" ry="16" fill="#FFF8EA" />
    <ellipse cx="82" cy="208" rx="13" ry="7" fill="#FFF8EA" />
    <ellipse cx="138" cy="208" rx="13" ry="7" fill="#FFF8EA" />
    {/* teal scarf with star */}
    <path d="M66 160 Q110 178 154 160 L148 180 Q110 196 72 180Z" fill="#14B8A6" />
    <path d="M140 174 L156 202 L132 196 L130 176Z" fill="#0D9488" />
    <path d="M110 166 l3.4 6.9 7.6 1.1 -5.5 5.4 1.3 7.6 -6.8-3.6 -6.8 3.6 1.3-7.6 -5.5-5.4 7.6-1.1Z" fill="#FFC93C" />
    {mood === "wave" && (
      <path d="M158 150 Q186 134 182 106" stroke="#F2D5A0" strokeWidth="15" fill="none" strokeLinecap="round" />
    )}
    {mood === "celebrate" && (
      <>
        <circle cx="24" cy="120" r="6" fill="#FFC93C" />
        <circle cx="198" cy="140" r="6" fill="#8B5CF6" />
        <rect x="186" y="52" width="10" height="10" rx="2" fill="#14B8A6" transform="rotate(24 191 57)" />
        <rect x="18" y="160" width="10" height="10" rx="2" fill="#FF8A3D" transform="rotate(-18 23 165)" />
      </>
    )}
  </svg>
);
