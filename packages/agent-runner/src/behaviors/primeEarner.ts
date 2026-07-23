import { earn } from "../actions/earn.js";
import { drawCredit, currentDebt } from "../actions/borrow.js";
import { pickCustomer } from "./rotation.js";
import type { Behavior } from "./types.js";

const WARMUP_ROUNDS = 6;
const REPAY_ROUNDS = 4;

/** Reliable prime earner: broad earnings across many counterparties, a modest
 * draw, then enough earns that the skim fully repays it. Ends top-band, debt
 * cleared, never delinquent. */
export const behavior: Behavior = {
  async warmup(ctx) {
    const amount = ctx.params.earnUsdc ?? 300_000_000n;
    for (let i = 0; i < WARMUP_ROUNDS; i++) {
      await earn(ctx.agentId, amount, pickCustomer(ctx, i));
    }
  },
  async act(ctx) {
    const amount = ctx.params.earnUsdc ?? 300_000_000n;
    const drawAmount = ctx.params.drawUsdc ?? 3_000_000n;
    await drawCredit(ctx.agentId, drawAmount);
    for (let i = 0; i < REPAY_ROUNDS; i++) {
      await earn(ctx.agentId, amount, pickCustomer(ctx, i));
    }
    console.log(`  primeEarner agent ${ctx.agentId}: residual debt ${await currentDebt(ctx.agentId)}`);
  },
};
