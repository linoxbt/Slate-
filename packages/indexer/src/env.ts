import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url().default("postgres://slate:slate@localhost:5433/slate"),
  // Circle Gateway settlement polling is optional: without CIRCLE_API_KEY, the
  // on-chain event ingestion half of the indexer still runs fine on its own.
  CIRCLE_API_KEY: z.string().optional(),
  GATEWAY_API_URL: z.string().url().default("https://api-sandbox.circle.com"),
  INDEXER_START_BLOCK: z.coerce.bigint().default(0n),
  INDEXER_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(30_000),

  // Override the chain RPC and contract addresses from @slate/shared, e.g. to
  // point the indexer at a local anvil deployment during development.
  ARC_RPC_URL_OVERRIDE: z.string().url().optional(),
  AGENT_REGISTRY_ADDRESS: z.string().optional(),
  CREDIT_ORACLE_ADDRESS: z.string().optional(),
  LIQUIDITY_POOL_ADDRESS: z.string().optional(),
  CREDIT_LINE_ADDRESS: z.string().optional(),
  REPAYMENT_ROUTER_ADDRESS: z.string().optional(),
  FACILITATOR_SETTLER_ADDRESS: z.string().optional(),
});

export type IndexerEnv = z.infer<typeof envSchema>;

export const env: IndexerEnv = envSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  CIRCLE_API_KEY: process.env.CIRCLE_API_KEY,
  GATEWAY_API_URL: process.env.GATEWAY_API_URL,
  INDEXER_START_BLOCK: process.env.INDEXER_START_BLOCK,
  INDEXER_POLL_INTERVAL_MS: process.env.INDEXER_POLL_INTERVAL_MS,
  ARC_RPC_URL_OVERRIDE: process.env.ARC_RPC_URL_OVERRIDE,
  AGENT_REGISTRY_ADDRESS: process.env.AGENT_REGISTRY_ADDRESS,
  CREDIT_ORACLE_ADDRESS: process.env.CREDIT_ORACLE_ADDRESS,
  LIQUIDITY_POOL_ADDRESS: process.env.LIQUIDITY_POOL_ADDRESS,
  CREDIT_LINE_ADDRESS: process.env.CREDIT_LINE_ADDRESS,
  REPAYMENT_ROUTER_ADDRESS: process.env.REPAYMENT_ROUTER_ADDRESS,
  FACILITATOR_SETTLER_ADDRESS: process.env.FACILITATOR_SETTLER_ADDRESS,
});
