import { createPublicClient, createWalletClient, type Address, type PublicClient, type WalletClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { addresses, agentRegistryAbi, arcTestnet, creditLineAbi, creditOracleAbi, liquidityPoolAbi, rpcTransport } from "@slate/shared";
import { env } from "./env.js";

export const publicClient: PublicClient = createPublicClient({
  chain: arcTestnet,
  transport: rpcTransport(env.RPC_URL),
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
    usdc: requireAddress("USDC", env.USDC_ADDRESS, addresses.usdc),
    agentRegistry: {
      address: requireAddress("AGENT_REGISTRY", env.AGENT_REGISTRY_ADDRESS, addresses.agentRegistry),
      abi: agentRegistryAbi,
    },
    creditOracle: {
      address: requireAddress("CREDIT_ORACLE", env.CREDIT_ORACLE_ADDRESS, addresses.creditOracle),
      abi: creditOracleAbi,
    },
    creditLine: {
      address: requireAddress("CREDIT_LINE", env.CREDIT_LINE_ADDRESS, addresses.creditLine),
      abi: creditLineAbi,
    },
    liquidityPool: {
      address: requireAddress("LIQUIDITY_POOL", env.LIQUIDITY_POOL_ADDRESS, addresses.liquidityPool),
      abi: liquidityPoolAbi,
    },
  } as const;
}

/** The funded operator wallet — pays gas for generated wallets, mints USDC,
 * seeds the pool, and triggers draws. */
export function getOperatorWallet(): WalletClient {
  if (!env.OPERATOR_PRIVATE_KEY) throw new Error("OPERATOR_PRIVATE_KEY is not set");
  const account = privateKeyToAccount(env.OPERATOR_PRIVATE_KEY as `0x${string}`);
  return createWalletClient({ account, chain: arcTestnet, transport: rpcTransport(env.RPC_URL) });
}
