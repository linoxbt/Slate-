import { getPoolSnapshot, getPoolSnapshotNear, getProtocolCounts } from "@slate/indexer/read";
import { deltaPct, rayToPct, usdcWhole } from "../serialize.js";
import { readPool } from "./onchain.js";

export interface KpiValue {
  value: number;
  previous: number | null;
  deltaPct: number | null;
  /** Atomic USDC (6 dec) as string when applicable. */
  atomic: string | null;
}

export interface ProtocolOverview {
  tvl: KpiValue;
  creditExtended: KpiValue;
  activeLines: KpiValue;
  defaultRate: KpiValue;
  supplyApy: KpiValue;
  avgScore: KpiValue;
  agentCount: number;
  frozenCount: number;
  utilizationPct: number;
  asOf: string;
}

function kpi(value: number, previous: number | null, atomic: string | null = null): KpiValue {
  return { value, previous, deltaPct: deltaPct(value, previous), atomic };
}

export async function getProtocolOverview(): Promise<ProtocolOverview> {
  const [pool, counts, snapNow, snap7d] = await Promise.all([
    readPool(),
    getProtocolCounts(),
    getPoolSnapshot(),
    getPoolSnapshotNear(new Date(Date.now() - 7 * 86_400_000)),
  ]);

  const tvlAtomic = pool.totalAssets;
  const borrowedAtomic = pool.totalBorrowed;
  const tvl = usdcWhole(tvlAtomic);
  const creditExtended = usdcWhole(borrowedAtomic);
  const supplyApy = rayToPct(pool.supplyRateRay);

  const prevTvl = snap7d ? usdcWhole(snap7d.totalAssets) : snapNow ? usdcWhole(snapNow.totalAssets) : null;
  const prevBorrowed = snap7d
    ? usdcWhole(snap7d.totalBorrowed)
    : snapNow
      ? usdcWhole(snapNow.totalBorrowed)
      : null;
  const prevSupply = snap7d
    ? rayToPct(snap7d.supplyRate)
    : snapNow
      ? rayToPct(snapNow.supplyRate)
      : null;

  const defaultRate =
    counts.agentCount > 0 ? (counts.frozenCount / counts.agentCount) * 100 : 0;
  // No historical frozen-count series yet — delta is null until poolSnapshots grow.
  const prevDefault: number | null = null;

  const tvlNum = Number(tvlAtomic);
  const borrowedNum = Number(borrowedAtomic);
  const utilizationPct = tvlNum > 0 ? (borrowedNum / tvlNum) * 100 : 0;

  return {
    tvl: kpi(tvl, prevTvl, tvlAtomic),
    creditExtended: kpi(creditExtended, prevBorrowed, borrowedAtomic),
    activeLines: kpi(counts.activeLines, null, null),
    defaultRate: kpi(defaultRate, prevDefault, null),
    supplyApy: kpi(supplyApy, prevSupply, pool.supplyRateRay),
    avgScore: kpi(counts.avgScore ?? 0, null, null),
    agentCount: counts.agentCount,
    frozenCount: counts.frozenCount,
    utilizationPct,
    asOf: new Date().toISOString(),
  };
}
