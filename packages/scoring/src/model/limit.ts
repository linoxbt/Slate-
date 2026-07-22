import { ratingFromScore, type RatingBand } from "@slate/shared";
import { APR_SPREAD_BPS, CONCENTRATION_CAP_BPS, SCORE_MULTIPLIER, TRANCHE_CAP_USDC } from "./constants.js";
import type { Counterparties } from "./signals.js";

/** Share (bps) of lifetime settled volume from the single largest counterparty. */
export function topCounterpartyShareBps(counterparties: Counterparties): number {
  if (counterparties.length === 0) return 0;

  const totals = counterparties.map((c) => Number(c.totalAmount));
  const sum = totals.reduce((a, b) => a + b, 0);
  if (sum <= 0) return 0;

  const top = Math.max(...totals);
  return Math.round((top / sum) * 10_000);
}

/**
 * Credit limit in 6-decimal USDC atomic units, matching CreditOracle.Score.limit
 * (uint96). weeklyEarningsUsdc is whole-USDC (see signals.ts's deriveEarningsWindow).
 * >35% single-payer concentration proportionally scales the limit down rather
 * than cutting it off at a cliff.
 */
export function computeLimit(score: number, weeklyEarningsUsdc: number, topShareBps: number): bigint {
  const rating = ratingFromScore(score);
  if (rating === "D") return 0n;

  const multiplierCap = SCORE_MULTIPLIER[rating] * weeklyEarningsUsdc;
  const trancheCap = TRANCHE_CAP_USDC[rating];
  let raw = Math.min(multiplierCap, trancheCap);

  if (topShareBps > CONCENTRATION_CAP_BPS) {
    raw *= CONCENTRATION_CAP_BPS / topShareBps;
  }

  return BigInt(Math.floor(Math.max(raw, 0) * 1e6));
}

/** Display-only: not enforced on-chain (LiquidityPool/InterestMath have no per-rating spread). */
export function effectiveAprBps(baseAprBps: number, rating: RatingBand): number {
  return baseAprBps + APR_SPREAD_BPS[rating];
}
