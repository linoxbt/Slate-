import type { RatingBand } from "@slate/shared";

export const WEIGHTS = {
  volume: 260,
  onTime: 240,
  diversity: 180,
  age: 140,
  velocity: 120,
  dispute: 60,
} as const;

/** Keep in sync with contracts/script/SeedConfig.s.sol RiskParams.concentrationCapBps. */
export const CONCENTRATION_CAP_BPS = 3500;

export const DIVERSITY_COUNT_CAP = 10;

// Volume/age calibration is env-overridable so a testnet run (tiny amounts,
// newborn agents) can use a "testnet profile" without recalibrating the
// mainnet-scale defaults the fixture tests are written against.
export const VOLUME_FLOOR_USDC = Number(process.env.SCORING_VOLUME_FLOOR_USDC ?? 100);
export const VOLUME_CEILING_USDC = Number(process.env.SCORING_VOLUME_CEILING_USDC ?? 1_000_000);
export const AGE_CEILING_DAYS = Number(process.env.SCORING_AGE_CEILING_DAYS ?? 365);

/** Rating -> weekly-earnings multiple for the credit limit formula. Tunable business parameter. */
export const SCORE_MULTIPLIER: Record<RatingBand, number> = {
  A1: 1.5,
  A2: 1.4,
  A3: 1.3,
  B1: 1.1,
  B2: 0.9,
  C1: 0.7,
  C2: 0.5,
  D: 0,
};

/** Per-rating credit limit ceiling, in whole USDC (not 6-decimal atomic units). Tunable business parameter. */
export const TRANCHE_CAP_USDC: Record<RatingBand, number> = {
  A1: 250_000,
  A2: 200_000,
  A3: 150_000,
  B1: 100_000,
  B2: 60_000,
  C1: 30_000,
  C2: 10_000,
  D: 0,
};

/** Display-only APR spread added on top of the on-chain base+utilization rate.
 * Not enforced on-chain — LiquidityPool/InterestMath have no per-rating spread. */
export const APR_SPREAD_BPS: Record<RatingBand, number> = {
  A1: 400,
  A2: 400,
  A3: 400,
  B1: 700,
  B2: 700,
  C1: 1200,
  C2: 1200,
  D: 0,
};
