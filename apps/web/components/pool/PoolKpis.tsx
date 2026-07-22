"use client";

import { trpc } from "@/lib/trpc";
import { Kpi } from "@/components/ui/Kpi";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { pct, usdCompact } from "@/lib/format";

export function PoolKpis() {
  const q = trpc.pool.state.useQuery(undefined, { refetchInterval: 15_000 });
  if (q.isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }
  if (q.error || !q.data) {
    return <ErrorState title="Pool KPIs unavailable" error={q.error?.message ?? "No data"} />;
  }
  const d = q.data;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Kpi label="Total assets" value={usdCompact(d.totalAssetsUsdc)} />
      <Kpi label="Total borrowed" value={usdCompact(d.totalBorrowedUsdc)} />
      <Kpi label="Utilization" value={pct(d.utilizationPct)} />
      <Kpi label="Supply APY" value={pct(d.supplyApyPct, 4)} />
    </div>
  );
}
