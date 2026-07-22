"use client";

export interface ActivitySseEvent {
  kind: string;
  agentId: string;
  amount: string | null;
  txHash: string | null;
  timestamp: string;
  detail: Record<string, string | number | boolean | null>;
}

/**
 * Subscribe to the live activity SSE stream from apps/api.
 * Returns an unsubscribe function. All events are real indexer rows.
 */
export function subscribeActivity(
  apiBase: string,
  onEvent: (ev: ActivitySseEvent) => void,
  onError?: (err: Event) => void,
): () => void {
  const es = new EventSource(`${apiBase}/sse/activity`);

  const handler = (msg: MessageEvent) => {
    try {
      const data = JSON.parse(String(msg.data)) as ActivitySseEvent;
      onEvent(data);
    } catch {
      /* ignore malformed frames */
    }
  };

  es.addEventListener("activity", handler as EventListener);
  es.onerror = (e) => {
    onError?.(e);
  };

  return () => {
    es.removeEventListener("activity", handler as EventListener);
    es.close();
  };
}
