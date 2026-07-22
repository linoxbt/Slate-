"use client";

import { createTRPCReact } from "@trpc/react-query";
import { httpBatchLink } from "@trpc/client";
import type { AppRouter } from "@slate/api";
import { getApiBaseUrl } from "./env";

export const trpc = createTRPCReact<AppRouter>();

export function makeTrpcClient() {
  return trpc.createClient({
    links: [
      httpBatchLink({
        url: `${getApiBaseUrl()}/trpc`,
      }),
    ],
  });
}

/** Server-side / one-shot fetch against the live API (no mock, no cache of fake data). */
export async function trpcQuery<T>(path: string, input?: unknown): Promise<T> {
  const base = getApiBaseUrl();
  const url = new URL(`${base}/trpc/${path}`);
  if (input !== undefined) {
    url.searchParams.set("input", JSON.stringify(input));
  }
  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`API ${path} failed: HTTP ${res.status}`);
  }
  const body = (await res.json()) as { result?: { data?: T }; error?: { message?: string } };
  if (body.error) {
    throw new Error(body.error.message ?? `API ${path} error`);
  }
  return body.result!.data as T;
}
