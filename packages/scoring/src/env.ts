import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url().default("postgres://slate:slate@localhost:5433/slate"),
  RPC_URL: z.string().url().default("https://rpc.testnet.arc.network"),
  CREDIT_ORACLE_ADDRESS: z.string().optional(),
  PROTOCOL_CONTROLLER_ADDRESS: z.string().optional(),
  CREDIT_LINE_ADDRESS: z.string().optional(),

  KEEPER_SIGNER_MODE: z.enum(["privatekey", "circle-dcw"]).default("privatekey"),
  KEEPER_PRIVATE_KEY: z.string().optional(),
  CIRCLE_API_KEY: z.string().optional(),
  CIRCLE_ENTITY_SECRET: z.string().optional(),
  CIRCLE_WALLET_ID: z.string().optional(),

  LLM_PROVIDER: z.enum(["stub", "anthropic"]).default("stub"),
  LLM_API_KEY: z.string().optional(),

  /**
   * How often this keeper is actually scheduled to run, in seconds. NOT the
   * same thing as CreditOracle.currentEpoch on-chain — that's just a plain
   * counter incremented by 1 on every postScores() call, with no fixed
   * real-world duration. This value is what converts
   * ProtocolController.RiskParams.delinquencyGraceEpochs (a count of keeper
   * runs) into an actual time window: graceSeconds = delinquencyGraceEpochs *
   * KEEPER_INTERVAL_SECONDS. Must match the real invocation cadence (cron,
   * etc.) or the grace window calculation will be wrong.
   */
  KEEPER_INTERVAL_SECONDS: z.coerce.number().int().positive().default(86_400),
});

export type ScoringEnv = z.infer<typeof envSchema>;

export const env: ScoringEnv = envSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  RPC_URL: process.env.RPC_URL,
  CREDIT_ORACLE_ADDRESS: process.env.CREDIT_ORACLE_ADDRESS,
  PROTOCOL_CONTROLLER_ADDRESS: process.env.PROTOCOL_CONTROLLER_ADDRESS,
  CREDIT_LINE_ADDRESS: process.env.CREDIT_LINE_ADDRESS,
  KEEPER_SIGNER_MODE: process.env.KEEPER_SIGNER_MODE,
  KEEPER_PRIVATE_KEY: process.env.KEEPER_PRIVATE_KEY,
  CIRCLE_API_KEY: process.env.CIRCLE_API_KEY,
  CIRCLE_ENTITY_SECRET: process.env.CIRCLE_ENTITY_SECRET,
  CIRCLE_WALLET_ID: process.env.CIRCLE_WALLET_ID,
  LLM_PROVIDER: process.env.LLM_PROVIDER,
  LLM_API_KEY: process.env.LLM_API_KEY,
  KEEPER_INTERVAL_SECONDS: process.env.KEEPER_INTERVAL_SECONDS,
});
