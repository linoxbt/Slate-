import { runEpoch, evaluateDelinquency } from "@slate/scoring";

/** Posts fresh scores for all indexed agents (so draws pass oracle.isFresh). */
export async function scoreAll(): Promise<void> {
  const result = await runEpoch();
  console.log(`score: posted scores for ${result.count} agent(s)`);
}

/** Final pass: re-score, then freeze delinquent lines past the grace window. */
export async function scoreAndSweepDelinquency(): Promise<bigint[]> {
  await runEpoch();
  const { frozenAgentIds } = await evaluateDelinquency();
  if (frozenAgentIds.length > 0) {
    console.log(`score: froze delinquent agent(s): ${frozenAgentIds.join(", ")}`);
  }
  return frozenAgentIds;
}
