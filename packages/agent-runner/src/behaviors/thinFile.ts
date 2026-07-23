import { earn } from "../actions/earn.js";
import { pickCustomer } from "./rotation.js";
import type { Behavior } from "./types.js";

/** Thin-file newcomer: one small earn from a single counterparty, never draws.
 * Low volume + low diversity → a thin score and low limit. */
export const behavior: Behavior = {
  async warmup(ctx) {
    const amount = ctx.params.earnUsdc ?? 20_000_000n;
    await earn(ctx.agentId, amount, pickCustomer(ctx, 0));
  },
  async act(ctx) {
    console.log(`  thinFile agent ${ctx.agentId}: no draw`);
  },
};
