import { earn } from "../actions/earn.js";
import { drawCredit, limitOf } from "../actions/borrow.js";
import { pickCustomer } from "./rotation.js";
import type { Behavior } from "./types.js";

const WARMUP_ROUNDS = 4;

/** Over-utilizer: earns enough across a few counterparties to establish a
 * limit, draws up to ~its full limit, then only earns a token amount. Ends with
 * high utilization and lingering debt (depressed score), but keeps just enough
 * activity to avoid the delinquency freeze. */
export const behavior: Behavior = {
  async warmup(ctx) {
    const amount = ctx.params.earnUsdc ?? 200_000_000n;
    for (let i = 0; i < WARMUP_ROUNDS; i++) {
      await earn(ctx.agentId, amount, pickCustomer(ctx, i));
    }
  },
  async act(ctx) {
    const pct = BigInt(ctx.params.drawToLimitPct ?? 90);
    const limit = await limitOf(ctx.agentId);
    const drawAmount = (limit * pct) / 100n;
    if (drawAmount > 0n) await drawCredit(ctx.agentId, drawAmount);
    await earn(ctx.agentId, ctx.params.earnUsdc ?? 200_000_000n, pickCustomer(ctx, WARMUP_ROUNDS)); // token repay
    console.log(`  overUtilizer agent ${ctx.agentId}: drew ${drawAmount} of limit ${limit}`);
  },
};
