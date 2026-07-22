"use client";

import { Topbar } from "@/components/shell/Topbar";
import { KpiRow } from "@/components/overview/KpiRow";
import { CreditMarketTable } from "@/components/overview/CreditMarketTable";
import { ActivityFeed } from "@/components/overview/ActivityFeed";
import { PortfolioHealth } from "@/components/overview/PortfolioHealth";

export default function OverviewPage() {
  return (
    <>
      <Topbar title="Overview" crumb="Protocol / Overview" />
      <div className="space-y-6 py-6">
        <KpiRow />
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <CreditMarketTable />
          <div className="space-y-6">
            <ActivityFeed />
            <PortfolioHealth />
          </div>
        </div>
      </div>
    </>
  );
}
