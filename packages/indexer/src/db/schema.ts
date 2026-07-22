import { bigint, boolean, index, integer, numeric, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/** Identity + latest known flags, upserted from AgentRegistry events. */
export const agents = pgTable("agents", {
  agentId: bigint("agent_id", { mode: "bigint" }).primaryKey(),
  wallet: text("wallet").notNull().unique(),
  metadataUri: text("metadata_uri").notNull(),
  endpoint: text("endpoint").notNull(),
  registeredAt: timestamp("registered_at", { withTimezone: true }).notNull(),
  frozen: boolean("frozen").notNull().default(false),
  delinquent: boolean("delinquent").notNull().default(false),
  registeredTxHash: text("registered_tx_hash").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Current CreditLine.Position per agent — one row, upserted on every Drawn/Repaid. */
export const creditLines = pgTable("credit_lines", {
  agentId: bigint("agent_id", { mode: "bigint" }).primaryKey(),
  principal: numeric("principal").notNull(),
  indexSnapshot: numeric("index_snapshot").notNull(),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  skimBps: integer("skim_bps").notNull(),
  active: boolean("active").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Append-only log of CreditLine.Drawn events. */
export const draws = pgTable(
  "draws",
  {
    id: bigint("id", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
    agentId: bigint("agent_id", { mode: "bigint" }).notNull(),
    amount: numeric("amount").notNull(),
    newDebt: numeric("new_debt").notNull(),
    txHash: text("tx_hash").notNull(),
    logIndex: integer("log_index").notNull(),
    blockNumber: bigint("block_number", { mode: "bigint" }).notNull(),
    blockTimestamp: timestamp("block_timestamp", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("draws_tx_log_idx").on(t.txHash, t.logIndex), index("draws_agent_idx").on(t.agentId)],
);

/** Append-only log of CreditLine.Repaid events. */
export const repayments = pgTable(
  "repayments",
  {
    id: bigint("id", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
    agentId: bigint("agent_id", { mode: "bigint" }).notNull(),
    principal: numeric("principal").notNull(),
    interest: numeric("interest").notNull(),
    remainingDebt: numeric("remaining_debt").notNull(),
    txHash: text("tx_hash").notNull(),
    logIndex: integer("log_index").notNull(),
    blockNumber: bigint("block_number", { mode: "bigint" }).notNull(),
    blockTimestamp: timestamp("block_timestamp", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("repayments_tx_log_idx").on(t.txHash, t.logIndex),
    index("repayments_agent_idx").on(t.agentId),
  ],
);

/** Append-only log of RepaymentRouter.EarningsRouted events — one row per
 * facilitator settlement, regardless of which path (Circle or direct
 * on-chain) produced it, since the event's on-chain shape is identical either way. */
export const earningsRouted = pgTable(
  "earnings_routed",
  {
    id: bigint("id", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
    agentId: bigint("agent_id", { mode: "bigint" }).notNull(),
    gross: numeric("gross").notNull(),
    skim: numeric("skim").notNull(),
    forwarded: numeric("forwarded").notNull(),
    txHash: text("tx_hash").notNull(),
    logIndex: integer("log_index").notNull(),
    blockNumber: bigint("block_number", { mode: "bigint" }).notNull(),
    blockTimestamp: timestamp("block_timestamp", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("earnings_routed_tx_log_idx").on(t.txHash, t.logIndex),
    index("earnings_routed_agent_idx").on(t.agentId),
  ],
);

/** Append-only log of CreditOracle.ScorePosted events. */
export const scoreHistory = pgTable(
  "score_history",
  {
    id: bigint("id", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
    agentId: bigint("agent_id", { mode: "bigint" }).notNull(),
    score: integer("score").notNull(),
    limit: numeric("limit_amount").notNull(),
    rating: integer("rating").notNull(), // uint8 ordinal — decode via @slate/shared ratingFromUint8
    memoHash: text("memo_hash").notNull(),
    epoch: bigint("epoch", { mode: "bigint" }).notNull(),
    txHash: text("tx_hash").notNull(),
    logIndex: integer("log_index").notNull(),
    blockNumber: bigint("block_number", { mode: "bigint" }).notNull(),
    blockTimestamp: timestamp("block_timestamp", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("score_history_tx_log_idx").on(t.txHash, t.logIndex),
    index("score_history_agent_idx").on(t.agentId),
  ],
);

/**
 * Settled Circle Gateway/x402 payments — the raw underwriting signal. Sourced
 * from GET /v1/x402/transfers, keyed by Circle's own transfer id (a UUID, so
 * no (txHash, logIndex) composite is needed — Circle already guarantees
 * one record per transfer).
 */
export const settlements = pgTable(
  "settlements",
  {
    id: text("id").primaryKey(), // Circle x402 transfer id (UUID)
    agentId: bigint("agent_id", { mode: "bigint" }).notNull(), // resolved via toAddress -> agents.wallet
    fromAddress: text("from_address").notNull(),
    toAddress: text("to_address").notNull(),
    amount: numeric("amount").notNull(), // atomic units, per Circle's X402TransferResponse.amount
    token: text("token").notNull(),
    sendingNetwork: text("sending_network").notNull(),
    recipientNetwork: text("recipient_network").notNull(),
    status: text("status").notNull(), // received | batched | confirmed | completed | failed
    nonce: text("nonce").notNull(),
    txHash: text("tx_hash"),
    circleCreatedAt: timestamp("circle_created_at", { withTimezone: true }).notNull(),
    circleUpdatedAt: timestamp("circle_updated_at", { withTimezone: true }).notNull(),
    syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("settlements_agent_idx").on(t.agentId), index("settlements_status_idx").on(t.status)],
);

/**
 * x402 receipts as an underwriting signal. Until the facilitator (a later
 * slice) posts richer receipt data directly, each row mirrors the matching
 * `settlements` record it was derived from — see ingest/receipts.ts.
 */
export const x402Receipts = pgTable(
  "x402_receipts",
  {
    id: bigint("id", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
    settlementId: text("settlement_id")
      .notNull()
      .references(() => settlements.id),
    agentId: bigint("agent_id", { mode: "bigint" }).notNull(),
    payerAddress: text("payer_address").notNull(),
    amount: numeric("amount").notNull(),
    nonce: text("nonce").notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("x402_receipts_settlement_idx").on(t.settlementId), index("x402_receipts_agent_idx").on(t.agentId)],
);

/**
 * Dispute/refund tracking — feeds the scoring model's dispute-rate signal.
 * No ingestion source yet in this slice (disputes are reported by the
 * off-platform job system in a future slice); schema exists so scoring can
 * target a stable shape.
 */
export const disputes = pgTable("disputes", {
  id: bigint("id", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
  agentId: bigint("agent_id", { mode: "bigint" }).notNull(),
  jobRef: text("job_ref").notNull(),
  status: text("status").notNull(), // open | resolved | rejected
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
});

/** Periodic LiquidityPool snapshots for the protocol-overview KPI history. */
export const poolSnapshots = pgTable("pool_snapshots", {
  id: bigint("id", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
  totalAssets: numeric("total_assets").notNull(),
  totalBorrowed: numeric("total_borrowed").notNull(),
  reserveBalance: numeric("reserve_balance").notNull(),
  supplyRate: numeric("supply_rate").notNull(),
  borrowRate: numeric("borrow_rate").notNull(),
  blockNumber: bigint("block_number", { mode: "bigint" }).notNull(),
  blockTimestamp: timestamp("block_timestamp", { withTimezone: true }).notNull(),
  capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
});
