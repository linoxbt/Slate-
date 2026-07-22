"use client";

import { trpc } from "@/lib/trpc";
import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { usdCompact } from "@/lib/format";

const buckets = [
  { key: "prime", label: "Prime", match: (r: string) => r.startsWith("A") || r === "B1", color: "bg-mint" },
  { key: "standard", label: "Standard", match: (r: string) => r === "B2" || r === "C1", color: "bg-info" },
  { key: "subprime", label: "Subprime", match: (r: string) => r === "C2", color: "bg-amber" },
  { key: "delinquent", label: "Delinquent", match: (r: string) => r === "D", color: "bg-rust" },
] as const;

export function PortfolioHealth() {
  const market = trpc.market.list.useQuery(undefined, { refetchInterval: 20_000 });

  if (market.isLoading) return <Skeleton className="h-48" />;
  if (market.error) {
    return <ErrorState title="Portfolio health unavailable" error={market.error.message} />;
  }
  if (!market.data?.length) {
    return (
      <EmptyState
        title="No portfolio yet"
        body="Tranche exposure appears once agents have scored limits and open debt."
      />
    );
  }

  const totals = buckets.map((b) => {
    const rows = market.data!.filter((a) => a.rating && b.match(a.rating));
    // Delinquent bucket also includes frozen agents regardless of letter grade.
    const extra =
      b.key === "delinquent"
        ? market.data!.filter((a) => a.frozen || a.status === "frozen" || a.status === "delinquent")
        : [];
    const set = new Map<string, (typeof market.data)[0]>();
    for (const r of [...rows, ...extra]) set.set(r.agentId, r);
    const agents = [...set.values()];
    const exposure = agents.reduce((s, a) => s + (a.currentDebtUsdc ?? 0), 0);
    return { ...b, count: agents.length, exposure };
  });

  const sum = totals.reduce((s, t) => s + t.exposure, 0) || 1;

  return (
    <Card>
      <Eyebrow>Portfolio health</Eyebrow>
      <div className="mt-1 text-sm font-medium text-ink">Exposure by tranche</div>
      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-elevated">
        {totals.map((t) => (
          <div
            key={t.key}
            className={`${t.color} transition-all`}
            style={{ width: `${(t.exposure / sum) * 100}%` }}
            title={`${t.label}: ${usdCompact(t.exposure)}`}
          />
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {totals.map((t) => (
          <li key={t.key} className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-ink-muted">
              <span className={`h-2 w-2 rounded-full ${t.color}`} />
              {t.label}
              <span className="font-mono text-[11px] text-ink-faint">{t.count}</span>
            </div>
            <div className="font-mono text-ink">{usdCompact(t.exposure)}</div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
