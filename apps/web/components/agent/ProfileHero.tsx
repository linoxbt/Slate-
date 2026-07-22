"use client";

import { ScoreGauge } from "./ScoreGauge";
import { truncateAddr, monoTime } from "@/lib/format";
import { Card } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { Eyebrow } from "@/components/ui/Eyebrow";

export function ProfileHero({
  agentId,
  wallet,
  endpoint,
  registeredAt,
  frozen,
  delinquent,
  score,
  rating,
}: {
  agentId: string;
  wallet: string;
  endpoint: string;
  registeredAt: string;
  frozen: boolean;
  delinquent: boolean;
  score: number | null;
  rating: string | null;
}) {
  return (
    <Card className="grid gap-6 lg:grid-cols-[220px_1fr_auto]">
      <ScoreGauge score={score ?? 0} rating={rating} />
      <div className="flex flex-col justify-center">
        <Eyebrow>Agent profile</Eyebrow>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Agent #{agentId}</h2>
        <div className="mt-3 space-y-1.5 font-mono text-xs text-ink-muted">
          <div>
            <span className="text-ink-faint">wallet </span>
            {truncateAddr(wallet, 8, 6)}
          </div>
          <div className="truncate">
            <span className="text-ink-faint">endpoint </span>
            {endpoint || "—"}
          </div>
          <div>
            <span className="text-ink-faint">registered </span>
            {monoTime(registeredAt)}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {frozen ? <Pill tone="delinquent">Frozen</Pill> : <Pill tone="healthy">Active</Pill>}
          {delinquent ? <Pill tone="delinquent">Delinquent</Pill> : null}
          {rating === "D" ? <Pill tone="thin">Thin file</Pill> : null}
        </div>
      </div>
      <div className="flex flex-col items-end justify-center">
        <Eyebrow>Slate rating</Eyebrow>
        <div className="mt-1 font-mono text-6xl font-semibold tracking-tight text-amber">{rating ?? "—"}</div>
      </div>
    </Card>
  );
}
