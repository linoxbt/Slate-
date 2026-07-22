import { env } from "./env.js";
import { buildServer } from "./server.js";

async function main(): Promise<void> {
  const app = await buildServer();
  await app.listen({ port: env.PORT, host: env.HOST });
  console.log(`api: listening on http://${env.HOST}:${env.PORT}`);
  console.log(`api: tRPC at /trpc  ·  SSE at /sse/activity  ·  health at /health`);
}

main().catch((err) => {
  console.error("api: fatal", err);
  process.exit(1);
});

export type { AppRouter } from "./trpc/router.js";
