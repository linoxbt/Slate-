"use client";

import { useParams } from "next/navigation";
import { trpc } from "@/lib/trpc";
import { Topbar } from "@/components/shell/Topbar";
import { ProfileHero } from "@/components/agent/ProfileHero";
import { CreditLinePanel } from "@/components/agent/CreditLinePanel";
import { ScoreComposition } from "@/components/agent/ScoreComposition";
import { UnderwritingMemo } from "@/components/agent/UnderwritingMemo";
import { EarningsChart } from "@/components/agent/EarningsChart";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { usdcWhole } from "@/lib/format-usdc";

export default function AgentProfilePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const q = trpc.agent.byId.useQuery({ id }, { enabled: Boolean(id) });

  if (q.isLoading) {
    return (
      <>
        <Topbar title={`Agent #${id}`} crumb="Protocol / Agents" />
        <div className="space-y-4 py-6">
          <Skeleton className="h-56" />
          <Skeleton className="h-24" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      </>
    );
  }

  if (q.error || !q.data) {
    return (
      <>
        <Topbar title={`Agent #${id}`} crumb="Protocol / Agents" />
        <div className="py-6">
          <ErrorState
            title="Agent not found or API error"
            error={q.error?.message ?? "No profile returned"}
            fix="Confirm the agent id exists in Postgres (agents table) and that apps/api can read chain state."
          />
        </div>
      </>
    );
  }

  const d = q.data;
  const limitUsdc = d.score ? usdcWhole(d.score.limit) : null;
  const debtUsdc = d.creditLine ? usdcWhole(d.creditLine.currentDebt) : null;

  return (
    <>
      <Topbar title={`Agent #${d.identity.agentId}`} crumb="Protocol / Agents / Profile" />
      <div className="space-y-6 py-6">
        <ProfileHero
          agentId={d.identity.agentId}
          wallet={d.identity.wallet}
          endpoint={d.identity.endpoint}
          registeredAt={d.identity.registeredAt}
          frozen={d.identity.frozen}
          delinquent={d.identity.delinquent}
          score={d.score?.score ?? null}
          rating={d.score?.rating ?? null}
        />
        <CreditLinePanel
          limitUsdc={limitUsdc}
          debtUsdc={debtUsdc}
          active={d.creditLine?.active ?? null}
          skimBps={d.creditLine?.skimBps ?? null}
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <ScoreComposition breakdown={d.breakdown} />
          <div className="space-y-6">
            <UnderwritingMemo
              text={d.underwritingMemo.text}
              hash={d.underwritingMemo.hash}
              signed={d.underwritingMemo.signed}
              hashMatchesOnchain={d.underwritingMemo.hashMatchesOnchain}
            />
            <EarningsChart earnings={d.series.earnings} repayments={d.series.repayments} />
          </div>
        </div>
      </div>
    </>
  );
}
