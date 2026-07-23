import { custom, http, type Transport } from "viem";
import { arcTestnet } from "./chains.js";

/**
 * JSON-RPC error codes meaning "you are going too fast", as returned by public
 * Arc Testnet endpoints. viem retries -32005 (LimitExceededRpcError) on its
 * own but not Arc's non-standard -32011 ("request limit reached"), and neither
 * is an HTTP-level failure, so the built-in retry never sees them.
 */
const RATE_LIMIT_CODES = new Set([-32005, -32011]);

const MAX_ATTEMPTS = 8;
const BASE_DELAY_MS = 500;
const MAX_DELAY_MS = 20_000;

function rateLimitCode(err: unknown): number | undefined {
  const e = err as { code?: number; cause?: { code?: number } } | undefined;
  const code = e?.cause?.code ?? e?.code;
  return typeof code === "number" && RATE_LIMIT_CODES.has(code) ? code : undefined;
}

/**
 * An HTTP transport that backs off and retries when the RPC rate-limits us.
 *
 * The swarm issues a burst of writes (each costing an estimate + nonce + send +
 * receipt poll), which trips the public endpoint's quota partway through a run
 * and aborts it. Retrying with exponential backoff (0.5s doubling to ~16s)
 * turns that into a pause instead of a failure. Harmless against a local anvil,
 * which never returns these codes.
 */
export function rpcTransport(url: string): Transport {
  const inner = http(url, { retryCount: 3, retryDelay: 300 })({ chain: arcTestnet });

  return custom({
    async request(args) {
      let lastError: unknown;

      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        try {
          return await inner.request(args as Parameters<typeof inner.request>[0]);
        } catch (err) {
          if (rateLimitCode(err) === undefined) throw err;
          lastError = err;
          // Full jitter. Concurrent callers that trip the cap together would
          // otherwise back off on identical schedules and retry in lockstep,
          // reproducing the very burst that rate-limited them.
          const ceiling = Math.min(BASE_DELAY_MS * 2 ** attempt, MAX_DELAY_MS);
          await new Promise((resolve) => setTimeout(resolve, Math.random() * ceiling));
        }
      }

      throw lastError;
    },
  });
}
