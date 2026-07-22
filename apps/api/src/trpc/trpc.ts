import { initTRPC } from "@trpc/server";
import type { ApiContext } from "./context.js";

const t = initTRPC.context<ApiContext>().create({
  // bigint is not JSON-safe; services already stringify chain values.
  // Leave default transformer (no superjson) so the web app stays dependency-light.
});

export const router = t.router;
export const publicProcedure = t.procedure;
