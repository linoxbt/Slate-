import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default("0.0.0.0"),
  RPC_URL: z.string().url().default("https://rpc.testnet.arc.network"),
  ARC_CHAIN_ID: z.coerce.number().int().positive().default(5042002),
  DATABASE_URL: z.string().url().default("postgres://slate:slate@localhost:5433/slate"),
  CORS_ORIGIN: z.string().default("*"),

  USDC_ADDRESS: z.string().optional(),
  AGENT_REGISTRY_ADDRESS: z.string().optional(),
  CREDIT_ORACLE_ADDRESS: z.string().optional(),
  CREDIT_LINE_ADDRESS: z.string().optional(),
  LIQUIDITY_POOL_ADDRESS: z.string().optional(),
  PROTOCOL_CONTROLLER_ADDRESS: z.string().optional(),

  /** Matches scoring's conversion of delinquencyGraceEpochs → wall seconds. */
  KEEPER_INTERVAL_SECONDS: z.coerce.number().int().positive().default(86_400),
});

export type ApiEnv = z.infer<typeof envSchema>;

export const env: ApiEnv = envSchema.parse({
  PORT: process.env.PORT,
  HOST: process.env.HOST,
  RPC_URL: process.env.RPC_URL ?? process.env.ARC_RPC_URL_OVERRIDE ?? process.env.ARC_RPC_URL,
  ARC_CHAIN_ID: process.env.ARC_CHAIN_ID,
  DATABASE_URL: process.env.DATABASE_URL,
  CORS_ORIGIN: process.env.CORS_ORIGIN,
  USDC_ADDRESS: process.env.USDC_ADDRESS,
  AGENT_REGISTRY_ADDRESS: process.env.AGENT_REGISTRY_ADDRESS,
  CREDIT_ORACLE_ADDRESS: process.env.CREDIT_ORACLE_ADDRESS,
  CREDIT_LINE_ADDRESS: process.env.CREDIT_LINE_ADDRESS,
  LIQUIDITY_POOL_ADDRESS: process.env.LIQUIDITY_POOL_ADDRESS,
  PROTOCOL_CONTROLLER_ADDRESS: process.env.PROTOCOL_CONTROLLER_ADDRESS,
  KEEPER_INTERVAL_SECONDS: process.env.KEEPER_INTERVAL_SECONDS,
});
