import { createPublicClient } from "viem";
import { arcTestnet, protocolControllerAbi, rpcTransport } from "@slate/shared";
import { env } from "../env.js";

function onChainClient() {
  return createPublicClient({ chain: arcTestnet, transport: rpcTransport(env.RPC_URL) });
}

/**
 * Converts ProtocolController.RiskParams.delinquencyGraceEpochs (a count of
 * keeper runs, currently 3 per contracts/script/SeedConfig.s.sol) into an
 * actual time window using KEEPER_INTERVAL_SECONDS — CreditOracle.currentEpoch
 * itself is just a call counter with no on-chain time semantics.
 */
export async function readGraceWindowSeconds(): Promise<number> {
  if (!env.PROTOCOL_CONTROLLER_ADDRESS) throw new Error("PROTOCOL_CONTROLLER_ADDRESS is not set");

  const params = await onChainClient().readContract({
    address: env.PROTOCOL_CONTROLLER_ADDRESS as `0x${string}`,
    abi: protocolControllerAbi,
    functionName: "params",
  });

  return Number(params.delinquencyGraceEpochs) * env.KEEPER_INTERVAL_SECONDS;
}

/**
 * "Now" as the chain sees it, via the latest block's timestamp — not the
 * keeper host's Date.now(). Judging on-chain deadlines (like the delinquency
 * grace window) against chain time rather than the local clock avoids
 * keeper-server clock drift and stays correct under any local-testnet time
 * manipulation (e.g. anvil's evm_increaseTime), where wall-clock and chain
 * time can otherwise diverge.
 */
export async function getChainNowSeconds(): Promise<number> {
  const block = await onChainClient().getBlock();
  return Number(block.timestamp);
}
