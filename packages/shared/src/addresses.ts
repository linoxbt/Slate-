import type { Address } from "viem";
import { env } from "./env.js";
import { deployedAddresses } from "./deployed.generated.js";

/** USDC ERC-20 interface (6 decimals) — used by all Slate contracts. */
export const USDC_ERC20_DECIMALS = 6;
/** USDC as Arc's native gas token (18 decimals) — never used by contract math. */
export const USDC_NATIVE_DECIMALS = 18;

export const addresses = {
  usdc: env.USDC_ADDRESS,
  eurc: env.EURC_ADDRESS,
  ...deployedAddresses,
} as const satisfies Record<string, Address | undefined>;
