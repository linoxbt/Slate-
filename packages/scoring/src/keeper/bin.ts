import { runEpoch } from "./epoch.js";
import { evaluateDelinquency } from "./delinquency.js";

async function main(): Promise<void> {
  const epochResult = await runEpoch();
  console.log(`keeper: posted scores for ${epochResult.count} agent(s) (${epochResult.txHashes.length} tx)`);

  const delinquencyResult = await evaluateDelinquency();
  if (delinquencyResult.frozenAgentIds.length > 0) {
    console.log(
      `keeper: froze ${delinquencyResult.frozenAgentIds.length} delinquent agent(s): ${delinquencyResult.frozenAgentIds.join(", ")}`,
    );
  } else {
    console.log("keeper: no delinquent agents to freeze");
  }
}

main().catch((err) => {
  console.error("keeper: fatal error", err);
  process.exit(1);
});
