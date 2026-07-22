import { env } from "../env.js";

/** Shape per GET /v1/x402/transfers in Circle's Gateway OpenAPI spec (X402TransferResponse). */
export interface X402Transfer {
  id: string;
  status: "received" | "batched" | "confirmed" | "completed" | "failed";
  token: string;
  sendingNetwork: string;
  recipientNetwork: string;
  fromAddress: string;
  toAddress: string;
  amount: string; // atomic units
  nonce: string;
  txHash: string | null;
  createdAt: string;
  updatedAt: string;
}

export function isCircleConfigured(): boolean {
  return Boolean(env.CIRCLE_API_KEY);
}

/**
 * Lists settled x402 transfers to a given payee address. `to` is required —
 * Slate always queries per-agent, one payee at a time, rather than pulling the
 * whole account's transfer history.
 */
export async function listX402Transfers(params: {
  to: string;
  status?: X402Transfer["status"];
  startDate?: string;
  pageToken?: string;
}): Promise<{ transfers: X402Transfer[]; nextPageToken?: string }> {
  if (!env.CIRCLE_API_KEY) {
    throw new Error("CIRCLE_API_KEY is not set — settlement polling requires it");
  }

  const url = new URL("/v1/x402/transfers", env.GATEWAY_API_URL);
  url.searchParams.set("to", params.to);
  if (params.status) url.searchParams.set("status", params.status);
  if (params.startDate) url.searchParams.set("startDate", params.startDate);
  if (params.pageToken) url.searchParams.set("pageToken", params.pageToken);

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${env.CIRCLE_API_KEY}` },
  });

  if (!res.ok) {
    throw new Error(`Circle x402 transfers request failed: ${res.status} ${await res.text()}`);
  }

  const data = (await res.json()) as { transfers: X402Transfer[]; nextPageToken?: string };
  return data;
}
