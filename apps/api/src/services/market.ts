import { getLatestScores, listAgentsWithState } from "@slate/indexer/read";
import { ratingFromUint8 } from "@slate/shared";
import { publicClient, getContracts } from "../chain.js";
import { sReq, usdcWhole } from "../serialize.js";

export interface MarketRow {
  agentId: string;
  wallet: string;
  endpoint: string;
  metadataUri: string;
  registeredAt: string;
  frozen: boolean;
  delinquent: boolean;
  status: "active" | "frozen" | "delinquent" | "inactive";
  score: number | null;
  rating: string | null;
  limit: string | null;
  limitUsdc: number | null;
  drawn: string | null;
  drawnUsdc: number | null;
  currentDebt: string | null;
  currentDebtUsdc: number | null;
  utilizationBps: number | null;
  utilizationPct: number | null;
  activeLine: boolean;
}

function statusOf(row: { frozen: boolean; delinquent: boolean }): MarketRow["status"] {
  // Market-row status is the agent reputation state. Whether a credit line is
  // currently open is exposed separately as `activeLine`.
  if (row.frozen) return "frozen";
  if (row.delinquent) return "delinquent";
  return "active";
}

export async function listMarket(): Promise<MarketRow[]> {
  const [agents, scores] = await Promise.all([listAgentsWithState(), getLatestScores()]);
  const scoreById = new Map(scores.map((s) => [s.agent_id, s]));
  const { creditLine } = getContracts();

  const rows: MarketRow[] = [];
  for (const a of agents) {
    const id = a.agentId;
    const idStr = id.toString();
    const scored = scoreById.get(idStr);

    let currentDebt: bigint | null = null;
    let utilizationBps: number | null = null;
    try {
      currentDebt = (await publicClient.readContract({
        address: creditLine.address,
        abi: creditLine.abi,
        functionName: "currentDebt",
        args: [id],
      })) as bigint;
      utilizationBps = Number(
        (await publicClient.readContract({
          address: creditLine.address,
          abi: creditLine.abi,
          functionName: "health",
          args: [id],
        })) as bigint,
      );
    } catch {
      /* agent may have no on-chain position yet */
    }

    const limit = scored?.limit_amount ?? null;
    const drawn = a.principal ?? null;

    rows.push({
      agentId: idStr,
      wallet: a.wallet,
      endpoint: a.endpoint,
      metadataUri: a.metadataUri,
      registeredAt: a.registeredAt.toISOString(),
      frozen: a.frozen,
      delinquent: a.delinquent,
      status: statusOf({ frozen: a.frozen, delinquent: a.delinquent }),
      score: scored?.score ?? null,
      rating: scored ? ratingFromUint8(scored.rating) : null,
      limit,
      limitUsdc: limit !== null ? usdcWhole(limit) : null,
      drawn,
      drawnUsdc: drawn !== null ? usdcWhole(drawn) : null,
      currentDebt: currentDebt !== null ? sReq(currentDebt) : null,
      currentDebtUsdc: currentDebt !== null ? usdcWhole(currentDebt) : null,
      utilizationBps,
      utilizationPct: utilizationBps !== null ? utilizationBps / 100 : null,
      activeLine: Boolean(a.active),
    });
  }

  return rows;
}
