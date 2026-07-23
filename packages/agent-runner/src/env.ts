import { z } from "zod";

const envSchema = z.object({
  RPC_URL: z.string().url().default("https://rpc.testnet.arc.network"),
  ARC_CHAIN_ID: z.coerce.number().int().positive().default(5042002),

  AGENT_WALLET_MODE: z.enum(["local", "circle"]).default("local"),
  FACILITATOR_URL: z.string().url().default("http://127.0.0.1:4021"),

  // Funded operator: pays gas for generated wallets, funds customers with USDC,
  // seeds the LiquidityPool, and triggers draws (draw() has no caller restriction).
  OPERATOR_PRIVATE_KEY: z.string().optional(),

  /**
   * How the operator hands out USDC. "mint" calls MockUSDC.mint() and only works
   * on a local chain. Real USDC (Arc's 0x3600…0000) has no public mint, so
   * "transfer" moves the operator's own faucet-funded balance instead — which
   * makes the operator's balance a hard ceiling on the whole run.
   */
  USDC_FUNDING_MODE: z.enum(["mint", "transfer"]).default("mint"),

  /** Native gas sent to each freshly generated agent wallet so it can self-register.
   * 1 whole token is fine on anvil; on a faucet-funded testnet keep it small. */
  GAS_TOP_UP_ETH: z.string().default("1"),

  /** Swarm config file, resolved relative to the package root. */
  SWARM_CONFIG: z.string().default("config/agents.json"),

  // Contract addresses fall back to @slate/shared's synced addresses when unset.
  USDC_ADDRESS: z.string().optional(),
  AGENT_REGISTRY_ADDRESS: z.string().optional(),
  CREDIT_ORACLE_ADDRESS: z.string().optional(),
  CREDIT_LINE_ADDRESS: z.string().optional(),
  LIQUIDITY_POOL_ADDRESS: z.string().optional(),

  // Circle Web3 Services (Agent Wallet lifecycle). Host is api.circle.com; the
  // TEST_ key prefix selects testnet. x402/Gateway is a different, still-404 product.
  CIRCLE_API_KEY: z.string().optional(),
  CIRCLE_ENTITY_SECRET: z.string().optional(),
  CIRCLE_API_BASE_URL: z.string().url().default("https://api.circle.com"),
  CIRCLE_WALLET_SET_ID: z.string().optional(),
});

export type AgentRunnerEnv = z.infer<typeof envSchema>;

export const env: AgentRunnerEnv = envSchema.parse({
  RPC_URL: process.env.RPC_URL,
  ARC_CHAIN_ID: process.env.ARC_CHAIN_ID,
  AGENT_WALLET_MODE: process.env.AGENT_WALLET_MODE,
  FACILITATOR_URL: process.env.FACILITATOR_URL,
  OPERATOR_PRIVATE_KEY: process.env.OPERATOR_PRIVATE_KEY,
  USDC_FUNDING_MODE: process.env.USDC_FUNDING_MODE,
  GAS_TOP_UP_ETH: process.env.GAS_TOP_UP_ETH,
  SWARM_CONFIG: process.env.SWARM_CONFIG,
  USDC_ADDRESS: process.env.USDC_ADDRESS,
  AGENT_REGISTRY_ADDRESS: process.env.AGENT_REGISTRY_ADDRESS,
  CREDIT_ORACLE_ADDRESS: process.env.CREDIT_ORACLE_ADDRESS,
  CREDIT_LINE_ADDRESS: process.env.CREDIT_LINE_ADDRESS,
  LIQUIDITY_POOL_ADDRESS: process.env.LIQUIDITY_POOL_ADDRESS,
  CIRCLE_API_KEY: process.env.CIRCLE_API_KEY,
  CIRCLE_ENTITY_SECRET: process.env.CIRCLE_ENTITY_SECRET,
  CIRCLE_API_BASE_URL: process.env.CIRCLE_API_BASE_URL,
  CIRCLE_WALLET_SET_ID: process.env.CIRCLE_WALLET_SET_ID,
});
