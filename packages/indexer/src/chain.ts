import { createPublicClient, http, type Address, type PublicClient } from "viem";
import {
  agentRegistryAbi,
  arcTestnet,
  addresses,
  creditLineAbi,
  creditOracleAbi,
  facilitatorSettlerAbi,
  liquidityPoolAbi,
  repaymentRouterAbi,
} from "@slate/shared";
import { env } from "./env.js";

// Explicit annotation avoids TS2742 ("inferred type cannot be named") on
// declaration emit — createPublicClient's inferred return type references
// viem's non-exported internal action types.
export const publicClient: PublicClient = createPublicClient({
  chain: arcTestnet,
  transport: http(env.ARC_RPC_URL_OVERRIDE ?? arcTestnet.rpcUrls.default.http[0]),
});

function requireAddress(name: string, fromEnv: string | undefined, fromShared: Address | undefined): Address {
  const resolved = (fromEnv as Address | undefined) ?? fromShared;
  if (!resolved) {
    throw new Error(
      `${name} address is not configured — set it in .env or run contracts/script/sync-addresses.mjs after a deploy`,
    );
  }
  return resolved;
}

export function getContracts() {
  return {
    agentRegistry: {
      address: requireAddress("AGENT_REGISTRY", env.AGENT_REGISTRY_ADDRESS, addresses.agentRegistry),
      abi: agentRegistryAbi,
    },
    creditOracle: {
      address: requireAddress("CREDIT_ORACLE", env.CREDIT_ORACLE_ADDRESS, addresses.creditOracle),
      abi: creditOracleAbi,
    },
    liquidityPool: {
      address: requireAddress("LIQUIDITY_POOL", env.LIQUIDITY_POOL_ADDRESS, addresses.liquidityPool),
      abi: liquidityPoolAbi,
    },
    creditLine: {
      address: requireAddress("CREDIT_LINE", env.CREDIT_LINE_ADDRESS, addresses.creditLine),
      abi: creditLineAbi,
    },
    repaymentRouter: {
      address: requireAddress("REPAYMENT_ROUTER", env.REPAYMENT_ROUTER_ADDRESS, addresses.repaymentRouter),
      abi: repaymentRouterAbi,
    },
    facilitatorSettler: {
      address: requireAddress("FACILITATOR_SETTLER", env.FACILITATOR_SETTLER_ADDRESS, addresses.facilitatorSettler),
      abi: facilitatorSettlerAbi,
    },
  } as const;
}
