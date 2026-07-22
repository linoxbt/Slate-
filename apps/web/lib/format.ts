/** Display formatters — every numeric uses tabular mono in the UI. */

export function usd(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
}

export function usdCompact(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return usd(n, 2);
}

export function pct(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return `${n.toFixed(digits)}%`;
}

export function compact(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(n);
}

export function truncateAddr(addr: string | null | undefined, left = 6, right = 4): string {
  if (!addr) return "—";
  if (addr.length <= left + right + 2) return addr;
  return `${addr.slice(0, left)}…${addr.slice(-right)}`;
}

export function monoTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toISOString().replace("T", " ").replace(/\.\d{3}Z$/, "Z");
}

export function deltaLabel(deltaPct: number | null | undefined): { text: string; tone: "up" | "down" | "flat" } {
  if (deltaPct === null || deltaPct === undefined || !Number.isFinite(deltaPct)) {
    return { text: "—", tone: "flat" };
  }
  if (Math.abs(deltaPct) < 0.005) return { text: "0.00%", tone: "flat" };
  const sign = deltaPct > 0 ? "+" : "";
  return {
    text: `${sign}${deltaPct.toFixed(2)}%`,
    tone: deltaPct > 0 ? "up" : "down",
  };
}

export function agentInitials(agentId: string, wallet?: string): string {
  if (wallet && wallet.length >= 4) return wallet.slice(2, 4).toUpperCase();
  return `A${agentId}`.slice(0, 2);
}

export function statusLabel(status: string, utilizationPct?: number | null, rating?: string | null): string {
  if (status === "frozen" || status === "delinquent") return "Delinquent";
  if (rating === "D") return "Thin file";
  if (utilizationPct !== null && utilizationPct !== undefined && utilizationPct >= 80) return "High util";
  return "Healthy";
}
