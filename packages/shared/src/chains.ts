import { defineChain } from "viem";
import { env } from "./env.js";

/**
 * The Arc Testnet native gas token is USDC at 18 decimals — a distinct value
 * space from the 6-decimal USDC ERC-20 interface exported from ./addresses.ts.
 * Never conflate the two; see USDC_NATIVE_DECIMALS / USDC_ERC20_DECIMALS.
 */
export const arcTestnet = defineChain({
  id: env.ARC_CHAIN_ID,
  name: "Arc Testnet",
  nativeCurrency: {
    name: "USDC",
    symbol: "USDC",
    decimals: 18,
  },
  rpcUrls: {
    default: { http: [env.ARC_RPC_URL] },
  },
  blockExplorers: {
    default: {
      name: "Arcscan",
      url: "https://testnet.arcscan.app",
    },
  },
  testnet: true,
});
