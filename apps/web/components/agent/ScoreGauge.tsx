"use client";

import { useEffect, useState } from "react";
import { RatingChip } from "@/components/ui/RatingChip";

export function ScoreGauge({ score, rating }: { score: number; rating: string | null }) {
  const clamped = Math.max(0, Math.min(1000, score));
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setProgress(clamped / 1000);
      return;
    }
    const t = requestAnimationFrame(() => setProgress(clamped / 1000));
    return () => cancelAnimationFrame(t);
  }, [clamped]);

  // Arc from 135° to 405° (270° sweep)
  const r = 72;
  const c = 2 * Math.PI * r;
  const sweep = 0.75; // 270/360
  const dash = c * sweep;
  const offset = dash * (1 - progress);

  const color =
    clamped >= 720 ? "#5FB98A" : clamped >= 560 ? "#EAB24C" : clamped >= 500 ? "#EAB24C" : "#DA6A55";

  return (
    <div className="relative flex flex-col items-center">
      <svg width="200" height="160" viewBox="0 0 200 160" className="overflow-visible">
        <g transform="translate(100, 95)">
          <circle
            r={r}
            fill="none"
            stroke="#1A2130"
            strokeWidth="12"
            strokeDasharray={`${dash} ${c}`}
            strokeLinecap="round"
            transform="rotate(135)"
          />
          <circle
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="12"
            strokeDasharray={`${dash} ${c}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform="rotate(135)"
            style={{ transition: "stroke-dashoffset 900ms ease-out" }}
          />
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-4">
        <div className="font-mono text-4xl font-semibold tracking-tight text-ink tabular">{clamped}</div>
        <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint">Score / 1000</div>
        <div className="mt-2">
          <RatingChip rating={rating} />
        </div>
      </div>
    </div>
  );
}
