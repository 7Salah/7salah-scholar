import React, { useEffect, useState } from "react";
import { GraduationCap } from "lucide-react";

interface SplashIntroProps {
  emblemSrc: string;
}

const SESSION_SHOWN_KEY = "7s_intro_shown_v1";

/**
 * Lightweight 1.2s-1.55s GPU-only (transform + opacity) intro overlay.
 * Never blocks on network/Firebase/API fetches and automatically unmounts.
 */
export const SplashIntro: React.FC<SplashIntroProps> = ({ emblemSrc }) => {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      if (window.sessionStorage.getItem(SESSION_SHOWN_KEY) === "1") {
        return false;
      }
    } catch {
      // Ignore storage access failures
    }
    return true;
  });
  const [exiting, setExiting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!visible) return;
    try {
      window.sessionStorage.setItem(SESSION_SHOWN_KEY, "1");
    } catch {
      // Ignore storage errors
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const holdMs = reducedMotion ? 120 : 1220;
    const fadeMs = reducedMotion ? 120 : 300;

    const fadeTimer = window.setTimeout(() => {
      setExiting(true);
    }, holdMs);

    const hideTimer = window.setTimeout(() => {
      setVisible(false);
    }, holdMs + fadeMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      onClick={() => {
        setExiting(true);
        window.setTimeout(() => setVisible(false), 200);
      }}
      style={{
        opacity: exiting ? 0 : 1,
        transform: exiting ? "scale(1.03) translateY(-6px)" : "scale(1) translateY(0)",
        transition: "opacity 280ms cubic-bezier(0.16, 1, 0.3, 1), transform 280ms cubic-bezier(0.16, 1, 0.3, 1)",
        willChange: "opacity, transform"
      }}
      className={`fixed inset-0 z-[90] flex flex-col items-center justify-center gap-3.5 px-6 bg-[var(--bg-page)] select-none ${
        exiting ? "pointer-events-none" : "pointer-events-auto"
      }`}
    >
      <div
        className="w-20 h-20 sm:w-24 sm:h-24 rounded-[22px] overflow-hidden border-2 border-[#D4AE74] bg-[#0A1938] shadow-lg flex items-center justify-center"
        style={{
          animation: "splashEmblemPop 420ms cubic-bezier(0.16, 1, 0.3, 1) both",
          willChange: "transform, opacity"
        }}
      >
        {!imgFailed && emblemSrc ? (
          <img
            src={emblemSrc}
            alt=""
            width={96}
            height={96}
            decoding="async"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <GraduationCap className="w-10 h-10 text-[#F4D992]" aria-hidden="true" />
        )}
      </div>
      <div
        className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--text-primary)]"
        style={{
          animation: "splashTextFade 480ms cubic-bezier(0.16, 1, 0.3, 1) 80ms both",
          willChange: "transform, opacity"
        }}
      >
        7Salah Scholar
      </div>
    </div>
  );
};
