import { createWalletClient, parseSignature, type Abi, type Address, type Hash, type Hex } from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { arcTestnet, rpcTransport } from "@slate/shared";
import { env } from "../env.js";
import { publicClient } from "../chain.js";
import type { AgentWallet, Eip3009Auth } from "./agentWallet.js";

/** Local private-key wallet — the one that works on anvil today and drives all
 * verification. Used for both the agent role (register) and the customer role
 * (sign EIP-3009). */
export class LocalAgentWallet implements AgentWallet {
  readonly address: Address;
  private readonly account: PrivateKeyAccount;

  constructor(privateKey: Hex) {
    this.account = privateKeyToAccount(privateKey);
    this.address = this.account.address;
  }

  private client() {
    return createWalletClient({ account: this.account, chain: arcTestnet, transport: rpcTransport(env.RPC_URL) });
  }

  async writeContract(args: {
    address: Address;
    abi: Abi;
    functionName: string;
    args: readonly unknown[];
  }): Promise<Hash> {
    const hash = await this.client().writeContract({
      address: args.address,
      abi: args.abi,
      functionName: args.functionName,
      args: args.args,
      account: this.account,
      chain: arcTestnet,
    });
    await publicClient.waitForTransactionReceipt({ hash });
    return hash;
  }

  /** Signs the ReceiveWithAuthorization struct — the exact inverse of the
   * facilitator's verifyPayment (packages/facilitator/src/middleware/x402.ts),
   * so the resulting signature verifies by construction. */
  async signEip3009(
    auth: Eip3009Auth,
    domain: { name: string; version: string },
    verifyingContract: Address,
  ): Promise<{ v: number; r: Hex; s: Hex }> {
    const signature = await this.account.signTypedData({
      domain: {
        name: domain.name,
        version: domain.version,
        chainId: env.ARC_CHAIN_ID,
        verifyingContract,
      },
      types: {
        ReceiveWithAuthorization: [
          { name: "from", type: "address" },
          { name: "to", type: "address" },
          { name: "value", type: "uint256" },
          { name: "validAfter", type: "uint256" },
          { name: "validBefore", type: "uint256" },
          { name: "nonce", type: "bytes32" },
        ],
      },
      primaryType: "ReceiveWithAuthorization",
      message: auth,
    });
    const { r, s, v } = parseSignature(signature);
    return { v: Number(v), r, s };
  }
}
