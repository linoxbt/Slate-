import { describe, expect, it } from "vitest";
import { computeLimit, topCounterpartyShareBps } from "../limit.js";
import { CONCENTRATION_CAP_BPS, SCORE_MULTIPLIER, TRANCHE_CAP_USDC } from "../constants.js";
import { overUtilizerFixture, primeFixture } from "./fixtures.js";

describe("computeLimit", () => {
  it("is zero for a D-rated score regardless of earnings", () => {
    expect(computeLimit(300, 10_000, 0)).toBe(0n);
  });

  it("applies the score multiplier below the tranche cap", () => {
    // score 700 -> B1 (multiplier 1.1), weeklyEarnings well under the tranche cap.
    const limit = computeLimit(700, 1_000, 0);
    expect(limit).toBe(BigInt(Math.floor(SCORE_MULTIPLIER.B1 * 1_000 * 1e6)));
  });

  it("caps at the tranche ceiling when the multiplier would exceed it", () => {
    // score 850 -> A1 (multiplier 1.5), huge weeklyEarnings should hit the tranche cap instead.
    const limit = computeLimit(850, 10_000_000, 0);
    expect(limit).toBe(BigInt(TRANCHE_CAP_USDC.A1 * 1e6));
  });

  it("proportionally scales the limit down when concentration exceeds the cap", () => {
    const uncapped = computeLimit(700, 5_000, CONCENTRATION_CAP_BPS); // exactly at the cap -> no scale-down
    const overCap = computeLimit(700, 5_000, 7_500); // over-utilizer-shaped: 75% single-payer share

    expect(overCap).toBeLessThan(uncapped);
    // Scaling factor should match CONCENTRATION_CAP_BPS / topShareBps exactly.
    const expected = (uncapped * BigInt(CONCENTRATION_CAP_BPS)) / 7_500n;
    expect(overCap).toBe(expected);
  });

  it("leaves the limit untouched when concentration is within the cap", () => {
    const withinCap = computeLimit(700, 5_000, 2_000);
    const noConcentrationInfo = computeLimit(700, 5_000, 0);
    expect(withinCap).toBe(noConcentrationInfo);
  });
});

describe("topCounterpartyShareBps", () => {
  it("is zero with no counterparties", () => {
    expect(topCounterpartyShareBps([])).toBe(0);
  });

  it("is at or below the concentration cap for the prime fixture's broad diversity", () => {
    const bps = topCounterpartyShareBps(primeFixture().counterparties);
    expect(bps).toBeLessThanOrEqual(CONCENTRATION_CAP_BPS);
  });

  it("exceeds the concentration cap for the over-utilizer fixture's heavy concentration", () => {
    const bps = topCounterpartyShareBps(overUtilizerFixture().counterparties);
    expect(bps).toBeGreaterThan(CONCENTRATION_CAP_BPS);
  });
});
