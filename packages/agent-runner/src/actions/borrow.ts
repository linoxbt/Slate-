import { arcTestnet } from "@slate/shared";
import { getContracts, getOperatorWallet, publicClient } from "../chain.js";

/** Triggers a draw for an agent. draw() has no caller restriction, so the
 * operator wallet triggers it; borrowed USDC always lands in the *registered
 * agent wallet* regardless of caller. Requires: agent active + score-fresh +
 * pool funded + debt+amount <= oracle.limitOf. */
export async function drawCredit(agentId: bigint, amount: bigint): Promise<void> {
  const { creditLine } = getContracts();
  const operator = getOperatorWallet();

  const hash = await operator.writeContract({
    address: creditLine.address,
    abi: creditLine.abi,
    functionName: "draw",
    args: [agentId, amount],
    account: operator.account!,
    chain: arcTestnet,
  });
  await publicClient.waitForTransactionReceipt({ hash });
}

/** The agent's currently-posted credit limit (6-decimal USDC atomic units). */
export async function limitOf(agentId: bigint): Promise<bigint> {
  const { creditOracle } = getContracts();
  return (await publicClient.readContract({
    address: creditOracle.address,
    abi: creditOracle.abi,
    functionName: "limitOf",
    args: [agentId],
  })) as bigint;
}

export async function currentDebt(agentId: bigint): Promise<bigint> {
  const { creditLine } = getContracts();
  return (await publicClient.readContract({
    address: creditLine.address,
    abi: creditLine.abi,
    functionName: "currentDebt",
    args: [agentId],
  })) as bigint;
}
