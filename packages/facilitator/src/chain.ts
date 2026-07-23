import {
  createPublicClient,
  createWalletClient,
  type Address,
  type PublicClient,
  type WalletClient,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { addresses, arcTestnet, facilitatorSettlerAbi, repaymentRouterAbi, rpcTransport } from "@slate/shared";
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

/** The facilitator's own funded signer, used to submit settlement transactions
 * (it pays the gas, making settlement gasless for the paying customer). */
export function getSettlerWallet(): WalletClient {
  if (!env.FACILITATOR_PRIVATE_KEY) {
    throw new Error("FACILITATOR_PRIVATE_KEY is not set — required to submit settlement transactions");
  }
  const account = privateKeyToAccount(env.FACILITATOR_PRIVATE_KEY as `0x${string}`);
  return createWalletClient({ account, chain: arcTestnet, transport: rpcTransport(env.RPC_URL) });
}
