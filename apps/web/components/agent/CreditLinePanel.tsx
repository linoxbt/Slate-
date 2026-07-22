"use client";

import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { usd } from "@/lib/format";

export function CreditLinePanel({
  limitUsdc,
  debtUsdc,
  active,
  skimBps,
}: {
  limitUsdc: number | null;
  debtUsdc: number | null;
  active: boolean | null;
  skimBps: number | null;
}) {
  const limit = limitUsdc ?? 0;
  const debt = debtUsdc ?? 0;
  const available = Math.max(0, limit - debt);

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <Eyebrow>Limit</Eyebrow>
          <div className="mt-2 font-mono text-xl text-ink">{usd(limit)}</div>
        </Card>
        <Card>
          <Eyebrow>Drawn / debt</Eyebrow>
          <div className="mt-2 font-mono text-xl text-ink">{usd(debt)}</div>
        </Card>
        <Card>
          <Eyebrow>Available</Eyebrow>
          <div className="mt-2 font-mono text-xl text-ink">{usd(available)}</div>
        </Card>
      </div>
      {active && skimBps !== null ? (
        <div className="rounded-card border border-amber/30 bg-amber/10 px-4 py-3 text-sm text-amber-soft">
          Auto-repayment active — {skimBps / 100}% of each inbound settlement is skimmed to debt via{" "}
          <span className="font-mono">RepaymentRouter</span>.
        </div>
      ) : (
        <div className="rounded-card border border-border bg-elevated/50 px-4 py-3 text-sm text-ink-muted">
          No open credit line right now. Limit and debt still reflect the last oracle / position reads.
        </div>
      )}
    </div>
  );
}
