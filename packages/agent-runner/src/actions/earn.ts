import { toHex, type Address, type Hex } from "viem";
import { env } from "../env.js";
import { publicClient } from "../chain.js";
import type { AgentWallet } from "../wallet/agentWallet.js";

interface PaymentRequirements {
  accepts: Array<{
    payTo: Address;
    asset: Address;
    extra: { name: string; version: string };
  }>;
}

function randomNonce(): Hex {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

/**
 * Drives the facilitator's real x402 HTTP flow as a paying customer:
 *   402 challenge -> sign EIP-3009 ReceiveWithAuthorization -> X-PAYMENT -> 200.
 * Settlement runs FacilitatorSettler.settleAndRoute -> RepaymentRouter which
 * skims toward the agent's debt (auto-repay, observed not called) and forwards
 * the remainder to the agent wallet, emitting EarningsRouted.
 */
export async function earn(agentId: bigint, amount: bigint, customer: AgentWallet): Promise<{ txHash: string }> {
  const url = `${env.FACILITATOR_URL}/pay/${agentId}`;

  // 1. Fetch the 402 challenge.
  const challengeRes = await fetch(url, { method: "POST" });
  if (challengeRes.status !== 402) {
    throw new Error(`earn: expected 402 challenge, got ${challengeRes.status}`);
  }
  const requirements = (await challengeRes.json()) as PaymentRequirements;
  const accept = requirements.accepts[0];
  if (!accept) throw new Error("earn: 402 challenge had no accepts entry");

  // 2. Build + sign the authorization (customer is a local wallet). The
  // EIP-3009 validity window is anchored to CHAIN time, not the host clock —
  // the USDC contract checks it against block.timestamp, which can run ahead
  // of real time on a testnet whose clock has been advanced (evm_increaseTime).
  const latestBlock = await publicClient.getBlock();
  const chainNow = Number(latestBlock.timestamp);
  const auth = {
    from: customer.address,
    to: accept.payTo,
    value: amount,
    validAfter: 0n,
    validBefore: BigInt(chainNow + 300),
    nonce: randomNonce(),
  };
  const signature = await customer.signEip3009(auth, accept.extra, accept.asset);

  // 3. Assemble + base64 the X-PAYMENT header, then re-POST.
  const header = {
    x402Version: 1,
    scheme: "exact",
    network: "arc-testnet",
    payload: {
      from: auth.from,
      to: auth.to,
      value: auth.value.toString(),
      validAfter: auth.validAfter.toString(),
      validBefore: auth.validBefore.toString(),
      nonce: auth.nonce,
      signature,
    },
  };
  const xPayment = Buffer.from(JSON.stringify(header)).toString("base64");

  const settleRes = await fetch(url, { method: "POST", headers: { "X-PAYMENT": xPayment } });
  if (settleRes.status !== 200) {
    throw new Error(`earn: settlement failed ${settleRes.status}: ${await settleRes.text()}`);
  }
  const body = (await settleRes.json()) as { txHash: string };
  return { txHash: body.txHash };
}
