/**
 * Browser uses same-origin (empty base) so /trpc and /sse are proxied by Next
 * rewrites — required for Cloudflare Tunnel previews. Server-side still hits
 * the real API process directly.
 */
export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    // Prefer explicit public URL when set; otherwise same-origin proxy.
    const pub = process.env.NEXT_PUBLIC_API_URL;
    if (pub && pub !== "same-origin") return pub;
    return "";
  }
  return process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:4000";
}

export function getRpcUrl(): string {
  return process.env.NEXT_PUBLIC_RPC_URL ?? "http://127.0.0.1:8546";
}

export function getChainId(): number {
  return Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? "31337");
}
