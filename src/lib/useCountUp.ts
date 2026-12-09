import { useEffect, useState } from "react";

export function useCountUp(target: number, durationMs = 520): number {
  const safeTarget = Number.isFinite(target) ? Math.max(0, Math.round(target)) : 0;
  const [display, setDisplay] = useState<number>(safeTarget);

  useEffect(() => {
    if (typeof window === "undefined") {
      setDisplay(safeTarget);
      return;
    }
    const reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || safeTarget === 0) {
      setDisplay(safeTarget);
      return;
    }

    let rafId = 0;
    const startVal = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Out-cubic easing for crisp final settle
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (safeTarget - startVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [safeTarget, durationMs]);

  return display;
}
