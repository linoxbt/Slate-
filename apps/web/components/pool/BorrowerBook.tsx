"use client";

import { trpc } from "@/lib/trpc";
import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { RatingChip } from "@/components/ui/RatingChip";
import { Bar } from "@/components/ui/Bar";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { usd, compact, pct } from "@/lib/format";

export function BorrowerBook() {
  const q = trpc.pool.state.useQuery();
  if (q.isLoading) {
    return (
      <Card>
        <SkeletonRows rows={8} />
      </Card>
    );
  }
  if (q.error || !q.data) {
    return <ErrorState title="Borrower book unavailable" error={q.error?.message ?? "No data"} />;
  }

  return (
    <Card padded={false}>
      <div className="border-b border-border px-5 py-4">
        <Eyebrow>Borrower book</Eyebrow>
        <div className="mt-1 text-sm font-medium text-ink">By rating tranche</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              <th className="px-5 py-3 font-normal">Tranche</th>
              <th className="px-3 py-3 font-normal">Borrowers</th>
              <th className="px-3 py-3 font-normal">Exposure</th>
              <th className="px-3 py-3 font-normal">Cap</th>
              <th className="px-5 py-3 font-normal">Cap util</th>
            </tr>
          </thead>
          <tbody>
            {q.data.borrowerBook.map((row) => (
              <tr key={row.rating} className="border-b border-border/60">
                <td className="px-5 py-3">
                  <RatingChip rating={row.rating} />
                </td>
                <td className="px-3 py-3 font-mono text-ink">{compact(row.borrowerCount)}</td>
                <td className="px-3 py-3 font-mono text-ink-muted">{usd(row.exposureUsdc)}</td>
                <td className="px-3 py-3 font-mono text-ink-muted">{usd(row.trancheCapUsdc, 0)}</td>
                <td className="px-5 py-3">
                  <div className="w-28">
                    <div className="mb-1 font-mono text-[11px] text-ink-faint">{pct(row.utilizationPct, 1)}</div>
                    <Bar value={row.utilizationPct ?? 0} tone="info" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
