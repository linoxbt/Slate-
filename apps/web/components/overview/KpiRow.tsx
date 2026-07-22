"use client";

import { trpc } from "@/lib/trpc";
import { usdCompact, pct, compact } from "@/lib/format";
import { Kpi } from "@/components/ui/Kpi";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";

export function KpiRow() {
  const q = trpc.protocol.overview.useQuery(undefined, { refetchInterval: 15_000 });

  if (q.isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }

  if (q.error || !q.data) {
    return (
      <ErrorState
        title="Could not load protocol KPIs"
        error={q.error?.message ?? "No data"}
        fix="Confirm apps/api is running on NEXT_PUBLIC_API_URL and Postgres has been backfilled."
      />
    );
  }

  const d = q.data;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <Kpi label="TVL" value={usdCompact(d.tvl.value)} deltaPct={d.tvl.deltaPct} />
      <Kpi label="Credit extended" value={usdCompact(d.creditExtended.value)} deltaPct={d.creditExtended.deltaPct} />
      <Kpi label="Active lines" value={compact(d.activeLines.value)} deltaPct={d.activeLines.deltaPct} />
      <Kpi label="Default rate" value={pct(d.defaultRate.value)} deltaPct={d.defaultRate.deltaPct} />
      <Kpi label="Supply APY" value={pct(d.supplyApy.value, 4)} deltaPct={d.supplyApy.deltaPct} />
      <Kpi label="Avg score" value={compact(d.avgScore.value, 0)} deltaPct={d.avgScore.deltaPct} hint={`${d.agentCount} agents`} />
    </div>
  );
}
