import type { SignalBreakdown } from "@slate/shared";
import {
  accountAge,
  counterpartyDiversity,
  disputeRate,
  earningsVelocity,
  onTimeRepayment,
  settlementVolume,
  type AgentHistory,
  type Counterparties,
} from "./signals.js";

export interface ScoreResult {
  score: number;
  breakdown: SignalBreakdown;
  warnings: string[];
}

export function computeScore(
  history: AgentHistory,
  counterparties: Counterparties,
  graceWindowSeconds: number,
  now: number = Date.now(),
): ScoreResult {
  const warnings: string[] = [];

  // The settlements table holds the agent's earnings — Circle Gateway rows
  // (when available) and on-chain FacilitatorSettler.Settled rows (real payer),
  // both ingested by the indexer.
  const earnings = history.settlements;

  const volumePoints = settlementVolume(earnings);
  const onTimePoints = onTimeRepayment(history.draws, history.repayments, graceWindowSeconds, now / 1000);
  const diversityPoints = counterpartyDiversity(counterparties);
  const agePoints = accountAge(earnings, now);
  const velocityPoints = earningsVelocity(earnings, now);
  const disputePoints = disputeRate(history.disputes, earnings);

  if (history.disputes.length === 0) {
    warnings.push("disputeRate: no dispute ingestion source connected — treated as zero");
  }
  if (earnings.length === 0) {
    warnings.push("thin file: no earnings (Circle settlements or on-chain routed) for this agent");
  }

  const breakdown: SignalBreakdown = {
    settlementVolume: { points: volumePoints, max: 260 },
    onTimeRepayment: { points: onTimePoints, max: 240 },
    counterpartyDiversity: { points: diversityPoints, max: 180 },
    accountAge: { points: agePoints, max: 140 },
    earningsVelocity: { points: velocityPoints, max: 120 },
    disputeRate: { points: disputePoints, max: 60 },
  };

  const total = volumePoints + onTimePoints + diversityPoints + agePoints + velocityPoints + disputePoints;
  const score = Math.max(0, Math.min(1000, total));

  return { score, breakdown, warnings };
}
