import { z } from "zod";
import { isAddress } from "viem";
import { TRPCError } from "@trpc/server";
import { readLpPosition } from "../../services/onchain.js";
import { publicProcedure, router } from "../trpc.js";

export const lpRouter = router({
  position: publicProcedure
    .input(
      z.object({
        address: z.string().refine((a) => isAddress(a), { message: "invalid address" }),
      }),
    )
    .query(async ({ input }) => {
      try {
        return await readLpPosition(input.address as `0x${string}`);
      } catch (err) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: err instanceof Error ? err.message : "failed to read LP position",
        });
      }
    }),
});
