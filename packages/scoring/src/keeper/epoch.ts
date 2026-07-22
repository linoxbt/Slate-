import type { Hash } from "viem";
import { ratingFromScore, ratingToUint8 } from "@slate/shared";
import { getAgentHistory, getCounterparties, listAgentsWithState } from "@slate/indexer/read";
import { computeScore } from "../model/score.js";
import { computeLimit, topCounterpartyShareBps } from "../model/limit.js";
import { deriveEarningsWindow } from "../model/signals.js";
import { generateMemo } from "../memo/generate.js";
import { getKeeperSigner, type ScoreEntry } from "./signer.js";
import { readGraceWindowSeconds } from "./riskParams.js";

const BATCH_SIZE = 20;

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export interface EpochResult {
  count: number;
  txHashes: Hash[];
}

/** Reads every registered agent's indexed history, computes score/limit/
 * rating/memo, and posts the batch to CreditOracle via the configured signer. */
export async function runEpoch(): Promise<EpochResult> {
  const graceWindowSeconds = await readGraceWindowSeconds();
  const agentRows = await listAgentsWithState();
  const signer = getKeeperSigner();

  const entries: ScoreEntry[] = [];
  for (const row of agentRows) {
    const history = await getAgentHistory(row.agentId);
    const counterparties = await getCounterparties(row.agentId);

    const { score, breakdown } = computeScore(history, counterparties, graceWindowSeconds);
    const rating = ratingFromScore(score);
    const { last7d } = deriveEarningsWindow(history.settlements);
    const shareBps = topCounterpartyShareBps(counterparties);
    const limit = computeLimit(score, last7d, shareBps);

    const memo = await generateMemo({ agentId: row.agentId, wallet: row.wallet }, breakdown);

    entries.push({ agentId: row.agentId, score, limit, rating: ratingToUint8(rating), memoHash: memo.hash });
  }

  const txHashes: Hash[] = [];
  for (const batch of chunk(entries, BATCH_SIZE)) {
    if (batch.length === 0) continue;
    txHashes.push(await signer.postScores(batch));
  }

  return { count: entries.length, txHashes };
}
