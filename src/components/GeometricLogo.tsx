import React from "react";

interface GeometricLogoProps {
  className?: string;
  size?: number;
  title?: string;
}

/**
 * Geometric student-collaboration emblem in Deep Navy (#050A2E) & Gold (#D4AE74),
 * intentionally free of digits ("7") or any typography.
 */
export const GeometricLogo: React.FC<GeometricLogoProps> = ({
  className = "",
  size = 40,
  title = "Academic Collaboration Emblem"
}) => {
  const uid = React.useId().replace(/:/g, "");
  const goldGradId = `schGold_${uid}`;
  const navyGradId = `schNavy_${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label={title}
      className={className}
    >
      <defs>
        <linearGradient id={goldGradId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4D992" />
          <stop offset="55%" stopColor="#D4AE74" />
          <stop offset="100%" stopColor="#B8873D" />
        </linearGradient>
        <linearGradient id={navyGradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E1546" />
          <stop offset="100%" stopColor="#050A2E" />
        </linearGradient>
      </defs>

      {/* Navy hexagon-rounded badge base */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${navyGradId})`} stroke="#D4AE74" strokeWidth="2" />

      {/* Outer subtle geometric collaboration halo */}
      <circle cx="32" cy="32" r="21" fill="none" stroke="rgba(212, 174, 116, 0.25)" strokeWidth="1.2" />

      {/* Two collaborative scholarly nodes / heads */}
      <circle cx="22.5" cy="21.5" r="4.2" fill={`url(#${goldGradId})`} />
      <circle cx="41.5" cy="21.5" r="4.2" fill="#FFFFFF" />

      {/* Interlocking collaborative arms + open book V-bridge */}
      <path
        d="M14.5 41.5C14.5 34.2 18.8 30 24.5 30C28.2 30 30.8 32 32 34.4C33.2 32 35.8 30 39.5 30C45.2 30 49.5 34.2 49.5 41.5"
        fill="none"
        stroke={`url(#${goldGradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Shared open book / diamond keystone connecting both learners */}
      <path
        d="M19 42.5L32 48L45 42.5"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon points="32,27 35.2,30.2 32,33.4 28.8,30.2" fill={`url(#${goldGradId})`} />
    </svg>
  );
};
