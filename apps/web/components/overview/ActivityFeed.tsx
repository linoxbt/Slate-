"use client";

import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { subscribeActivity, type ActivitySseEvent } from "@/lib/sse";
import { getApiBaseUrl } from "@/lib/env";
import { monoTime, usd } from "@/lib/format";
import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";

function kindMeta(kind: string): { label: string; color: string } {
  switch (kind) {
    case "draw":
      return { label: "Credit drawn", color: "bg-amber" };
    case "repayment":
      return { label: "Auto-repayment", color: "bg-mint" };
    case "score":
      return { label: "Score updated", color: "bg-info" };
    case "onboarded":
      return { label: "Agent onboarded", color: "bg-ink-faint" };
    case "earn":
      return { label: "Earnings settled", color: "bg-mint" };
    case "settlement":
      return { label: "Settlement", color: "bg-info" };
    default:
      return { label: kind, color: "bg-ink-faint" };
  }
}

function amountLabel(amount: string | null): string {
  if (!amount) return "";
  const n = Number(amount) / 1e6;
  if (!Number.isFinite(n)) return "";
  return usd(n);
}

export function ActivityFeed() {
  const initial = trpc.protocol.activity.useQuery({ limit: 30 });
  const [live, setLive] = useState<ActivitySseEvent[]>([]);
  const [sseError, setSseError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeActivity(
      getApiBaseUrl(),
      (ev) => {
        setLive((prev) => {
          const key = `${ev.kind}-${ev.txHash}-${ev.timestamp}-${ev.agentId}`;
          if (prev.some((p) => `${p.kind}-${p.txHash}-${p.timestamp}-${p.agentId}` === key)) return prev;
          return [ev, ...prev].slice(0, 40);
        });
      },
      () => setSseError("SSE disconnected — will retry via EventSource"),
    );
    return unsub;
  }, []);

  const rows: ActivitySseEvent[] =
    live.length > 0
      ? live
      : (initial.data ?? []).map((r) => ({
          kind: r.kind,
          agentId: r.agentId,
          amount: r.amount,
          txHash: r.txHash,
          timestamp: typeof r.timestamp === "string" ? r.timestamp : new Date(r.timestamp).toISOString(),
          detail: r.detail,
        }));

  return (
    <Card padded={false} id="activity">
      <div className="border-b border-border px-5 py-4">
        <Eyebrow>Live settlement</Eyebrow>
        <div className="mt-1 flex items-center gap-2 text-sm font-medium text-ink">
          Activity feed
          <span className="inline-flex items-center gap-1.5 rounded-full border border-mint/30 bg-mint/10 px-2 py-0.5 font-mono text-[10px] text-mint">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" />
            SSE
          </span>
        </div>
        {sseError ? <p className="mt-1 text-[11px] text-ink-faint">{sseError}</p> : null}
      </div>

      <div className="max-h-[420px] overflow-y-auto">
        {initial.isLoading && rows.length === 0 ? (
          <div className="p-5">
            <SkeletonRows rows={8} />
          </div>
        ) : initial.error && rows.length === 0 ? (
          <div className="p-5">
            <ErrorState title="Activity unavailable" error={initial.error.message} />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No activity yet"
              body="Settlements, draws, and score posts will stream here as soon as the indexer records them."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {rows.map((ev, i) => {
              const meta = kindMeta(ev.kind);
              return (
                <li key={`${ev.txHash}-${ev.kind}-${ev.timestamp}-${i}`} className="flex gap-3 px-5 py-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${meta.color}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm text-ink">
                        {meta.label}
                        <span className="text-ink-faint"> · agent #{ev.agentId}</span>
                      </div>
                      <div className="shrink-0 font-mono text-[11px] text-ink-faint">{amountLabel(ev.amount)}</div>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-ink-faint">{monoTime(ev.timestamp)}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
