"use client";

import { useChainId } from "wagmi";
import { getChainId } from "@/lib/env";

export function NetworkBadge() {
  const connected = useChainId();
  const expected = getChainId();
  const id = connected || expected;
  const label = id === 31337 ? "Anvil" : id === 5042002 ? "Arc Testnet" : `Chain ${id}`;
  const ok = !connected || connected === expected;

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 font-mono text-[11px] ${
        ok ? "border-border bg-elevated text-ink-muted" : "border-rust/40 bg-rust/10 text-rust"
      }`}
      title={ok ? "Connected to expected network" : `Wallet on ${connected}, app expects ${expected}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-mint" : "bg-rust"}`} />
      {label}
      <span className="text-ink-faint">{id}</span>
    </span>
  );
}
