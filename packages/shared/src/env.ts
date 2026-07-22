import { z } from "zod";
import type { Address } from "viem";

const addressSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/, "must be a 0x-prefixed 40-hex-char address")
  .transform((v) => v as Address);

const envSchema = z.object({
  ARC_RPC_URL: z.string().url().default("https://rpc.testnet.arc.network"),
  ARC_CHAIN_ID: z.coerce.number().int().positive().default(5042002),
  USDC_ADDRESS: addressSchema.default(
    "0x3600000000000000000000000000000000000000",
  ),
  EURC_ADDRESS: addressSchema.default(
    "0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a",
  ),
  PRIVATE_KEY: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse({
  ARC_RPC_URL: process.env.ARC_RPC_URL,
  ARC_CHAIN_ID: process.env.ARC_CHAIN_ID,
  USDC_ADDRESS: process.env.USDC_ADDRESS,
  EURC_ADDRESS: process.env.EURC_ADDRESS,
  PRIVATE_KEY: process.env.PRIVATE_KEY,
});
