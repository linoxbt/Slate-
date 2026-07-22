import { db } from "../db/client.js";
import { settlements, x402Receipts } from "../db/schema.js";

/**
 * Derives x402 receipt rows from settled Gateway transfers already ingested
 * by ingest/settlements.ts. Circle's x402 transfer record already carries
 * everything a receipt needs for underwriting (payer, amount, nonce,
 * verification time); once the facilitator (a later slice) exists and posts
 * receipts directly at payment time, this can be replaced with a live feed
 * instead of a derivation pass.
 */
export async function captureReceiptsFromSettlements(): Promise<void> {
  const rows = await db.select().from(settlements);
  let synced = 0;

  for (const s of rows) {
    await db
      .insert(x402Receipts)
      .values({
        settlementId: s.id,
        agentId: s.agentId,
        payerAddress: s.fromAddress,
        amount: s.amount,
        nonce: s.nonce,
        verifiedAt: s.status === "completed" ? s.circleUpdatedAt : null,
      })
      .onConflictDoUpdate({
        target: x402Receipts.settlementId,
        set: {
          verifiedAt: s.status === "completed" ? s.circleUpdatedAt : null,
          syncedAt: new Date(),
        },
      });
    synced += 1;
  }

  if (synced > 0) {
    console.log(`captureReceiptsFromSettlements: synced ${synced} receipts`);
  }
}
