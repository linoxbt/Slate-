import { type Hash } from "viem";
import { env } from "./env.js";
import { routeOnChain, routeViaCircleThenSplit } from "./split.js";
import type { X402Payload } from "./middleware/x402.js";

export type SettlementPath = "circle" | "onchain";

export interface SettleResult {
  path: SettlementPath;
  txHash: Hash;
  circleTransferId?: string;
}

/** Attempts Circle settlement, bounded by a timeout so a dead endpoint can't
 * hang the request. Returns the transfer id on success; returns null (never
 * throws) on any failure so the caller can fall back to the on-chain path. */
async function trySettleViaCircle(agentId: bigint, payload: X402Payload): Promise<string | null> {
  if (!env.CIRCLE_API_KEY) return null;

  try {
    const res = await fetch(new URL("/v1/x402/settle", env.GATEWAY_API_URL), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.CIRCLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        scheme: "exact",
        network: "arc-testnet",
        payload,
      }),
      signal: AbortSignal.timeout(env.CIRCLE_SETTLE_TIMEOUT_MS),
    });

    if (!res.ok) {
      console.warn(`settle: Circle path failed (${res.status}), falling back to on-chain`);
      return null;
    }
    const data = (await res.json()) as { id?: string; transferId?: string };
    return data.id ?? data.transferId ?? null;
  } catch (err) {
    console.warn(`settle: Circle path errored (${(err as Error).message}), falling back to on-chain`);
    return null;
  }
}

/**
 * Circle-primary, on-chain-fallback settlement. Given Circle's confirmed
 * 404/401 failures in this environment, the on-chain path is what actually
 * executes today — but the Circle attempt is real and will take over
 * automatically once the Gateway/x402 access is resolved.
 */
export async function settle(agentId: bigint, payload: X402Payload): Promise<SettleResult> {
  const circleTransferId = await trySettleViaCircle(agentId, payload);

  if (circleTransferId) {
    // Circle settled proceeds into the facilitator's own wallet; route them on
    // synchronously (custody gap minimized, not eliminated — see split.ts).
    const txHash = await routeViaCircleThenSplit(agentId, BigInt(payload.value));
    logSettlement({ agentId, path: "circle", amount: payload.value, txHash, circleTransferId });
    return { path: "circle", txHash, circleTransferId };
  }

  const txHash = await routeOnChain(agentId, payload);
  logSettlement({ agentId, path: "onchain", amount: payload.value, txHash });
  return { path: "onchain", txHash };
}

/** Structured stdout log of which rail settled a payment — a service-operational
 * concern, deliberately not written to the indexer (both paths emit the
 * identical on-chain EarningsRouted event, which the indexer already ingests). */
function logSettlement(entry: {
  agentId: bigint;
  path: SettlementPath;
  amount: string;
  txHash: Hash;
  circleTransferId?: string;
}): void {
  console.log(
    JSON.stringify({
      event: "settlement",
      agentId: entry.agentId.toString(),
      path: entry.path,
      amount: entry.amount,
      txHash: entry.txHash,
      circleTransferId: entry.circleTransferId,
    }),
  );
}
