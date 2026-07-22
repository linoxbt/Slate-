"use client";

import { Topbar } from "@/components/shell/Topbar";
import { CreditMarketTable } from "@/components/overview/CreditMarketTable";

export default function AgentsPage() {
  return (
    <>
      <Topbar title="Agents" crumb="Protocol / Credit market" />
      <div className="space-y-6 py-6">
        <p className="max-w-2xl text-sm text-ink-muted">
          Every row is loaded from the live indexer + CreditOracle. Empty means no agents have been
          registered on the connected chain yet — run the agent-runner swarm, not a fixture file.
        </p>
        <CreditMarketTable />
      </div>
    </>
  );
}
