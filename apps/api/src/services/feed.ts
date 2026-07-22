import { listRecentActivity, type ActivityEvent } from "@slate/indexer/read";

export type { ActivityEvent };

/** Snapshot of recent activity for the overview feed. */
export async function getActivityFeed(limit = 40): Promise<ActivityEvent[]> {
  return listRecentActivity(limit);
}

/** Events strictly after `since` (for SSE polling). */
export async function getActivitySince(since: Date, limit = 40): Promise<ActivityEvent[]> {
  return listRecentActivity(limit, since);
}
