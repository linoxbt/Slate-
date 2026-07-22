import {
  getAgentHistory,
  getCounterparties,
} from "@slate/indexer/read";
import { computeScore, generateMemo } from "@slate/scoring";
import { ratingFromUint8 } from "@slate/shared";
import { usdcWhole } from "../serialize.js";
import { readGraceWindowSeconds, readPosition, readScore } from "./onchain.js";

export async function getAgentProfile(agentId: bigint) {
  const history = await getAgentHistory(agentId);
  if (!history.agent) {
    return null;
  }

  const [onchainScore, position, counterparties, graceWindowSeconds] = await Promise.all([
    readScore(agentId),
    readPosition(agentId),
    getCounterparties(agentId),
    readGraceWindowSeconds().catch(() => 3 * 86_400),
  ]);

  // Recompute the signal breakdown from indexed history so the profile page
  // can render the composition gauge without storing points on-chain.
  const { score: recomputedScore, breakdown, warnings } = computeScore(
    history,
    counterparties,
    graceWindowSeconds,
  );

  const memo = await generateMemo(
    { agentId, wallet: history.agent.wallet },
    breakdown,
  );

  const latestDbScore = history.scoreHistory[0] ?? null;

  const earningsSeries = history.earningsRouted
    .slice()
    .reverse()
    .map((e) => ({
      timestamp: e.blockTimestamp.toISOString(),
      gross: e.gross,
      skim: e.skim,
      forwarded: e.forwarded,
      grossUsdc: usdcWhole(e.gross),
      txHash: e.txHash,
    }));

  const repaymentSeries = history.repayments
    .slice()
    .reverse()
    .map((r) => ({
      timestamp: r.blockTimestamp.toISOString(),
      principal: r.principal,
      interest: r.interest,
      remainingDebt: r.remainingDebt,
      principalUsdc: usdcWhole(r.principal),
      txHash: r.txHash,
    }));

  const drawSeries = history.draws
    .slice()
    .reverse()
    .map((d) => ({
      timestamp: d.blockTimestamp.toISOString(),
      amount: d.amount,
      newDebt: d.newDebt,
      amountUsdc: usdcWhole(d.amount),
      txHash: d.txHash,
    }));

  const scoreSeries = history.scoreHistory
    .slice()
    .reverse()
    .map((s) => ({
      timestamp: s.blockTimestamp.toISOString(),
      score: s.score,
      limit: s.limit,
      limitUsdc: usdcWhole(s.limit),
      rating: ratingFromUint8(s.rating),
      epoch: s.epoch.toString(),
      memoHash: s.memoHash,
      txHash: s.txHash,
    }));

  return {
    identity: {
      agentId: history.agent.agentId.toString(),
      wallet: history.agent.wallet,
      metadataUri: history.agent.metadataUri,
      endpoint: history.agent.endpoint,
      registeredAt: history.agent.registeredAt.toISOString(),
      frozen: history.agent.frozen,
      delinquent: history.agent.delinquent,
    },
    score: onchainScore
      ? {
          ...onchainScore,
          gauge: onchainScore.score, // 0–1000
        }
      : latestDbScore
        ? {
            score: latestDbScore.score,
            limit: latestDbScore.limit,
            rating: ratingFromUint8(latestDbScore.rating),
            ratingOrdinal: latestDbScore.rating,
            memoHash: latestDbScore.memoHash as `0x${string}`,
            epoch: latestDbScore.epoch.toString(),
            gauge: latestDbScore.score,
          }
        : null,
    breakdown,
    recomputedScore,
    warnings,
    underwritingMemo: {
      text: memo.text,
      hash: memo.hash,
      /** True when regenerated memo hash matches the on-chain/posted hash. */
      hashMatchesOnchain: onchainScore ? memo.hash.toLowerCase() === onchainScore.memoHash.toLowerCase() : null,
      signed: Boolean(onchainScore?.memoHash),
    },
    creditLine: position,
    series: {
      earnings: earningsSeries,
      repayments: repaymentSeries,
      draws: drawSeries,
      scores: scoreSeries,
    },
    settlementsCount: history.settlements.length,
    earningsCount: history.earningsRouted.length,
  };
}
