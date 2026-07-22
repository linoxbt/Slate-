"use client";

import { trpc } from "@/lib/trpc";
import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Skeleton } from "@/components/ui/Skeleton";
import { pct, usd } from "@/lib/format";

export function UtilizationBar() {
  const q = trpc.pool.state.useQuery();
  if (q.isLoading) return <Skeleton className="h-36" />;
  if (!q.data) return null;
  const d = q.data;
  const util = Math.min(100, d.utilizationPct);
  const idle = Math.max(0, 100 - util);

  return (
    <Card>
      <Eyebrow>Pool utilization</Eyebrow>
      <div className="mt-1 text-sm font-medium text-ink">Deployed vs idle reserve</div>
      <div className="mt-4 flex h-4 overflow-hidden rounded-full bg-elevated">
        <div className="bg-amber transition-all" style={{ width: `${util}%` }} />
        <div className="bg-info/40 transition-all" style={{ width: `${idle}%` }} />
      </div>
      <div className="mt-3 flex justify-between text-xs text-ink-muted">
        <span>
          Deployed <span className="font-mono text-ink">{usd(d.totalBorrowedUsdc)}</span> ({pct(util)})
        </span>
        <span>
          Assets <span className="font-mono text-ink">{usd(d.totalAssetsUsdc)}</span>
        </span>
      </div>
      <div className="mt-2 text-xs text-ink-faint">
        Reserve balance <span className="font-mono">{usd(d.reserveBalanceUsdc)}</span>
      </div>
    </Card>
  );
}
