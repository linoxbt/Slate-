import { describe, expect, it } from "vitest";
import { ratingFromScore } from "@slate/shared";
import { computeScore } from "../score.js";
import { GRACE_WINDOW_SECONDS, defaulterFixture, overUtilizerFixture, primeFixture, thinFileFixture } from "./fixtures.js";

describe("computeScore", () => {
  it("scores a thin file at exactly 210 (D) — every empty-history default is exercised", () => {
    const { history, counterparties } = thinFileFixture();
    const { score, breakdown, warnings } = computeScore(history, counterparties, GRACE_WINDOW_SECONDS);

    // 0(volume) + 120(onTime neutral) + 0(diversity) + 0(age) + 60(velocity neutral) + 30(dispute neutral)
    expect(score).toBe(210);
    expect(ratingFromScore(score)).toBe("D");
    expect(breakdown.settlementVolume.points).toBe(0);
    expect(breakdown.onTimeRepayment.points).toBe(120);
    expect(warnings).toContain("thin file: no earnings (Circle settlements or on-chain routed) for this agent");
    expect(warnings).toContain("disputeRate: no dispute ingestion source connected — treated as zero");
  });

  it("scores a prime agent in the A band", () => {
    const { history, counterparties } = primeFixture();
    const { score } = computeScore(history, counterparties, GRACE_WINDOW_SECONDS);

    expect(score).toBeGreaterThanOrEqual(800);
    expect(ratingFromScore(score)).toMatch(/^A/);
  });

  it("orders an over-utilizer well below a prime agent's score", () => {
    const thin = computeScore(thinFileFixture().history, thinFileFixture().counterparties, GRACE_WINDOW_SECONDS);
    const overUtilizer = computeScore(
      overUtilizerFixture().history,
      overUtilizerFixture().counterparties,
      GRACE_WINDOW_SECONDS,
    );
    const prime = computeScore(primeFixture().history, primeFixture().counterparties, GRACE_WINDOW_SECONDS);

    expect(overUtilizer.score).toBeLessThan(prime.score);
    expect(overUtilizer.score).toBeGreaterThan(0);
    expect(thin.score).toBeLessThan(prime.score);
  });

  it("scores a defaulter under 300 (D), driven by a zero on-time-repayment signal", () => {
    const { history, counterparties } = defaulterFixture();
    const { score, breakdown } = computeScore(history, counterparties, GRACE_WINDOW_SECONDS);

    expect(score).toBeLessThan(300);
    expect(ratingFromScore(score)).toBe("D");
    expect(breakdown.onTimeRepayment.points).toBe(0);
  });

  it("every signal's points stay within its documented max", () => {
    for (const fixture of [thinFileFixture(), primeFixture(), overUtilizerFixture(), defaulterFixture()]) {
      const { breakdown } = computeScore(fixture.history, fixture.counterparties, GRACE_WINDOW_SECONDS);
      for (const signal of Object.values(breakdown)) {
        expect(signal.points).toBeGreaterThanOrEqual(0);
        expect(signal.points).toBeLessThanOrEqual(signal.max);
      }
    }
  });
});
