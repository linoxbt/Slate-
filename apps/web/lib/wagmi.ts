"use client";

import { http, createConfig, createStorage, cookieStorage } from "wagmi";
import { defineChain, type Chain } from "viem";
import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import {
  injectedWallet,
  metaMaskWallet,
  rainbowWallet,
  walletConnectWallet,
  coinbaseWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { getChainId, getRpcUrl } from "./env";

/** Local anvil or Arc Testnet — driven by env, never a hard-coded mock chain. */
export const slateChain: Chain = defineChain({
  id: getChainId(),
  name: getChainId() === 31337 ? "Anvil (local)" : "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: {
    default: { http: [getRpcUrl()] },
  },
  testnet: true,
});

const projectId = process.env.NEXT_PUBLIC_WC_PROJECT_ID || "00000000000000000000000000000000";

/**
 * Curated RainbowKit wallets — avoid getDefaultConfig()'s Base Account connector
 * which pulls optional @x402/* packages that break the Next bundler.
 */
const connectors = connectorsForWallets(
  [
    {
      groupName: "Popular",
      wallets: [injectedWallet, metaMaskWallet, rainbowWallet, coinbaseWallet, walletConnectWallet],
    },
  ],
  {
    appName: "Slate",
    projectId,
  },
);

export const wagmiConfig = createConfig({
  connectors,
  chains: [slateChain],
  transports: {
    [slateChain.id]: http(getRpcUrl()),
  },
  ssr: true,
  // Cookie storage avoids indexedDB on the Next server during SSG/SSR.
  storage: createStorage({ storage: cookieStorage }),
  multiInjectedProviderDiscovery: true,
});

/** LiquidityPool + MockUSDC addresses for the local stack (env-overridable). */
export const poolAddresses = {
  liquidityPool: (process.env.NEXT_PUBLIC_LIQUIDITY_POOL_ADDRESS ??
    "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9") as `0x${string}`,
  usdc: (process.env.NEXT_PUBLIC_USDC_ADDRESS ??
    "0x5FbDB2315678afecb367f032d93F642f64180aa3") as `0x${string}`,
};
