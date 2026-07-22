import type { Address, Hex } from "viem";
import type { RatingBand } from "./rating.js";

/** Mirrors CreditOracle.Score. */
export interface Score {
  score: number;
  limit: bigint;
  rating: RatingBand;
  memoHash: Hex;
  epoch: bigint;
}

/** Mirrors AgentRegistry.Agent. */
export interface AgentProfile {
  agentId: bigint;
  wallet: Address;
  metadataURI: string;
  endpoint: string;
  registeredAt: bigint;
  frozen: boolean;
  delinquent: boolean;
}

/** Shape only — populated by the future scoring package. */
export interface SignalBreakdown {
  settlementVolume: { points: number; max: 260 };
  onTimeRepayment: { points: number; max: 240 };
  counterpartyDiversity: { points: number; max: 180 };
  accountAge: { points: number; max: 140 };
  earningsVelocity: { points: number; max: 120 };
  disputeRate: { points: number; max: 60 };
}

/** Mirrors CreditLine.Position plus its derived currentDebt(). */
export interface CreditLineState {
  agentId: bigint;
  principal: bigint;
  indexSnapshot: bigint;
  openedAt: bigint;
  skimBps: number;
  active: boolean;
  currentDebt: bigint;
}

/** Mirrors LiquidityPool's aggregate state. */
export interface PoolState {
  totalAssets: bigint;
  totalBorrowed: bigint;
  reserveBalance: bigint;
  supplyRate: bigint;
  borrowRate: bigint;
}

export interface TrancheExposure {
  rating: RatingBand;
  borrowerCount: number;
  exposure: bigint;
  avgApr: number;
  lossRateBps: number;
}

/** Shape only — populated by the future indexer package. */
export interface SettlementEvent {
  payer: Address;
  payee: Address;
  amount: bigint;
  timestamp: bigint;
  txHash: Hex;
  logIndex: number;
}

export type { RatingBand };
