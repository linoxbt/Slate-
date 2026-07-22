import { getAgentHistory, listAgentsWithState } from "@slate/indexer/read";
import { getKeeperSigner } from "./signer.js";
import { getChainNowSeconds, readGraceWindowSeconds } from "./riskParams.js";

export interface DelinquencyResult {
  frozenAgentIds: bigint[];
}

/** Freezes active credit lines whose most recent draw/repayment activity is
 * older than delinquencyGraceEpochs worth of keeper runs. */
export async function evaluateDelinquency(): Promise<DelinquencyResult> {
  const [graceWindowSeconds, nowSeconds] = await Promise.all([readGraceWindowSeconds(), getChainNowSeconds()]);
  const agentRows = await listAgentsWithState();
  const signer = getKeeperSigner();

  const frozenAgentIds: bigint[] = [];

  for (const row of agentRows) {
    if (row.frozen || row.active !== true || row.principal == null) continue;
    if (BigInt(row.principal) <= 0n) continue;

    const history = await getAgentHistory(row.agentId);
    const lastDrawMs = history.draws[0]?.blockTimestamp.getTime() ?? 0;
    const lastRepayMs = history.repayments[0]?.blockTimestamp.getTime() ?? 0;
    const lastActivityMs = Math.max(lastDrawMs, lastRepayMs);
    if (lastActivityMs === 0) continue;

    const secondsSinceActivity = nowSeconds - lastActivityMs / 1000;
    if (secondsSinceActivity > graceWindowSeconds) {
      await signer.freeze(row.agentId);
      frozenAgentIds.push(row.agentId);
    }
  }

  return { frozenAgentIds };
}
