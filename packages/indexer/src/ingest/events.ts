import { eq } from "drizzle-orm";
import type { PublicClient } from "viem";
import { db } from "../db/client.js";
import { agents, creditLines, draws, earningsRouted, repayments, scoreHistory, settlements } from "../db/schema.js";
import { getContracts, publicClient } from "../chain.js";
import { arcTestnet } from "@slate/shared";

const blockTimestampCache = new Map<bigint, Date>();

async function getBlockTimestamp(client: PublicClient, blockNumber: bigint): Promise<Date> {
  const cached = blockTimestampCache.get(blockNumber);
  if (cached) return cached;
  const block = await client.getBlock({ blockNumber });
  const ts = new Date(Number(block.timestamp) * 1000);
  blockTimestampCache.set(blockNumber, ts);
  return ts;
}

async function handleAgentRegistered(args: {
  id: bigint;
  wallet: `0x${string}`;
  endpoint: string;
  transactionHash: `0x${string}`;
  blockNumber: bigint;
}): Promise<void> {
  const ts = await getBlockTimestamp(publicClient, args.blockNumber);
  await db
    .insert(agents)
    .values({
      agentId: args.id,
      wallet: args.wallet,
      metadataUri: "",
      endpoint: args.endpoint,
      registeredAt: ts,
      frozen: false,
      delinquent: false,
      registeredTxHash: args.transactionHash,
    })
    .onConflictDoNothing({ target: agents.agentId });
}

async function handleAgentFlagged(args: { id: bigint; frozen: boolean; delinquent: boolean }): Promise<void> {
  await db
    .update(agents)
    .set({ frozen: args.frozen, delinquent: args.delinquent, updatedAt: new Date() })
    .where(eq(agents.agentId, args.id));
}

async function handleScorePosted(args: {
  id: bigint;
  score: number;
  limit: bigint;
  rating: number;
  epoch: bigint;
  transactionHash: `0x${string}`;
  logIndex: number;
  blockNumber: bigint;
}): Promise<void> {
  const ts = await getBlockTimestamp(publicClient, args.blockNumber);
  await db
    .insert(scoreHistory)
    .values({
      agentId: args.id,
      score: args.score,
      limit: args.limit.toString(),
      rating: args.rating,
      memoHash: "",
      epoch: args.epoch,
      txHash: args.transactionHash,
      logIndex: args.logIndex,
      blockNumber: args.blockNumber,
      blockTimestamp: ts,
    })
    .onConflictDoNothing();
}

async function handleDrawn(args: {
  agentId: bigint;
  amount: bigint;
  newDebt: bigint;
  transactionHash: `0x${string}`;
  logIndex: number;
  blockNumber: bigint;
}): Promise<void> {
  const ts = await getBlockTimestamp(publicClient, args.blockNumber);
  await db
    .insert(draws)
    .values({
      agentId: args.agentId,
      amount: args.amount.toString(),
      newDebt: args.newDebt.toString(),
      txHash: args.transactionHash,
      logIndex: args.logIndex,
      blockNumber: args.blockNumber,
      blockTimestamp: ts,
    })
    .onConflictDoNothing();

  await upsertCreditLineState(args.agentId, ts);
}

async function handleRepaid(args: {
  agentId: bigint;
  principal: bigint;
  interest: bigint;
  remainingDebt: bigint;
  transactionHash: `0x${string}`;
  logIndex: number;
  blockNumber: bigint;
}): Promise<void> {
  const ts = await getBlockTimestamp(publicClient, args.blockNumber);
  await db
    .insert(repayments)
    .values({
      agentId: args.agentId,
      principal: args.principal.toString(),
      interest: args.interest.toString(),
      remainingDebt: args.remainingDebt.toString(),
      txHash: args.transactionHash,
      logIndex: args.logIndex,
      blockNumber: args.blockNumber,
      blockTimestamp: ts,
    })
    .onConflictDoNothing();

  await upsertCreditLineState(args.agentId, ts);
}

async function handleEarningsRouted(args: {
  agentId: bigint;
  gross: bigint;
  skim: bigint;
  forwarded: bigint;
  transactionHash: `0x${string}`;
  logIndex: number;
  blockNumber: bigint;
}): Promise<void> {
  const ts = await getBlockTimestamp(publicClient, args.blockNumber);
  await db
    .insert(earningsRouted)
    .values({
      agentId: args.agentId,
      gross: args.gross.toString(),
      skim: args.skim.toString(),
      forwarded: args.forwarded.toString(),
      txHash: args.transactionHash,
      logIndex: args.logIndex,
      blockNumber: args.blockNumber,
      blockTimestamp: ts,
    })
    .onConflictDoNothing();

  // No upsertCreditLineState() call needed here: the Repaid event fired by
  // creditLine.repay() inside receiveAndSplit already keeps creditLines in
  // sync via its own watcher, so this would just be redundant work.
}

async function handleSettled(args: {
  agentId: bigint;
  from: `0x${string}`;
  value: bigint;
  transactionHash: `0x${string}`;
  logIndex: number;
  blockNumber: bigint;
}): Promise<void> {
  const ts = await getBlockTimestamp(publicClient, args.blockNumber);
  const { facilitatorSettler } = getContracts();
  const net = `eip155:${arcTestnet.id}`;
  // On-chain settlement (FacilitatorSettler.Settled) recorded into the same
  // `settlements` table Circle Gateway polling targets — it carries the real
  // payer (`from`), which is what feeds the counterparty-diversity signal.
  await db
    .insert(settlements)
    .values({
      id: `${args.transactionHash}-${args.logIndex}`,
      agentId: args.agentId,
      fromAddress: args.from,
      toAddress: facilitatorSettler.address,
      amount: args.value.toString(),
      token: "USDC",
      sendingNetwork: net,
      recipientNetwork: net,
      status: "completed",
      nonce: `${args.transactionHash}-${args.logIndex}`,
      txHash: args.transactionHash,
      circleCreatedAt: ts,
      circleUpdatedAt: ts,
    })
    .onConflictDoNothing({ target: settlements.id });
}

async function handleFrozenOrLiquidated(agentId: bigint): Promise<void> {
  await upsertCreditLineState(agentId, new Date());
}

/** Re-reads CreditLine.getPosition(agentId) on-chain and upserts the current-state row. */
async function upsertCreditLineState(agentId: bigint, ts: Date): Promise<void> {
  const { creditLine } = getContracts();
  const position = await publicClient.readContract({
    address: creditLine.address,
    abi: creditLine.abi,
    functionName: "getPosition",
    args: [agentId],
  });

  await db
    .insert(creditLines)
    .values({
      agentId,
      principal: position.principal.toString(),
      indexSnapshot: position.indexSnapshot.toString(),
      openedAt: position.openedAt > 0n ? new Date(Number(position.openedAt) * 1000) : null,
      skimBps: position.skimBps,
      active: position.active,
      updatedAt: ts,
    })
    .onConflictDoUpdate({
      target: creditLines.agentId,
      set: {
        principal: position.principal.toString(),
        indexSnapshot: position.indexSnapshot.toString(),
        skimBps: position.skimBps,
        active: position.active,
        updatedAt: ts,
      },
    });
}

export function startEventWatchers(): Array<() => void> {
  const { agentRegistry, creditOracle, creditLine, repaymentRouter, facilitatorSettler } = getContracts();

  return [
    publicClient.watchContractEvent({
      address: agentRegistry.address,
      abi: agentRegistry.abi,
      eventName: "AgentRegistered",
      onLogs: (logs) =>
        logs.forEach((l) =>
          void handleAgentRegistered({
            id: l.args.id!,
            wallet: l.args.wallet!,
            endpoint: l.args.endpoint!,
            transactionHash: l.transactionHash!,
            blockNumber: l.blockNumber!,
          }),
        ),
    }),
    publicClient.watchContractEvent({
      address: agentRegistry.address,
      abi: agentRegistry.abi,
      eventName: "AgentFlagged",
      onLogs: (logs) =>
        logs.forEach((l) =>
          void handleAgentFlagged({ id: l.args.id!, frozen: l.args.frozen!, delinquent: l.args.delinquent! }),
        ),
    }),
    publicClient.watchContractEvent({
      address: creditOracle.address,
      abi: creditOracle.abi,
      eventName: "ScorePosted",
      onLogs: (logs) =>
        logs.forEach((l) =>
          void handleScorePosted({
            id: l.args.id!,
            score: l.args.score!,
            limit: l.args.limit!,
            rating: l.args.rating!,
            epoch: l.args.epoch!,
            transactionHash: l.transactionHash!,
            logIndex: l.logIndex!,
            blockNumber: l.blockNumber!,
          }),
        ),
    }),
    publicClient.watchContractEvent({
      address: creditLine.address,
      abi: creditLine.abi,
      eventName: "Drawn",
      onLogs: (logs) =>
        logs.forEach((l) =>
          void handleDrawn({
            agentId: l.args.agentId!,
            amount: l.args.amount!,
            newDebt: l.args.newDebt!,
            transactionHash: l.transactionHash!,
            logIndex: l.logIndex!,
            blockNumber: l.blockNumber!,
          }),
        ),
    }),
    publicClient.watchContractEvent({
      address: creditLine.address,
      abi: creditLine.abi,
      eventName: "Repaid",
      onLogs: (logs) =>
        logs.forEach((l) =>
          void handleRepaid({
            agentId: l.args.agentId!,
            principal: l.args.principal!,
            interest: l.args.interest!,
            remainingDebt: l.args.remainingDebt!,
            transactionHash: l.transactionHash!,
            logIndex: l.logIndex!,
            blockNumber: l.blockNumber!,
          }),
        ),
    }),
    publicClient.watchContractEvent({
      address: creditLine.address,
      abi: creditLine.abi,
      eventName: "Frozen",
      onLogs: (logs) => logs.forEach((l) => void handleFrozenOrLiquidated(l.args.agentId!)),
    }),
    publicClient.watchContractEvent({
      address: creditLine.address,
      abi: creditLine.abi,
      eventName: "Liquidated",
      onLogs: (logs) => logs.forEach((l) => void handleFrozenOrLiquidated(l.args.agentId!)),
    }),
    publicClient.watchContractEvent({
      address: repaymentRouter.address,
      abi: repaymentRouter.abi,
      eventName: "EarningsRouted",
      onLogs: (logs) =>
        logs.forEach((l) =>
          void handleEarningsRouted({
            agentId: l.args.agentId!,
            gross: l.args.gross!,
            skim: l.args.skim!,
            forwarded: l.args.forwarded!,
            transactionHash: l.transactionHash!,
            logIndex: l.logIndex!,
            blockNumber: l.blockNumber!,
          }),
        ),
    }),
    publicClient.watchContractEvent({
      address: facilitatorSettler.address,
      abi: facilitatorSettler.abi,
      eventName: "Settled",
      onLogs: (logs) =>
        logs.forEach((l) =>
          void handleSettled({
            agentId: l.args.agentId!,
            from: l.args.from!,
            value: l.args.value!,
            transactionHash: l.transactionHash!,
            logIndex: l.logIndex!,
            blockNumber: l.blockNumber!,
          }),
        ),
    }),
  ];
}

export const eventHandlers = {
  handleAgentRegistered,
  handleAgentFlagged,
  handleScorePosted,
  handleDrawn,
  handleRepaid,
  handleFrozenOrLiquidated,
  handleEarningsRouted,
  handleSettled,
};
