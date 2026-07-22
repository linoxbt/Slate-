import type { AgentWallet } from "../wallet/agentWallet.js";
import type { LocalAgentWallet } from "../wallet/localAgentWallet.js";

/** Everything a behavior needs to drive one agent's trajectory. */
export interface BehaviorCtx {
  agentId: bigint;
  agentWallet: AgentWallet;
  /** Pool of customer-payers (local wallets). Behaviors rotate across them so
   * an agent earns from multiple distinct counterparties — the diversity signal. */
  customers: LocalAgentWallet[];
  params: {
    drawUsdc?: bigint;
    earnUsdc?: bigint;
    drawToLimitPct?: number;
  };
}

/**
 * Two-phase so the swarm can re-score between them: an agent must EARN first
 * (building the earnings history that gives it a non-zero credit limit) before
 * it can meaningfully DRAW. `warmup` runs pre-score; `act` runs post-score.
 */
export interface Behavior {
  warmup(ctx: BehaviorCtx): Promise<void>;
  act(ctx: BehaviorCtx): Promise<void>;
}
