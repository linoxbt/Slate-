import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  agents,
  creditLines,
  disputes,
  draws,
  earningsRouted,
  poolSnapshots,
  repayments,
  scoreHistory,
  settlements,
} from "../db/schema.js";

export async function getAgentHistory(agentId: bigint) {
  const [agent] = await db.select().from(agents).where(eq(agents.agentId, agentId)).limit(1);
  const [creditLine] = await db.select().from(creditLines).where(eq(creditLines.agentId, agentId)).limit(1);

  const [agentDraws, agentRepayments, agentScores, agentSettlements, agentDisputes, agentEarningsRouted] =
    await Promise.all([
      db.select().from(draws).where(eq(draws.agentId, agentId)).orderBy(desc(draws.blockTimestamp)),
      db.select().from(repayments).where(eq(repayments.agentId, agentId)).orderBy(desc(repayments.blockTimestamp)),
      db.select().from(scoreHistory).where(eq(scoreHistory.agentId, agentId)).orderBy(desc(scoreHistory.epoch)),
      db.select().from(settlements).where(eq(settlements.agentId, agentId)).orderBy(desc(settlements.circleCreatedAt)),
      db.select().from(disputes).where(eq(disputes.agentId, agentId)).orderBy(desc(disputes.createdAt)),
      db.select().from(earningsRouted).where(eq(earningsRouted.agentId, agentId)).orderBy(desc(earningsRouted.blockTimestamp)),
    ]);

  return {
    agent: agent ?? null,
    creditLine: creditLine ?? null,
    draws: agentDraws,
    repayments: agentRepayments,
    scoreHistory: agentScores,
    settlements: agentSettlements,
    disputes: agentDisputes,
    earningsRouted: agentEarningsRouted,
  };
}

/** Agents joined with their current CreditLine state — feeds the credit market table. */
export async function listAgentsWithState() {
  return db
    .select({
      agentId: agents.agentId,
      wallet: agents.wallet,
      endpoint: agents.endpoint,
      metadataUri: agents.metadataUri,
      frozen: agents.frozen,
      delinquent: agents.delinquent,
      registeredAt: agents.registeredAt,
      principal: creditLines.principal,
      skimBps: creditLines.skimBps,
      active: creditLines.active,
    })
    .from(agents)
    .leftJoin(creditLines, eq(creditLines.agentId, agents.agentId))
    .orderBy(desc(agents.registeredAt));
}

export async function getSettlementsSince(agentId: bigint, since: Date) {
  return db
    .select()
    .from(settlements)
    .where(and(eq(settlements.agentId, agentId), gte(settlements.circleCreatedAt, since)))
    .orderBy(desc(settlements.circleCreatedAt));
}

export async function getPoolSnapshot() {
  const [latest] = await db.select().from(poolSnapshots).orderBy(desc(poolSnapshots.blockNumber)).limit(1);
  return latest ?? null;
}

/** Pool snapshot nearest to (but not after) `at`, for 7d KPI deltas. */
export async function getPoolSnapshotNear(at: Date) {
  const [row] = await db
    .select()
    .from(poolSnapshots)
    .where(lte(poolSnapshots.capturedAt, at))
    .orderBy(desc(poolSnapshots.capturedAt))
    .limit(1);
  return row ?? null;
}

/** Latest ScorePosted row per agent (DISTINCT ON agent_id). */
export async function getLatestScores() {
  return db.execute<{
    agent_id: string;
    score: number;
    limit_amount: string;
    rating: number;
    memo_hash: string;
    epoch: string;
    block_timestamp: Date;
  }>(sql`
    SELECT DISTINCT ON (agent_id)
      agent_id, score, limit_amount, rating, memo_hash, epoch, block_timestamp
    FROM score_history
    ORDER BY agent_id, epoch DESC, id DESC
  `).then((r) => r.rows);
}

/** Distinct paying counterparties for an agent — feeds the diversity/HHI signal. */
export async function getCounterparties(agentId: bigint) {
  return db
    .select({
      fromAddress: settlements.fromAddress,
      totalAmount: sql<string>`sum(${settlements.amount})`,
      paymentCount: sql<number>`count(*)`,
    })
    .from(settlements)
    .where(and(eq(settlements.agentId, agentId), eq(settlements.status, "completed")))
    .groupBy(settlements.fromAddress);
}

export type ActivityKind = "draw" | "repayment" | "score" | "settlement" | "onboarded" | "earn";

export interface ActivityEvent {
  kind: ActivityKind;
  agentId: string;
  amount: string | null;
  txHash: string | null;
  timestamp: Date;
  detail: Record<string, string | number | boolean | null>;
}

/** Unified activity feed for the overview SSE + protocol activity panel. */
export async function listRecentActivity(limit = 50, since?: Date): Promise<ActivityEvent[]> {
  // Fetch each stream separately (simpler than a fragile multi-clause UNION with
  // drizzle parameter binding), then merge-sort in process. Volumes are small
  // for the testnet MVP feed.
  const sinceFilter = <T,>(rows: T[], getTs: (r: T) => Date): T[] =>
    since ? rows.filter((r) => getTs(r) > since) : rows;

  const [drawRows, repayRows, scoreRows, settleRows, earnRows, agentRows] = await Promise.all([
    db.select().from(draws).orderBy(desc(draws.blockTimestamp)).limit(limit),
    db.select().from(repayments).orderBy(desc(repayments.blockTimestamp)).limit(limit),
    db.select().from(scoreHistory).orderBy(desc(scoreHistory.blockTimestamp)).limit(limit),
    db.select().from(settlements).orderBy(desc(settlements.circleCreatedAt)).limit(limit),
    db.select().from(earningsRouted).orderBy(desc(earningsRouted.blockTimestamp)).limit(limit),
    db.select().from(agents).orderBy(desc(agents.registeredAt)).limit(limit),
  ]);

  const events: ActivityEvent[] = [];

  for (const d of sinceFilter(drawRows, (r) => r.blockTimestamp)) {
    events.push({
      kind: "draw",
      agentId: d.agentId.toString(),
      amount: d.amount,
      txHash: d.txHash,
      timestamp: d.blockTimestamp,
      detail: { newDebt: d.newDebt },
    });
  }
  for (const r of sinceFilter(repayRows, (row) => row.blockTimestamp)) {
    events.push({
      kind: "repayment",
      agentId: r.agentId.toString(),
      amount: String(Number(r.principal) + Number(r.interest)),
      txHash: r.txHash,
      timestamp: r.blockTimestamp,
      detail: { principal: r.principal, interest: r.interest, remainingDebt: r.remainingDebt },
    });
  }
  for (const s of sinceFilter(scoreRows, (row) => row.blockTimestamp)) {
    events.push({
      kind: "score",
      agentId: s.agentId.toString(),
      amount: s.limit,
      txHash: s.txHash,
      timestamp: s.blockTimestamp,
      detail: { score: s.score, rating: s.rating, epoch: s.epoch.toString() },
    });
  }
  for (const s of sinceFilter(settleRows, (row) => row.circleCreatedAt)) {
    events.push({
      kind: "settlement",
      agentId: s.agentId.toString(),
      amount: s.amount,
      txHash: s.txHash,
      timestamp: s.circleCreatedAt,
      detail: { status: s.status, from: s.fromAddress },
    });
  }
  for (const e of sinceFilter(earnRows, (row) => row.blockTimestamp)) {
    events.push({
      kind: "earn",
      agentId: e.agentId.toString(),
      amount: e.gross,
      txHash: e.txHash,
      timestamp: e.blockTimestamp,
      detail: { skim: e.skim, forwarded: e.forwarded },
    });
  }
  for (const a of sinceFilter(agentRows, (row) => row.registeredAt)) {
    events.push({
      kind: "onboarded",
      agentId: a.agentId.toString(),
      amount: null,
      txHash: a.registeredTxHash,
      timestamp: a.registeredAt,
      detail: { wallet: a.wallet, frozen: a.frozen },
    });
  }

  events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  return events.slice(0, limit);
}

/** Aggregate counters for protocol KPI cards. */
export async function getProtocolCounts() {
  const [row] = await db
    .select({
      agentCount: sql<number>`count(*)::int`,
      frozenCount: sql<number>`count(*) filter (where ${agents.frozen})::int`,
      delinquentCount: sql<number>`count(*) filter (where ${agents.delinquent})::int`,
    })
    .from(agents);

  const [lines] = await db
    .select({
      activeLines: sql<number>`count(*) filter (where ${creditLines.active})::int`,
      totalPrincipal: sql<string>`coalesce(sum(${creditLines.principal}), 0)::text`,
    })
    .from(creditLines);

  const [avgScore] = await db.execute<{ avg_score: string | null }>(sql`
    SELECT avg(score)::text AS avg_score FROM (
      SELECT DISTINCT ON (agent_id) score
      FROM score_history
      ORDER BY agent_id, epoch DESC, id DESC
    ) latest
  `).then((r) => r.rows);

  return {
    agentCount: row?.agentCount ?? 0,
    frozenCount: row?.frozenCount ?? 0,
    delinquentCount: row?.delinquentCount ?? 0,
    activeLines: lines?.activeLines ?? 0,
    totalPrincipal: lines?.totalPrincipal ?? "0",
    avgScore: avgScore?.avg_score ? Number(avgScore.avg_score) : null,
  };
}
