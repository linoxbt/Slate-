import { getPoolView } from "../../services/pool.js";
import { publicProcedure, router } from "../trpc.js";

export const poolRouter = router({
  state: publicProcedure.query(async () => getPoolView()),
});
