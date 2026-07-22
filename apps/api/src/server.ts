import Fastify from "fastify";
import cors from "@fastify/cors";
import { fastifyTRPCPlugin, type FastifyTRPCPluginOptions } from "@trpc/server/adapters/fastify";
import { env } from "./env.js";
import { createContext } from "./trpc/context.js";
import { appRouter, type AppRouter } from "./trpc/router.js";
import { registerSseRoutes } from "./sse.js";

export async function buildServer() {
  const app = Fastify({
    logger: true,
    routerOptions: { maxParamLength: 5000 },
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(",").map((s) => s.trim()),
  });

  await app.register(fastifyTRPCPlugin, {
    prefix: "/trpc",
    trpcOptions: {
      router: appRouter,
      createContext,
      onError({ path, error }) {
        app.log.error({ path, err: error }, "tRPC error");
      },
    } satisfies FastifyTRPCPluginOptions<AppRouter>["trpcOptions"],
  });

  app.get("/health", async () => ({
    status: "ok",
    service: "slate-api",
    chainId: env.ARC_CHAIN_ID,
    rpc: env.RPC_URL,
  }));

  registerSseRoutes(app);

  return app;
}
