import { describe, expect, it } from "vitest";
import {
  accountAge,
  counterpartyDiversity,
  deriveEarningsWindow,
  disputeRate,
  earningsVelocity,
  onTimeRepayment,
  settlementVolume,
} from "../signals.js";
import { WEIGHTS } from "../constants.js";
import { GRACE_WINDOW_SECONDS, defaulterFixture, overUtilizerFixture, primeFixture, thinFileFixture } from "./fixtures.js";

describe("settlementVolume", () => {
  it("is zero for a thin file", () => {
    expect(settlementVolume(thinFileFixture().history.settlements)).toBe(0);
  });

  it("is within range and positive for a lifetime of ~$50k", () => {
    const points = settlementVolume(primeFixture().history.settlements);
    expect(points).toBeGreaterThan(0);
    expect(points).toBeLessThanOrEqual(WEIGHTS.volume);
  });
});

describe("onTimeRepayment", () => {
  it("is neutral (50%) for a thin file with no episodes", () => {
    const { draws, repayments } = thinFileFixture().history;
    expect(onTimeRepayment(draws, repayments, GRACE_WINDOW_SECONDS)).toBe(Math.round(WEIGHTS.onTime * 0.5));
  });

  it("is full points when every episode closes within grace", () => {
    const { draws, repayments } = primeFixture().history;
    expect(onTimeRepayment(draws, repayments, GRACE_WINDOW_SECONDS)).toBe(WEIGHTS.onTime);
  });

  it("penalizes a never-repaid draw as an implicit late episode", () => {
    const { draws, repayments } = defaulterFixture().history;
    expect(onTimeRepayment(draws, repayments, GRACE_WINDOW_SECONDS)).toBe(0);
  });

  it("scores a mixed on-time/late history proportionally between 0 and full", () => {
    const { draws, repayments } = overUtilizerFixture().history;
    const points = onTimeRepayment(draws, repayments, GRACE_WINDOW_SECONDS);
    expect(points).toBeGreaterThan(0);
    expect(points).toBeLessThan(WEIGHTS.onTime);
  });
});

describe("counterpartyDiversity", () => {
  it("is zero with no counterparties", () => {
    expect(counterpartyDiversity(thinFileFixture().counterparties)).toBe(0);
  });

  it("scores broad, even diversity highly", () => {
    const points = counterpartyDiversity(primeFixture().counterparties);
    expect(points).toBeGreaterThan(120);
    expect(points).toBeLessThanOrEqual(WEIGHTS.diversity);
  });

  it("penalizes heavy concentration in one or two counterparties", () => {
    const primePoints = counterpartyDiversity(primeFixture().counterparties);
    const concentratedPoints = counterpartyDiversity(overUtilizerFixture().counterparties);
    expect(concentratedPoints).toBeLessThan(primePoints);
  });
});

describe("accountAge", () => {
  it("is zero with no settled jobs", () => {
    expect(accountAge(thinFileFixture().history.settlements)).toBe(0);
  });

  it("hits the ceiling for a 400+ day history", () => {
    expect(accountAge(primeFixture().history.settlements)).toBe(WEIGHTS.age);
  });

  it("is partial for a ~60 day history", () => {
    const points = accountAge(defaulterFixture().history.settlements);
    expect(points).toBeGreaterThan(0);
    expect(points).toBeLessThan(WEIGHTS.age);
  });
});

describe("deriveEarningsWindow / earningsVelocity", () => {
  it("has no baseline for a thin file and scores neutral", () => {
    const { last7d, trailingAvgWeekly } = deriveEarningsWindow(thinFileFixture().history.settlements);
    expect(last7d).toBe(0);
    expect(trailingAvgWeekly).toBe(0);
    expect(earningsVelocity(thinFileFixture().history.settlements)).toBe(Math.round(WEIGHTS.velocity * 0.5));
  });

  it("scores above neutral for a recent uptick vs. baseline", () => {
    const points = earningsVelocity(primeFixture().history.settlements);
    expect(points).toBeGreaterThan(Math.round(WEIGHTS.velocity * 0.5));
  });

  it("scores zero for a stagnant recent window", () => {
    expect(earningsVelocity(overUtilizerFixture().history.settlements)).toBe(0);
  });
});

describe("disputeRate", () => {
  it("is neutral (50%) with zero completed jobs", () => {
    const { disputes, settlements } = thinFileFixture().history;
    expect(disputeRate(disputes, settlements)).toBe(Math.round(WEIGHTS.dispute * 0.5));
  });

  it("is full points when jobs exist but no disputes were ingested", () => {
    const { disputes, settlements } = primeFixture().history;
    expect(disputeRate(disputes, settlements)).toBe(WEIGHTS.dispute);
  });

  it("scores lower when disputes are present", () => {
    const { disputes, settlements } = defaulterFixture().history;
    const points = disputeRate(disputes, settlements);
    expect(points).toBeGreaterThan(0);
    expect(points).toBeLessThan(WEIGHTS.dispute);
  });
});
