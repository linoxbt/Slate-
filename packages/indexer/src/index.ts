import { backfill } from "./ingest/backfill.js";
import { startWatchers } from "./watcher.js";

async function main(): Promise<void> {
  await backfill();

  const stop = startWatchers();
  console.log("indexer: watching for new events and polling settlements");

  const shutdown = () => {
    console.log("indexer: shutting down");
    stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("indexer: fatal error", err);
  process.exit(1);
});
