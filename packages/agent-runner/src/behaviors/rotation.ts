import type { BehaviorCtx } from "./types.js";
import type { LocalAgentWallet } from "../wallet/localAgentWallet.js";

/**
 * Picks the counterparty for round `i`, offset by the agent's id.
 *
 * A plain `customers[i % len]` makes every agent start at customers[0], so the
 * first customer funds a share of nearly every earn in the swarm while the last
 * ones barely spend. That skew is invisible on anvil (customers are minted more
 * USDC on demand) but fatal on a real chain, where each customer holds a fixed
 * faucet-funded balance and customers[0] runs dry long before the others.
 *
 * Offsetting by agentId staggers the starting point per agent, which flattens
 * spend across the pool while still rotating through distinct counterparties —
 * so the earnings-diversity signal is unchanged.
 */
export function pickCustomer(ctx: BehaviorCtx, i: number): LocalAgentWallet {
  const index = (i + Number(ctx.agentId)) % ctx.customers.length;
  return ctx.customers[index]!;
}
