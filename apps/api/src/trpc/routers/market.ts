import { listMarket } from "../../services/market.js";
import { publicProcedure, router } from "../trpc.js";

export const marketRouter = router({
  list: publicProcedure.query(async () => listMarket()),
});
