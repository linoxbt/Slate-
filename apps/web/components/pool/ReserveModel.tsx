"use client";

import { trpc } from "@/lib/trpc";
import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { compact } from "@/lib/format";

function rayPct(ray: string): string {
  const n = Number(ray);
  if (!Number.isFinite(n)) return "—";
  return `${((n / 1e27) * 100).toFixed(2)}%`;
}

export function ReserveModel() {
  const q = trpc.pool.state.useQuery();
  if (q.isLoading) return <Skeleton className="h-48" />;
  if (q.error || !q.data) {
    return <ErrorState title="Risk params unavailable" error={q.error?.message ?? "No data"} />;
  }
  const p = q.data.riskParams;
  const rows = [
    { k: "Base rate", v: rayPct(p.baseRateRay) },
    { k: "Slope 1", v: rayPct(p.slope1Ray) },
    { k: "Slope 2", v: rayPct(p.slope2Ray) },
    { k: "Optimal util", v: rayPct(p.optimalUtilRay) },
    { k: "Reserve factor", v: rayPct(p.reserveFactorRay) },
    { k: "Concentration cap", v: `${compact(p.concentrationCapBps)} bps` },
    { k: "Delinquency grace", v: `${p.delinquencyGraceEpochs} epochs` },
  ];

  return (
    <Card>
      <Eyebrow>Reserve model</Eyebrow>
      <div className="mt-1 text-sm font-medium text-ink">ProtocolController.params</div>
      <dl className="mt-4 space-y-2">
        {rows.map((r) => (
          <div key={r.k} className="flex justify-between gap-4 text-sm">
            <dt className="text-ink-muted">{r.k}</dt>
            <dd className="font-mono text-ink">{r.v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
