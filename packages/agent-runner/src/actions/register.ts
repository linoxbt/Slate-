import { decodeEventLog } from "viem";
import { getContracts, publicClient } from "../chain.js";
import type { AgentWallet } from "../wallet/agentWallet.js";

/** Registers an agent (msg.sender must == the agent wallet) and returns its
 * agentId, recovered from the AgentRegistered event in the receipt. */
export async function registerAgent(
  wallet: AgentWallet,
  metadataURI: string,
  endpoint: string,
): Promise<bigint> {
  const { agentRegistry } = getContracts();

  const hash = await wallet.writeContract({
    address: agentRegistry.address,
    abi: agentRegistry.abi,
    functionName: "register",
    args: [wallet.address, metadataURI, endpoint],
  });

  const receipt = await publicClient.getTransactionReceipt({ hash });
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== agentRegistry.address.toLowerCase()) continue;
    try {
      const decoded = decodeEventLog({ abi: agentRegistry.abi, data: log.data, topics: log.topics });
      if (decoded.eventName === "AgentRegistered") {
        return (decoded.args as { id: bigint }).id;
      }
    } catch {
      // not the event we're after
    }
  }

  // Fallback: the registry's reverse lookup.
  const id = (await publicClient.readContract({
    address: agentRegistry.address,
    abi: agentRegistry.abi,
    functionName: "agentIdOf",
    args: [wallet.address],
  })) as bigint;
  if (id === 0n) throw new Error(`registerAgent: could not resolve agentId for ${wallet.address}`);
  return id;
}
