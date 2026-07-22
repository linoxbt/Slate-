"use client";

import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { agentInitials, statusLabel, truncateAddr, usd, compact, pct } from "@/lib/format";
import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { RatingChip } from "@/components/ui/RatingChip";
import { Pill } from "@/components/ui/Pill";
import { Bar } from "@/components/ui/Bar";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";

function pillTone(label: string): string {
  if (label === "Delinquent") return "delinquent";
  if (label === "High util") return "high";
  if (label === "Thin file") return "thin";
  return "healthy";
}

export function CreditMarketTable() {
  const q = trpc.market.list.useQuery(undefined, { refetchInterval: 15_000 });

  return (
    <Card padded={false} className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <Eyebrow>Credit market</Eyebrow>
          <div className="mt-1 text-sm font-medium text-ink">Agents with live scores</div>
        </div>
        <Link href="/agents" className="text-xs text-amber hover:text-amber-soft">
          View all →
        </Link>
      </div>

      {q.isLoading ? (
        <div className="p-5">
          <SkeletonRows rows={6} />
        </div>
      ) : q.error ? (
        <div className="p-5">
          <ErrorState
            title="Market list unavailable"
            error={q.error.message}
            fix="Check that the API can reach Postgres and anvil."
          />
        </div>
      ) : !q.data?.length ? (
        <div className="p-5">
          <EmptyState
            title="No credit lines yet"
            body="Register an agent to begin building its file. Run the agent-runner swarm against anvil to seed real history."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-border font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                <th className="px-5 py-3 font-normal">Agent</th>
                <th className="px-3 py-3 font-normal">Rating</th>
                <th className="px-3 py-3 font-normal">Score</th>
                <th className="px-3 py-3 font-normal">Limit</th>
                <th className="px-3 py-3 font-normal">Drawn</th>
                <th className="px-3 py-3 font-normal">Util</th>
                <th className="px-5 py-3 font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((row) => {
                const label = statusLabel(row.status, row.utilizationPct, row.rating);
                return (
                  <tr key={row.agentId} className="border-b border-border/60 transition hover:bg-elevated/50">
                    <td className="px-5 py-3">
                      <Link href={`/agents/${row.agentId}`} className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-elevated font-mono text-[11px] text-ink-muted">
                          {agentInitials(row.agentId, row.wallet)}
                        </div>
                        <div>
                          <div className="font-medium text-ink">Agent #{row.agentId}</div>
                          <div className="font-mono text-[11px] text-ink-faint">{truncateAddr(row.wallet)}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <RatingChip rating={row.rating} />
                    </td>
                    <td className="px-3 py-3 font-mono tabular text-ink">{row.score ?? "—"}</td>
                    <td className="px-3 py-3 font-mono tabular text-ink-muted">{usd(row.limitUsdc)}</td>
                    <td className="px-3 py-3 font-mono tabular text-ink-muted">
                      {usd(row.currentDebtUsdc ?? row.drawnUsdc)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="w-24">
                        <div className="mb-1 font-mono text-[11px] text-ink-faint">
                          {pct(row.utilizationPct, 1)}
                        </div>
                        <Bar
                          value={row.utilizationPct ?? 0}
                          tone={(row.utilizationPct ?? 0) >= 80 ? "rust" : "amber"}
                        />
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <Pill tone={pillTone(label)}>{label}</Pill>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="hidden">{compact(q.data.length)}</div>
        </div>
      )}
    </Card>
  );
}
