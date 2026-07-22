/** JSON-safe serialization helpers for bigint-heavy chain/indexer rows. */

export function s(v: bigint | number | string | null | undefined): string | null {
  if (v === null || v === undefined) return null;
  return typeof v === "bigint" ? v.toString() : String(v);
}

export function sReq(v: bigint | number | string): string {
  return typeof v === "bigint" ? v.toString() : String(v);
}

export function n(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) ? x : null;
}

/** Convert 6-decimal atomic USDC units to whole-USDC number for display KPIs. */
export function usdcWhole(atomic: bigint | string | number | null | undefined): number {
  if (atomic === null || atomic === undefined) return 0;
  const raw = typeof atomic === "bigint" ? Number(atomic) : Number(atomic);
  if (!Number.isFinite(raw)) return 0;
  return raw / 1e6;
}

/** Ray (1e27) annual rate → percent (e.g. 0.05e27 → 5). */
export function rayToPct(ray: bigint | string | number): number {
  const r = typeof ray === "bigint" ? Number(ray) : Number(ray);
  if (!Number.isFinite(r) || r === 0) return 0;
  return (r / 1e27) * 100;
}

export function deltaPct(current: number, previous: number | null): number | null {
  if (previous === null || !Number.isFinite(previous) || previous === 0) {
    if (previous === 0 && current === 0) return 0;
    if (previous === 0) return null;
    return null;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}
