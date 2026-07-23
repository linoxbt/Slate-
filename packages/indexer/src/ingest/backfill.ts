import { getContracts, publicClient } from "../chain.js";
import { env } from "../env.js";
import { eventHandlers } from "./events.js";

const BATCH_SIZE = 2_000n;

/** Historical replay of all Slate contract events from a start block to the chain tip. */
export async function backfill(fromBlock: bigint = env.INDEXER_START_BLOCK): Promise<void> {
  const { agentRegistry, creditOracle, creditLine, repaymentRouter, facilitatorSettler } = getContracts();
  const tip = await publicClient.getBlockNumber();

  console.log(`backfill: replaying blocks ${fromBlock} -> ${tip}`);

  for (let start = fromBlock; start <= tip; start += BATCH_SIZE) {
    const end = start + BATCH_SIZE - 1n > tip ? tip : start + BATCH_SIZE - 1n;

    // Sequential, not Promise.all: firing all nine eth_getLogs at once bursts
    // straight through public Arc Testnet's per-window request cap, which
    // answers -32011 ("request limit reached"). Retrying doesn't help, because
    // every one of the nine backs off on the same schedule and re-bursts in
    // lockstep. Issuing them one at a time keeps the request rate under the cap
    // and costs nothing here — the range is a couple of batches, not thousands.
    const range = { fromBlock: start, toBlock: end } as const;

    const registeredLogs = await publicClient.getContractEvents({
      address: agentRegistry.address,
      abi: agentRegistry.abi,
      eventName: "AgentRegistered",
      ...range,
    });
    const flaggedLogs = await publicClient.getContractEvents({
      address: agentRegistry.address,
      abi: agentRegistry.abi,
      eventName: "AgentFlagged",
      ...range,
    });
    const scoreLogs = await publicClient.getContractEvents({
      address: creditOracle.address,
      abi: creditOracle.abi,
      eventName: "ScorePosted",
      ...range,
    });
    const drawnLogs = await publicClient.getContractEvents({
      address: creditLine.address,
      abi: creditLine.abi,
      eventName: "Drawn",
      ...range,
    });
    const repaidLogs = await publicClient.getContractEvents({
      address: creditLine.address,
      abi: creditLine.abi,
      eventName: "Repaid",
      ...range,
    });
    const frozenLogs = await publicClient.getContractEvents({
      address: creditLine.address,
      abi: creditLine.abi,
      eventName: "Frozen",
      ...range,
    });
    const liquidatedLogs = await publicClient.getContractEvents({
      address: creditLine.address,
      abi: creditLine.abi,
      eventName: "Liquidated",
      ...range,
    });
    const earningsRoutedLogs = await publicClient.getContractEvents({
      address: repaymentRouter.address,
      abi: repaymentRouter.abi,
      eventName: "EarningsRouted",
      ...range,
    });
    const settledLogs = await publicClient.getContractEvents({
      address: facilitatorSettler.address,
      abi: facilitatorSettler.abi,
      eventName: "Settled",
      ...range,
    });

    for (const l of registeredLogs) {
      await eventHandlers.handleAgentRegistered({
        id: l.args.id!,
        wallet: l.args.wallet!,
        endpoint: l.args.endpoint!,
        transactionHash: l.transactionHash!,
        blockNumber: l.blockNumber!,
      });
    }
    for (const l of flaggedLogs) {
      await eventHandlers.handleAgentFlagged({ id: l.args.id!, frozen: l.args.frozen!, delinquent: l.args.delinquent! });
    }
    for (const l of scoreLogs) {
      await eventHandlers.handleScorePosted({
        id: l.args.id!,
        score: l.args.score!,
        limit: l.args.limit!,
        rating: l.args.rating!,
        epoch: l.args.epoch!,
        transactionHash: l.transactionHash!,
        logIndex: l.logIndex!,
        blockNumber: l.blockNumber!,
      });
    }
    for (const l of drawnLogs) {
      await eventHandlers.handleDrawn({
        agentId: l.args.agentId!,
        amount: l.args.amount!,
        newDebt: l.args.newDebt!,
        transactionHash: l.transactionHash!,
        logIndex: l.logIndex!,
        blockNumber: l.blockNumber!,
      });
    }
    for (const l of repaidLogs) {
      await eventHandlers.handleRepaid({
        agentId: l.args.agentId!,
        principal: l.args.principal!,
        interest: l.args.interest!,
        remainingDebt: l.args.remainingDebt!,
        transactionHash: l.transactionHash!,
        logIndex: l.logIndex!,
        blockNumber: l.blockNumber!,
      });
    }
    for (const l of frozenLogs) {
      await eventHandlers.handleFrozenOrLiquidated(l.args.agentId!);
    }
    for (const l of liquidatedLogs) {
      await eventHandlers.handleFrozenOrLiquidated(l.args.agentId!);
    }
    for (const l of earningsRoutedLogs) {
      await eventHandlers.handleEarningsRouted({
        agentId: l.args.agentId!,
        gross: l.args.gross!,
        skim: l.args.skim!,
        forwarded: l.args.forwarded!,
        transactionHash: l.transactionHash!,
        logIndex: l.logIndex!,
        blockNumber: l.blockNumber!,
      });
    }
    for (const l of settledLogs) {
      await eventHandlers.handleSettled({
        agentId: l.args.agentId!,
        from: l.args.from!,
        value: l.args.value!,
        transactionHash: l.transactionHash!,
        logIndex: l.logIndex!,
        blockNumber: l.blockNumber!,
      });
    }

    const total =
      registeredLogs.length +
      flaggedLogs.length +
      scoreLogs.length +
      drawnLogs.length +
      repaidLogs.length +
      frozenLogs.length +
      liquidatedLogs.length +
      earningsRoutedLogs.length +
      settledLogs.length;
    if (total > 0) {
      console.log(`backfill: blocks ${start}-${end}: ingested ${total} events`);
    }
  }

  console.log("backfill: done");
}

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  backfill()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("backfill: failed", err);
      process.exit(1);
    });
}
