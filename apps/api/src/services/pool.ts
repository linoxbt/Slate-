import { getLatestScores, listAgentsWithState } from "@slate/indexer/read";
import { RATING_BAND_ORDER, ratingFromUint8, type RatingBand } from "@slate/shared";
import { rayToPct, sReq, usdcWhole } from "../serialize.js";
import { publicClient, getContracts } from "../chain.js";
import { readPool, readRiskParams, readTrancheCap } from "./onchain.js";

export interface BorrowerBookRow {
  rating: RatingBand;
  borrowerCount: number;
  exposure: string;
  exposureUsdc: number;
  trancheCap: string;
  trancheCapUsdc: number;
  utilizationPct: number | null;
}

export async function getPoolView() {
  const [pool, risk, agents, scores] = await Promise.all([
    readPool(),
    readRiskParams(),
    listAgentsWithState(),
    getLatestScores(),
  ]);

  const scoreById = new Map(scores.map((s) => [s.agent_id, s]));
  const { creditLine } = getContracts();

  const exposureByRating = new Map<RatingBand, { count: number; exposure: bigint }>();
  for (const band of RATING_BAND_ORDER) {
    exposureByRating.set(band, { count: 0, exposure: 0n });
  }

  for (const a of agents) {
    if (!a.active) continue;
    const scored = scoreById.get(a.agentId.toString());
    const rating = scored ? ratingFromUint8(scored.rating) : "D";
    let debt = 0n;
    try {
      debt = (await publicClient.readContract({
        address: creditLine.address,
        abi: creditLine.abi,
        functionName: "currentDebt",
        args: [a.agentId],
      })) as bigint;
    } catch {
      debt = BigInt(a.principal ?? "0");
    }
    const bucket = exposureByRating.get(rating)!;
    bucket.count += 1;
    bucket.exposure += debt;
  }

  const book: BorrowerBookRow[] = [];
  for (let i = 0; i < RATING_BAND_ORDER.length; i++) {
    const rating = RATING_BAND_ORDER[i]!;
    const bucket = exposureByRating.get(rating)!;
    const cap = await readTrancheCap(i);
    const capN = Number(cap);
    book.push({
      rating,
      borrowerCount: bucket.count,
      exposure: sReq(bucket.exposure),
      exposureUsdc: usdcWhole(bucket.exposure),
      trancheCap: cap,
      trancheCapUsdc: usdcWhole(cap),
      utilizationPct: capN > 0 ? (Number(bucket.exposure) / capN) * 100 : null,
    });
  }

  const tvl = Number(pool.totalAssets);
  const borrowed = Number(pool.totalBorrowed);

  return {
    totalAssets: pool.totalAssets,
    totalAssetsUsdc: usdcWhole(pool.totalAssets),
    totalBorrowed: pool.totalBorrowed,
    totalBorrowedUsdc: usdcWhole(pool.totalBorrowed),
    reserveBalance: pool.reserveBalance,
    reserveBalanceUsdc: usdcWhole(pool.reserveBalance),
    supplyApyPct: rayToPct(pool.supplyRateRay),
    borrowApyPct: rayToPct(pool.borrowRateRay),
    supplyRateRay: pool.supplyRateRay,
    borrowRateRay: pool.borrowRateRay,
    utilizationPct: tvl > 0 ? (borrowed / tvl) * 100 : 0,
    totalSupplyShares: pool.totalSupplyShares,
    riskParams: risk,
    borrowerBook: book,
  };
}
