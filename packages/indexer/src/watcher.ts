import { startEventWatchers } from "./ingest/events.js";
import { pollSettlements } from "./ingest/settlements.js";
import { captureReceiptsFromSettlements } from "./ingest/receipts.js";
import { env } from "./env.js";

async function runSettlementPoll(): Promise<void> {
  await pollSettlements();
  await captureReceiptsFromSettlements();
}

/** Starts live on-chain event watchers plus the periodic Gateway settlement
 * poll loop. Returns a function that stops everything. */
export function startWatchers(): () => void {
  const unwatchFns = startEventWatchers();

  void runSettlementPoll().catch((err) => console.error("watcher: initial settlement poll failed", err));

  const pollTimer = setInterval(() => {
    void runSettlementPoll().catch((err) => console.error("watcher: settlement poll failed", err));
  }, env.INDEXER_POLL_INTERVAL_MS);

  return () => {
    unwatchFns.forEach((fn) => fn());
    clearInterval(pollTimer);
  };
}
