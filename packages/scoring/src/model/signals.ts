import type { getAgentHistory, getCounterparties } from "@slate/indexer/read";
import { AGE_CEILING_DAYS, DIVERSITY_COUNT_CAP, VOLUME_CEILING_USDC, VOLUME_FLOOR_USDC, WEIGHTS } from "./constants.js";

export type AgentHistory = Awaited<ReturnType<typeof getAgentHistory>>;
export type Counterparties = Awaited<ReturnType<typeof getCounterparties>>;

/** Minimal shape the earnings-based signals need. Both Circle `settlements`
 * rows and on-chain FacilitatorSettler.Settled rows (indexed into the same
 * `settlements` table) normalize to this. */
export interface EarningRecord {
  amount: string;
  status: string;
  circleCreatedAt: Date;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

/** Lifetime settled USDC earned (agent as payee), log-scaled. Absence is meaningfully zero. */
export function settlementVolume(earnings: EarningRecord[]): number {
  const raw = earnings
    .filter((s) => s.status === "completed")
    .reduce((sum, s) => sum + Number(s.amount) / 1e6, 0);
  if (raw <= 0) return 0;

  const num = Math.log10(raw + 1) - Math.log10(VOLUME_FLOOR_USDC + 1);
  const den = Math.log10(VOLUME_CEILING_USDC + 1) - Math.log10(VOLUME_FLOOR_USDC + 1);
  return clamp(Math.round(WEIGHTS.volume * (num / den)), 0, WEIGHTS.volume);
}

/**
 * No on-chain due-date concept exists — CreditLine is a continuous revolving
 * line, not term loans. Derives "episodes" from newDebt/remainingDebt/
 * blockTimestamp: an episode opens at a draw that moves debt 0->positive and
 * closes at the first subsequent repayment with remainingDebt === 0n. A
 * still-open episode past the grace window at evaluation time counts as an
 * implicit late episode, so never repaying can't dodge the denominator.
 */
export function onTimeRepayment(
  draws: AgentHistory["draws"],
  repayments: AgentHistory["repayments"],
  graceWindowSeconds: number,
  nowSeconds: number = Date.now() / 1000,
): number {
  type TimelineEvent =
    | { type: "draw"; timestamp: number; logIndex: number }
    | { type: "repay"; timestamp: number; logIndex: number; remainingDebt: bigint };

  const events: TimelineEvent[] = [
    ...draws.map(
      (d): TimelineEvent => ({ type: "draw", timestamp: d.blockTimestamp.getTime() / 1000, logIndex: d.logIndex }),
    ),
    ...repayments.map(
      (r): TimelineEvent => ({
        type: "repay",
        timestamp: r.blockTimestamp.getTime() / 1000,
        logIndex: r.logIndex,
        remainingDebt: BigInt(r.remainingDebt),
      }),
    ),
  ].sort((a, b) => a.timestamp - b.timestamp || a.logIndex - b.logIndex);

  let episodeOpen = false;
  let openedAt = 0;
  let totalEpisodes = 0;
  let onTimeEpisodes = 0;

  for (const ev of events) {
    if (ev.type === "draw") {
      if (!episodeOpen) {
        episodeOpen = true;
        openedAt = ev.timestamp;
      }
    } else if (episodeOpen && ev.remainingDebt === 0n) {
      totalEpisodes += 1;
      if (ev.timestamp - openedAt <= graceWindowSeconds) onTimeEpisodes += 1;
      episodeOpen = false;
    }
  }

  if (episodeOpen && nowSeconds - openedAt > graceWindowSeconds) {
    totalEpisodes += 1; // still open past grace -> implicit late episode
  }

  if (totalEpisodes === 0) return Math.round(WEIGHTS.onTime * 0.5); // neutral for thin files
  return Math.round(WEIGHTS.onTime * (onTimeEpisodes / totalEpisodes));
}

/** Distinct counterparties + HHI concentration. The >35% single-payer cap
 * itself is applied to the credit limit (model/limit.ts), not scored again
 * here — avoids double-penalizing concentration. */
export function counterpartyDiversity(counterparties: Counterparties): number {
  const distinct = counterparties.length;
  if (distinct === 0) return 0;

  const totals = counterparties.map((c) => Number(c.totalAmount));
  const sum = totals.reduce((a, b) => a + b, 0);
  if (sum <= 0) return 0;

  const countComponent = Math.min(distinct, DIVERSITY_COUNT_CAP) / DIVERSITY_COUNT_CAP;
  const hhi = totals.reduce((acc, t) => acc + (t / sum) ** 2, 0);
  const concentrationComponent = 1 - hhi;

  return clamp(Math.round(90 * countComponent + 90 * concentrationComponent), 0, WEIGHTS.diversity);
}

/** Days since the first *settled* job (not registration date), log-scaled. */
export function accountAge(earnings: EarningRecord[], nowMs: number = Date.now()): number {
  const completed = earnings.filter((s) => s.status === "completed");
  if (completed.length === 0) return 0;

  const earliest = Math.min(...completed.map((s) => s.circleCreatedAt.getTime()));
  const days = (nowMs - earliest) / (1000 * 60 * 60 * 24);
  if (days <= 0) return 0;

  const points = Math.round(WEIGHTS.age * clamp(Math.log10(days + 1) / Math.log10(AGE_CEILING_DAYS + 1), 0, 1));
  return clamp(points, 0, WEIGHTS.age);
}

/** Shared by earningsVelocity() and limit.ts's weeklyEarnings input, so both
 * read the same window without duplicating the underlying data pass. */
export function deriveEarningsWindow(
  earnings: EarningRecord[],
  nowMs: number = Date.now(),
): { last7d: number; trailingAvgWeekly: number } {
  const completed = earnings.filter((s) => s.status === "completed");
  const day = 24 * 60 * 60 * 1000;
  const last7dCutoff = nowMs - 7 * day;
  const trailingStart = nowMs - 35 * day; // 5 weeks back
  const trailingEnd = last7dCutoff;

  const last7d = completed
    .filter((s) => s.circleCreatedAt.getTime() >= last7dCutoff)
    .reduce((sum, s) => sum + Number(s.amount) / 1e6, 0);

  const trailingTotal = completed
    .filter((s) => s.circleCreatedAt.getTime() >= trailingStart && s.circleCreatedAt.getTime() < trailingEnd)
    .reduce((sum, s) => sum + Number(s.amount) / 1e6, 0);

  return { last7d, trailingAvgWeekly: trailingTotal / 4 };
}

/** 7-day rolling earnings vs. the trailing 4-week baseline. */
export function earningsVelocity(earnings: EarningRecord[], nowMs: number = Date.now()): number {
  const { last7d, trailingAvgWeekly } = deriveEarningsWindow(earnings, nowMs);
  if (trailingAvgWeekly <= 0) return Math.round(WEIGHTS.velocity * 0.5); // neutral, no baseline yet

  const ratio = last7d / trailingAvgWeekly;
  return clamp(Math.round(WEIGHTS.velocity * clamp(ratio / 2, 0, 1)), 0, WEIGHTS.velocity);
}

/**
 * The `disputes` table has zero ingestion source right now (no facilitator
 * exists yet to report disputes), so `disputedJobs` is currently always 0.
 * `totalJobs>0 && disputedJobs===0` is optimistic-by-construction: absence of
 * dispute *ingestion* is indistinguishable from absence of disputes.
 */
export function disputeRate(disputes: AgentHistory["disputes"], earnings: EarningRecord[]): number {
  const totalJobs = earnings.filter((s) => s.status === "completed").length;
  const disputedJobs = disputes.length;

  if (totalJobs === 0) return Math.round(WEIGHTS.dispute * 0.5); // neutral for thin files
  if (disputedJobs === 0) return WEIGHTS.dispute;

  return clamp(Math.round(WEIGHTS.dispute * (1 - disputedJobs / totalJobs)), 0, WEIGHTS.dispute);
}
