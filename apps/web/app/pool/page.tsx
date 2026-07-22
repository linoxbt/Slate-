"use client";

import { Topbar } from "@/components/shell/Topbar";
import { PoolKpis } from "@/components/pool/PoolKpis";
import { UtilizationBar } from "@/components/pool/UtilizationBar";
import { BorrowerBook } from "@/components/pool/BorrowerBook";
import { ReserveModel } from "@/components/pool/ReserveModel";
import { SupplyCard } from "@/components/pool/SupplyCard";

export default function PoolPage() {
  return (
    <>
      <Topbar title="Liquidity Pool" crumb="Capital / Pool" />
      <div className="space-y-6 py-6">
        <p className="max-w-2xl text-sm text-ink-muted">
          Pool totals and rates are read live from LiquidityPool on the connected RPC. Supply /
          withdraw submit real ERC-4626 transactions when your wallet is connected.
        </p>
        <PoolKpis />
        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="space-y-6">
            <UtilizationBar />
            <BorrowerBook />
            <ReserveModel />
          </div>
          <SupplyCard />
        </div>
      </div>
    </>
  );
}
