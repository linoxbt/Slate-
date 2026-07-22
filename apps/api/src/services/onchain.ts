import type { Address, Hex } from "viem";
import { ratingFromUint8, type RatingBand } from "@slate/shared";
import { getContracts, publicClient } from "../chain.js";
import { sReq } from "../serialize.js";

export interface OnchainScore {
  score: number;
  limit: string;
  rating: RatingBand;
  ratingOrdinal: number;
  memoHash: Hex;
  epoch: string;
}

export interface OnchainPosition {
  principal: string;
  indexSnapshot: string;
  openedAt: string;
  skimBps: number;
  active: boolean;
  currentDebt: string;
  utilizationBps: number;
}

export interface OnchainPool {
  totalAssets: string;
  totalBorrowed: string;
  reserveBalance: string;
  supplyRateRay: string;
  borrowRateRay: string;
  totalSupplyShares: string;
}

export interface OnchainAgent {
  agentId: string;
  wallet: Address;
  metadataURI: string;
  endpoint: string;
  registeredAt: string;
  frozen: boolean;
  delinquent: boolean;
}

export async function readScore(agentId: bigint): Promise<OnchainScore | null> {
  const { creditOracle } = getContracts();
  try {
    const raw = (await publicClient.readContract({
      address: creditOracle.address,
      abi: creditOracle.abi,
      functionName: "getScore",
      args: [agentId],
    })) as { score: number; limit: bigint; rating: number; memoHash: Hex; epoch: bigint };

    // Unposted scores are zeroed on-chain.
    if (raw.epoch === 0n && raw.score === 0 && raw.limit === 0n) return null;

    return {
      score: Number(raw.score),
      limit: sReq(raw.limit),
      rating: ratingFromUint8(Number(raw.rating)),
      ratingOrdinal: Number(raw.rating),
      memoHash: raw.memoHash,
      epoch: sReq(raw.epoch),
    };
  } catch {
    return null;
  }
}

export async function readPosition(agentId: bigint): Promise<OnchainPosition | null> {
  const { creditLine } = getContracts();
  try {
    const [pos, debt, util] = await Promise.all([
      publicClient.readContract({
        address: creditLine.address,
        abi: creditLine.abi,
        functionName: "getPosition",
        args: [agentId],
      }) as Promise<{
        principal: bigint;
        indexSnapshot: bigint;
        openedAt: bigint;
        skimBps: number;
        active: boolean;
      }>,
      publicClient.readContract({
        address: creditLine.address,
        abi: creditLine.abi,
        functionName: "currentDebt",
        args: [agentId],
      }) as Promise<bigint>,
      publicClient.readContract({
        address: creditLine.address,
        abi: creditLine.abi,
        functionName: "health",
        args: [agentId],
      }) as Promise<bigint>,
    ]);

    return {
      principal: sReq(pos.principal),
      indexSnapshot: sReq(pos.indexSnapshot),
      openedAt: sReq(pos.openedAt),
      skimBps: Number(pos.skimBps),
      active: pos.active,
      currentDebt: sReq(debt),
      utilizationBps: Number(util),
    };
  } catch {
    return null;
  }
}

export async function readAgent(agentId: bigint): Promise<OnchainAgent | null> {
  const { agentRegistry } = getContracts();
  try {
    const raw = (await publicClient.readContract({
      address: agentRegistry.address,
      abi: agentRegistry.abi,
      functionName: "getAgent",
      args: [agentId],
    })) as {
      wallet: Address;
      metadataURI: string;
      endpoint: string;
      registeredAt: bigint;
      frozen: boolean;
      delinquent: boolean;
    };

    if (!raw.wallet || raw.wallet === "0x0000000000000000000000000000000000000000") {
      return null;
    }

    return {
      agentId: sReq(agentId),
      wallet: raw.wallet,
      metadataURI: raw.metadataURI,
      endpoint: raw.endpoint,
      registeredAt: sReq(raw.registeredAt),
      frozen: raw.frozen,
      delinquent: raw.delinquent,
    };
  } catch {
    return null;
  }
}

export async function readPool(): Promise<OnchainPool> {
  const { liquidityPool } = getContracts();
  const [totalAssets, totalBorrowed, reserveBalance, supplyRate, borrowRate, totalSupply] =
    await Promise.all([
      publicClient.readContract({
        address: liquidityPool.address,
        abi: liquidityPool.abi,
        functionName: "totalAssets",
      }) as Promise<bigint>,
      publicClient.readContract({
        address: liquidityPool.address,
        abi: liquidityPool.abi,
        functionName: "currentTotalBorrowed",
      }) as Promise<bigint>,
      publicClient.readContract({
        address: liquidityPool.address,
        abi: liquidityPool.abi,
        functionName: "reserveBalance",
      }) as Promise<bigint>,
      publicClient.readContract({
        address: liquidityPool.address,
        abi: liquidityPool.abi,
        functionName: "supplyRate",
      }) as Promise<bigint>,
      publicClient.readContract({
        address: liquidityPool.address,
        abi: liquidityPool.abi,
        functionName: "borrowRate",
      }) as Promise<bigint>,
      publicClient.readContract({
        address: liquidityPool.address,
        abi: liquidityPool.abi,
        functionName: "totalSupply",
      }) as Promise<bigint>,
    ]);

  return {
    totalAssets: sReq(totalAssets),
    totalBorrowed: sReq(totalBorrowed),
    reserveBalance: sReq(reserveBalance),
    supplyRateRay: sReq(supplyRate),
    borrowRateRay: sReq(borrowRate),
    totalSupplyShares: sReq(totalSupply),
  };
}

export async function readLpPosition(owner: Address) {
  const { liquidityPool } = getContracts();
  const [shares, maxWithdraw] = await Promise.all([
    publicClient.readContract({
      address: liquidityPool.address,
      abi: liquidityPool.abi,
      functionName: "balanceOf",
      args: [owner],
    }) as Promise<bigint>,
    publicClient.readContract({
      address: liquidityPool.address,
      abi: liquidityPool.abi,
      functionName: "maxWithdraw",
      args: [owner],
    }) as Promise<bigint>,
  ]);

  const assets =
    shares === 0n
      ? 0n
      : ((await publicClient.readContract({
          address: liquidityPool.address,
          abi: liquidityPool.abi,
          functionName: "convertToAssets",
          args: [shares],
        })) as bigint);

  return {
    owner,
    shares: sReq(shares),
    assets: sReq(assets),
    assetsUsdc: Number(assets) / 1e6,
    maxWithdraw: sReq(maxWithdraw),
    maxWithdrawUsdc: Number(maxWithdraw) / 1e6,
  };
}

export async function readRiskParams() {
  const { protocolController } = getContracts();
  const params = (await publicClient.readContract({
    address: protocolController.address,
    abi: protocolController.abi,
    functionName: "params",
  })) as {
    baseRateRay: bigint;
    slope1Ray: bigint;
    slope2Ray: bigint;
    optimalUtilRay: bigint;
    reserveFactorRay: bigint;
    protocolFeeRay: bigint;
    concentrationCapBps: number;
    delinquencyGraceEpochs: bigint;
  };

  return {
    baseRateRay: sReq(params.baseRateRay),
    slope1Ray: sReq(params.slope1Ray),
    slope2Ray: sReq(params.slope2Ray),
    optimalUtilRay: sReq(params.optimalUtilRay),
    reserveFactorRay: sReq(params.reserveFactorRay),
    protocolFeeRay: sReq(params.protocolFeeRay),
    concentrationCapBps: Number(params.concentrationCapBps),
    delinquencyGraceEpochs: sReq(params.delinquencyGraceEpochs),
  };
}

export async function readTrancheCap(ratingOrdinal: number): Promise<string> {
  const { protocolController } = getContracts();
  try {
    const cap = (await publicClient.readContract({
      address: protocolController.address,
      abi: protocolController.abi,
      functionName: "trancheCap",
      args: [ratingOrdinal],
    })) as bigint;
    return sReq(cap);
  } catch {
    return "0";
  }
}

export async function readGraceWindowSeconds(): Promise<number> {
  const params = await readRiskParams();
  const { env } = await import("../env.js");
  return Number(params.delinquencyGraceEpochs) * env.KEEPER_INTERVAL_SECONDS;
}
