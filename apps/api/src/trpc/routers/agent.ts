import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { getAgentProfile } from "../../services/agent.js";
import { listMarket } from "../../services/market.js";
import { publicProcedure, router } from "../trpc.js";

const agentIdInput = z.object({
  id: z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative()]),
});

function toId(id: string | number): bigint {
  return BigInt(id);
}

export const agentRouter = router({
  list: publicProcedure.query(async () => listMarket()),
  byId: publicProcedure.input(agentIdInput).query(async ({ input }) => {
    const profile = await getAgentProfile(toId(input.id));
    if (!profile) {
      throw new TRPCError({ code: "NOT_FOUND", message: `agent ${input.id} not found` });
    }
    return profile;
  }),
});
