"use client";

import { useState } from "react";
import {
  useAccount,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import { parseUnits, formatUnits, erc20Abi } from "viem";
import { trpc } from "@/lib/trpc";
import { poolAddresses } from "@/lib/wagmi";
import { Card } from "@/components/ui/Card";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Button } from "@/components/ui/Button";
import { pct, usd } from "@/lib/format";
import { liquidityPoolAbi } from "@slate/shared";

export function SupplyCard() {
  const { address, isConnected } = useAccount();
  const pool = trpc.pool.state.useQuery();
  const lp = trpc.lp.position.useQuery(
    { address: address ?? "0x0000000000000000000000000000000000000000" },
    { enabled: Boolean(address) },
  );

  const [amount, setAmount] = useState("1000");
  const { writeContract, data: txHash, isPending, error: writeError } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash });

  const allowance = useReadContract({
    address: poolAddresses.usdc,
    abi: erc20Abi,
    functionName: "allowance",
    args: address ? [address, poolAddresses.liquidityPool] : undefined,
    query: { enabled: Boolean(address) },
  });

  const usdcBal = useReadContract({
    address: poolAddresses.usdc,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });

  const atomic = (() => {
    try {
      return parseUnits(amount || "0", 6);
    } catch {
      return 0n;
    }
  })();

  const needsApprove = allowance.data !== undefined && allowance.data < atomic;

  async function onApprove() {
    if (!address) return;
    writeContract({
      address: poolAddresses.usdc,
      abi: erc20Abi,
      functionName: "approve",
      args: [poolAddresses.liquidityPool, atomic],
    });
  }

  async function onSupply() {
    if (!address) return;
    writeContract({
      address: poolAddresses.liquidityPool,
      abi: liquidityPoolAbi,
      functionName: "deposit",
      args: [atomic, address],
    });
  }

  async function onWithdraw() {
    if (!address || !lp.data) return;
    const max = BigInt(lp.data.maxWithdraw);
    if (max === 0n) return;
    writeContract({
      address: poolAddresses.liquidityPool,
      abi: liquidityPoolAbi,
      functionName: "withdraw",
      args: [max, address, address],
    });
  }

  const apy = pool.data?.supplyApyPct ?? 0;
  const positionUsdc = lp.data?.assetsUsdc ?? 0;
  const withdrawable = lp.data?.maxWithdrawUsdc ?? 0;

  return (
    <Card className="border-amber/20 shadow-glow">
      <Eyebrow>Supply liquidity</Eyebrow>
      <div className="mt-1 flex items-baseline justify-between">
        <div className="text-sm font-medium text-ink">LiquidityPool (ERC-4626)</div>
        <div className="font-mono text-2xl text-mint">{pct(apy, 4)}</div>
      </div>
      <div className="mt-1 text-right font-mono text-[11px] text-ink-faint">supply APY (on-chain)</div>

      <label className="mt-5 block">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-faint">Amount (USDC)</span>
        <div className="mt-1.5 flex items-center gap-2 rounded-control border border-border bg-elevated px-3 py-2.5">
          <span className="font-mono text-xs text-amber">USDC</span>
          <input
            className="w-full bg-transparent font-mono text-lg text-ink outline-none placeholder:text-ink-faint"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder="0.00"
          />
        </div>
      </label>

      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-ink-muted">Your position</dt>
          <dd className="font-mono text-ink">{isConnected ? usd(positionUsdc) : "—"}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-muted">Wallet USDC</dt>
          <dd className="font-mono text-ink">
            {usdcBal.data !== undefined ? usd(Number(formatUnits(usdcBal.data, 6))) : "—"}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-muted">Withdrawable</dt>
          <dd className="font-mono text-ink">{isConnected ? usd(withdrawable) : "—"}</dd>
        </div>
      </dl>

      <div className="mt-5 flex gap-2">
        {!isConnected ? (
          <p className="text-sm text-ink-muted">Connect a wallet to supply real USDC on this chain.</p>
        ) : needsApprove ? (
          <Button className="flex-1" disabled={isPending || atomic === 0n} onClick={() => void onApprove()}>
            {isPending ? "Confirm in wallet…" : "Approve USDC"}
          </Button>
        ) : (
          <Button className="flex-1" disabled={isPending || atomic === 0n} onClick={() => void onSupply()}>
            {isPending ? "Confirm in wallet…" : "Supply"}
          </Button>
        )}
        <Button
          variant="ghost"
          disabled={!isConnected || isPending || withdrawable <= 0}
          onClick={() => void onWithdraw()}
        >
          Withdraw
        </Button>
      </div>

      {writeError ? (
        <p className="mt-3 font-mono text-[11px] text-rust">{writeError.message}</p>
      ) : null}
      {txHash ? (
        <p className="mt-3 font-mono text-[11px] text-mint">
          tx {txHash.slice(0, 10)}…{receipt.isSuccess ? " confirmed" : receipt.isLoading ? " pending" : ""}
        </p>
      ) : null}
      <p className="mt-4 text-[11px] leading-relaxed text-ink-faint">
        Calls go to the real LiquidityPool at {poolAddresses.liquidityPool.slice(0, 10)}… — not a demo balance.
      </p>
    </Card>
  );
}
