import { db } from "../db/client.js";
import { agents, settlements } from "../db/schema.js";
import { isCircleConfigured, listX402Transfers, type X402Transfer } from "./circleClient.js";

async function upsertSettlement(agentId: bigint, transfer: X402Transfer): Promise<void> {
  await db
    .insert(settlements)
    .values({
      id: transfer.id,
      agentId,
      fromAddress: transfer.fromAddress,
      toAddress: transfer.toAddress,
      amount: transfer.amount,
      token: transfer.token,
      sendingNetwork: transfer.sendingNetwork,
      recipientNetwork: transfer.recipientNetwork,
      status: transfer.status,
      nonce: transfer.nonce,
      txHash: transfer.txHash,
      circleCreatedAt: new Date(transfer.createdAt),
      circleUpdatedAt: new Date(transfer.updatedAt),
    })
    .onConflictDoUpdate({
      target: settlements.id,
      set: {
        status: transfer.status,
        txHash: transfer.txHash,
        circleUpdatedAt: new Date(transfer.updatedAt),
        syncedAt: new Date(),
      },
    });
}

/**
 * Polls settled Circle Gateway/x402 payments for every registered agent's
 * wallet — this is the raw underwriting signal the scoring model reads.
 * No-ops (with a warning) if CIRCLE_API_KEY isn't configured, so event
 * ingestion can still run standalone.
 */
export async function pollSettlements(): Promise<void> {
  if (!isCircleConfigured()) {
    console.warn("pollSettlements: CIRCLE_API_KEY not set, skipping Gateway settlement poll");
    return;
  }

  const registeredAgents = await db.select({ agentId: agents.agentId, wallet: agents.wallet }).from(agents);

  for (const agent of registeredAgents) {
    let pageToken: string | undefined;
    let ingested = 0;

    do {
      const { transfers, nextPageToken } = await listX402Transfers({
        to: agent.wallet,
        status: "completed",
        pageToken,
      });

      for (const transfer of transfers) {
        await upsertSettlement(agent.agentId, transfer);
        ingested += 1;
      }

      pageToken = nextPageToken;
    } while (pageToken);

    if (ingested > 0) {
      console.log(`pollSettlements: agent ${agent.agentId}: synced ${ingested} settlements`);
    }
  }
}
