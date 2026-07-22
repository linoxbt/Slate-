export function usdcWhole(atomic: string | number | bigint | null | undefined): number {
  if (atomic === null || atomic === undefined) return 0;
  const n = typeof atomic === "bigint" ? Number(atomic) : Number(atomic);
  if (!Number.isFinite(n)) return 0;
  return n / 1e6;
}
