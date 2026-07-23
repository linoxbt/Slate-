import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4021),
  RPC_URL: z.string().url().default("https://rpc.testnet.arc.network"),

  // Contract addresses fall back to @slate/shared's synced addresses when unset.
  USDC_ADDRESS: z.string().optional(),
  REPAYMENT_ROUTER_ADDRESS: z.string().optional(),
  FACILITATOR_SETTLER_ADDRESS: z.string().optional(),

  // The facilitator's own funded signer — pays gas for settleAndRoute() on the
  // on-chain fallback path (and for the approve+receiveAndSplit on the Circle
  // path). Distinct from scoring's KEEPER_PRIVATE_KEY: a different service/role.
  FACILITATOR_PRIVATE_KEY: z.string().optional(),

  // Circle Gateway is the primary settlement path; if unreachable the on-chain
  // path takes over. The timeout bounds a dead endpoint so requests don't hang.
  CIRCLE_API_KEY: z.string().optional(),
  GATEWAY_API_URL: z.string().url().default("https://api-sandbox.circle.com"),
  CIRCLE_SETTLE_TIMEOUT_MS: z.coerce.number().int().positive().default(3_000),

  // EIP-712 domain for USDC signature verification. The primary mechanism for
  // the real Arc deployment, which does NOT implement ERC-5267 (eip712Domain()
  // reverts) — so the domain can't be introspected there and must be configured.
  // MockUSDC on local anvil DOES implement it, so local runs can introspect
  // instead. Defaults are Circle's production USDC convention — a documented
  // assumption for Arc, not confirmed (Arc's docs don't state it).
  // Optional hard overrides. Left unset, the domain is read off the token
  // itself (ERC-5267, else name()/version()) — see resolveUsdcDomain.
  USDC_EIP712_NAME: z.string().optional(),
  USDC_EIP712_VERSION: z.string().optional(),

  DATABASE_URL: z.string().url().default("postgres://slate:slate@localhost:5433/slate"),
});

export type FacilitatorEnv = z.infer<typeof envSchema>;

export const env: FacilitatorEnv = envSchema.parse({
  PORT: process.env.PORT,
  RPC_URL: process.env.RPC_URL,
  USDC_ADDRESS: process.env.USDC_ADDRESS,
  REPAYMENT_ROUTER_ADDRESS: process.env.REPAYMENT_ROUTER_ADDRESS,
  FACILITATOR_SETTLER_ADDRESS: process.env.FACILITATOR_SETTLER_ADDRESS,
  FACILITATOR_PRIVATE_KEY: process.env.FACILITATOR_PRIVATE_KEY,
  CIRCLE_API_KEY: process.env.CIRCLE_API_KEY,
  GATEWAY_API_URL: process.env.GATEWAY_API_URL,
  CIRCLE_SETTLE_TIMEOUT_MS: process.env.CIRCLE_SETTLE_TIMEOUT_MS,
  USDC_EIP712_NAME: process.env.USDC_EIP712_NAME,
  USDC_EIP712_VERSION: process.env.USDC_EIP712_VERSION,
  DATABASE_URL: process.env.DATABASE_URL,
});
