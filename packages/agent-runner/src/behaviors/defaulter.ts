import { earn } from "../actions/earn.js";
import { drawCredit, limitOf } from "../actions/borrow.js";
import { pickCustomer } from "./rotation.js";
import type { Behavior } from "./types.js";

const WARMUP_ROUNDS = 4;

/** Deliberate defaulter: earns enough across a few counterparties to earn a
 * credit line, draws a chunk of it, then goes silent. The final delinquency
 * sweep (grace window) freezes it. Ends frozen/delinquent — the negative
 * data point. */
export const behavior: Behavior = {
  async warmup(ctx) {
    const amount = ctx.params.earnUsdc ?? 200_000_000n;
    for (let i = 0; i < WARMUP_ROUNDS; i++) {
      await earn(ctx.agentId, amount, pickCustomer(ctx, i));
    }
  },
  async act(ctx) {
    // Draw the smaller of a configured amount or half the limit — then never repay.
    const limit = await limitOf(ctx.agentId);
    const configured = ctx.params.drawUsdc ?? 2_000_000n;
    const drawAmount = configured < limit / 2n ? configured : limit / 2n;
    if (drawAmount > 0n) await drawCredit(ctx.agentId, drawAmount);
    console.log(`  defaulter agent ${ctx.agentId}: drew ${drawAmount} of limit ${limit}, will not earn`);
  },
};
