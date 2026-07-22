import { router } from "./trpc.js";
import { protocolRouter } from "./routers/protocol.js";
import { marketRouter } from "./routers/market.js";
import { agentRouter } from "./routers/agent.js";
import { poolRouter } from "./routers/pool.js";
import { lpRouter } from "./routers/lp.js";

export const appRouter = router({
  protocol: protocolRouter,
  market: marketRouter,
  agent: agentRouter,
  pool: poolRouter,
  lp: lpRouter,
});

export type AppRouter = typeof appRouter;
