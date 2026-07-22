import { type Hash } from "viem";
import { erc20Abi } from "viem";
import { getContracts, getSettlerWallet, publicClient } from "./chain.js";
import type { X402Payload } from "./middleware/x402.js";

/** On-chain fallback path: one atomic transaction via FacilitatorSettler —
 * pulls the EIP-3009-authorized funds and routes them in a single call, so
 * funds never sit in custody. This is the path that pays gas for the customer. */
export async function routeOnChain(agentId: bigint, payload: X402Payload): Promise<Hash> {
  const { facilitatorSettler } = getContracts();
  const wallet = getSettlerWallet();
  const { v, r, s } = payload.signature;

  const hash = await wallet.writeContract({
    address: facilitatorSettler.address,
    abi: facilitatorSettler.abi,
    functionName: "settleAndRoute",
    args: [
      agentId,
      payload.from,
      BigInt(payload.value),
      BigInt(payload.validAfter),
      BigInt(payload.validBefore),
      payload.nonce,
      v,
      r,
      s,
    ],
    account: wallet.account!,
    chain: wallet.chain,
  });
  await publicClient.waitForTransactionReceipt({ hash });
  return hash;
}

/** Circle path's on-chain half: once Circle has settled proceeds into the
 * facilitator's own wallet, approve the router and route them. Two txs — an
 * unavoidable custody gap vs. the atomic on-chain path, minimized by running
 * synchronously right after Circle confirms rather than batching. */
export async function routeViaCircleThenSplit(agentId: bigint, amount: bigint): Promise<Hash> {
  const { usdc, repaymentRouter } = getContracts();
  const wallet = getSettlerWallet();

  const approveHash = await wallet.writeContract({
    address: usdc,
    abi: erc20Abi,
    functionName: "approve",
    args: [repaymentRouter.address, amount],
    account: wallet.account!,
    chain: wallet.chain,
  });
  await publicClient.waitForTransactionReceipt({ hash: approveHash });

  const hash = await wallet.writeContract({
    address: repaymentRouter.address,
    abi: repaymentRouter.abi,
    functionName: "receiveAndSplit",
    args: [agentId, amount],
    account: wallet.account!,
    chain: wallet.chain,
  });
  await publicClient.waitForTransactionReceipt({ hash });
  return hash;
}
