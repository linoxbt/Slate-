"use client";

import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Bar } from "@/components/ui/Bar";

const labels: Record<string, { title: string; detail: string }> = {
  settlementVolume: { title: "Settlement volume", detail: "Lifetime settled USDC (log-scaled)" },
  onTimeRepayment: { title: "On-time repayment", detail: "Debt episodes closed inside grace" },
  counterpartyDiversity: { title: "Counterparty diversity", detail: "Distinct payers contributing earnings" },
  accountAge: { title: "Account age", detail: "History depth toward age ceiling" },
  earningsVelocity: { title: "Earnings velocity", detail: "Recent settlement cadence" },
  disputeRate: { title: "Dispute rate", detail: "Open/resolved disputes vs volume" },
};

export function ScoreComposition({
  breakdown,
}: {
  breakdown: Record<string, { points: number; max: number }>;
}) {
  return (
    <Card>
      <Eyebrow>Score composition</Eyebrow>
      <div className="mt-1 text-sm font-medium text-ink">Six underwriting signals</div>
      <ul className="mt-5 space-y-4">
        {Object.entries(breakdown).map(([key, { points, max }]) => {
          const meta = labels[key] ?? { title: key, detail: "" };
          return (
            <li key={key}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <div>
                  <div className="text-sm text-ink">{meta.title}</div>
                  <div className="text-[11px] text-ink-faint">{meta.detail}</div>
                </div>
                <div className="font-mono text-xs text-ink-muted">
                  {points}/{max}
                </div>
              </div>
              <Bar value={points} max={max} tone="amber" />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
