import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { getActivitySince } from "./services/feed.js";

const POLL_MS = 2_000;

/**
 * SSE endpoint: GET /sse/activity
 * Streams ActivityEvent JSON objects as `data:` frames whenever new
 * settlements/draws/repayments/scores/earns/onboards appear in Postgres.
 */
export function registerSseRoutes(app: FastifyInstance): void {
  app.get("/sse/activity", async (req: FastifyRequest, reply: FastifyReply) => {
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    });
    reply.raw.write(`: connected\n\n`);

    let cursor = new Date();
    let closed = false;

    const onClose = () => {
      closed = true;
      clearInterval(timer);
    };
    req.raw.on("close", onClose);

    // Initial snapshot of the last 20 events so the client paints immediately.
    try {
      const initial = await getActivitySince(new Date(0), 20);
      for (const ev of initial.reverse()) {
        reply.raw.write(`event: activity\ndata: ${JSON.stringify(serializeEvent(ev))}\n\n`);
        if (ev.timestamp > cursor) cursor = ev.timestamp;
      }
    } catch (err) {
      reply.raw.write(
        `event: error\ndata: ${JSON.stringify({ message: err instanceof Error ? err.message : "feed error" })}\n\n`,
      );
    }

    const timer = setInterval(() => {
      void (async () => {
        if (closed) return;
        try {
          const fresh = await getActivitySince(cursor, 50);
          for (const ev of fresh.reverse()) {
            reply.raw.write(`event: activity\ndata: ${JSON.stringify(serializeEvent(ev))}\n\n`);
            if (ev.timestamp > cursor) cursor = ev.timestamp;
          }
          reply.raw.write(`: ping ${Date.now()}\n\n`);
        } catch (err) {
          reply.raw.write(
            `event: error\ndata: ${JSON.stringify({ message: err instanceof Error ? err.message : "feed error" })}\n\n`,
          );
        }
      })();
    }, POLL_MS);
  });
}

function serializeEvent(ev: {
  kind: string;
  agentId: string;
  amount: string | null;
  txHash: string | null;
  timestamp: Date;
  detail: Record<string, string | number | boolean | null>;
}) {
  return {
    kind: ev.kind,
    agentId: ev.agentId,
    amount: ev.amount,
    txHash: ev.txHash,
    timestamp: ev.timestamp.toISOString(),
    detail: ev.detail,
  };
}
