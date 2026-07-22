"use client";

import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { EmptyState } from "@/components/ui/EmptyState";
import { usd } from "@/lib/format";

export function EarningsChart({
  earnings,
  repayments,
}: {
  earnings: { timestamp: string; grossUsdc: number; skim: string }[];
  repayments: { timestamp: string; principalUsdc: number }[];
}) {
  if (!earnings.length && !repayments.length) {
    return (
      <Card>
        <Eyebrow>Earnings & repayment</Eyebrow>
        <div className="mt-4">
          <EmptyState
            title="No settlement series yet"
            body="Earn through the facilitator and repayments will plot here from real EarningsRouted / Repaid events."
          />
        </div>
      </Card>
    );
  }

  const maxE = Math.max(1, ...earnings.map((e) => e.grossUsdc));
  const maxR = Math.max(1, ...repayments.map((r) => r.principalUsdc));
  const maxY = Math.max(maxE, maxR);

  return (
    <Card>
      <Eyebrow>Earnings & repayment</Eyebrow>
      <div className="mt-1 text-sm font-medium text-ink">On-chain series (not simulated)</div>
      <div className="mt-5 flex h-40 items-end gap-1">
        {earnings.map((e, i) => (
          <div key={`e-${e.timestamp}-${i}`} className="group relative flex flex-1 flex-col items-center justify-end">
            <div
              className="w-full max-w-[18px] rounded-t-sm bg-mint/80 transition group-hover:bg-mint"
              style={{ height: `${(e.grossUsdc / maxY) * 100}%`, minHeight: e.grossUsdc > 0 ? 4 : 0 }}
              title={`${e.timestamp}: earn ${usd(e.grossUsdc)}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-4 text-[11px] text-ink-faint">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-mint" /> Earnings (gross USDC)
        </span>
        <span className="font-mono">
          {earnings.length} earns · {repayments.length} repay events
        </span>
      </div>
    </Card>
  );
}
