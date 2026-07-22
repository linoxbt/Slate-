import type { Abi, Address, Hash, Hex } from "viem";
import {
  initiateDeveloperControlledWalletsClient,
  type CircleDeveloperControlledWalletsClient,
} from "@circle-fin/developer-controlled-wallets";
import { env } from "../env.js";
import type { AgentWallet, Eip3009Auth } from "./agentWallet.js";

/**
 * Circle Developer-Controlled (Agent) Wallet on ARC-TESTNET.
 *
 * Lifecycle (create / read address / read balance) is LIVE and verifiable now
 * against api.circle.com. The transaction/signing methods are deferred by
 * design for two independent reasons:
 *   1. Circle broadcasts only on real networks — a Circle wallet cannot sign
 *      against the local anvil chain this slice verifies on.
 *   2. SCA (ERC-4337/ERC-1271) wallets cannot produce the raw-ECDSA v/r/s
 *      EIP-3009 signature the facilitator + USDC require.
 * They throw a clear error at call time, mirroring scoring's CircleDcwSigner.
 */
export class CircleAgentWallet implements AgentWallet {
  readonly address: Address;
  readonly walletId: string;
  private readonly client: CircleDeveloperControlledWalletsClient;

  private constructor(client: CircleDeveloperControlledWalletsClient, walletId: string, address: Address) {
    this.client = client;
    this.walletId = walletId;
    this.address = address;
  }

  private static makeClient(): CircleDeveloperControlledWalletsClient {
    if (!env.CIRCLE_API_KEY || !env.CIRCLE_ENTITY_SECRET) {
      throw new Error("CircleAgentWallet requires CIRCLE_API_KEY and CIRCLE_ENTITY_SECRET");
    }
    return initiateDeveloperControlledWalletsClient({
      apiKey: env.CIRCLE_API_KEY,
      entitySecret: env.CIRCLE_ENTITY_SECRET,
      baseUrl: env.CIRCLE_API_BASE_URL,
    });
  }

  /** Creates a fresh Agent Wallet in the configured wallet-set on ARC-TESTNET. */
  static async create(walletSetId?: string): Promise<CircleAgentWallet> {
    const setId = walletSetId ?? env.CIRCLE_WALLET_SET_ID;
    if (!setId) throw new Error("CIRCLE_WALLET_SET_ID is required to create a Circle Agent Wallet");
    const client = CircleAgentWallet.makeClient();

    const res = await client.createWallets({
      walletSetId: setId,
      blockchains: ["ARC-TESTNET" as never],
      accountType: "SCA",
      count: 1,
    });
    const wallet = res.data?.wallets?.[0];
    if (!wallet) throw new Error("Circle createWallets returned no wallet");
    return new CircleAgentWallet(client, wallet.id, wallet.address as Address);
  }

  async getBalance(): Promise<{ token: string; amount: string }[]> {
    const res = await this.client.getWalletTokenBalance({ id: this.walletId });
    return (res.data?.tokenBalances ?? []).map((b) => ({
      token: b.token?.symbol ?? b.token?.name ?? "?",
      amount: b.amount ?? "0",
    }));
  }

  async writeContract(_args: {
    address: Address;
    abi: Abi;
    functionName: string;
    args: readonly unknown[];
  }): Promise<Hash> {
    throw new Error(
      "CircleAgentWallet.writeContract is deferred: Circle broadcasts only on real Arc Testnet, not local anvil. " +
        "Use AGENT_WALLET_MODE=local for the anvil loop; wire createContractExecutionTransaction once contracts are on real Arc.",
    );
  }

  async signEip3009(
    _auth: Eip3009Auth,
    _domain: { name: string; version: string },
    _verifyingContract: Address,
  ): Promise<{ v: number; r: Hex; s: Hex }> {
    throw new Error(
      "CircleAgentWallet.signEip3009 is deferred: SCA (ERC-1271/4337) wallets cannot produce the raw-ECDSA v/r/s " +
        "signature EIP-3009 requires. Customer-payers must be LocalAgentWallet.",
    );
  }
}
