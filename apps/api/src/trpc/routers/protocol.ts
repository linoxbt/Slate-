import { z } from "zod";
import { getProtocolOverview } from "../../services/kpis.js";
import { getActivityFeed } from "../../services/feed.js";
import { publicProcedure, router } from "../trpc.js";

export const protocolRouter = router({
  overview: publicProcedure.query(async () => getProtocolOverview()),
  activity: publicProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(40) }).optional())
    .query(async ({ input }) => getActivityFeed(input?.limit ?? 40)),
});
