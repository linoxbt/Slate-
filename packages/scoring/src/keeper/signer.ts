import { createPublicClient, createWalletClient, http, type Address, type Hash, type Hex, type PublicClient, type WalletClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { arcTestnet, creditLineAbi, creditOracleAbi } from "@slate/shared";
import { env } from "../env.js";

export interface ScoreEntry {
  agentId: bigint;
  score: number;
  limit: bigint;
  rating: number; // uint8 ordinal — see @slate/shared's ratingToUint8
  memoHash: Hex;
}

export interface KeeperSigner {
  postScores(entries: ScoreEntry[]): Promise<Hash>;
  freeze(agentId: bigint): Promise<Hash>;
}

function requireAddress(name: string, value: string | undefined): Address {
  if (!value) throw new Error(`${name} is not configured in .env`);
  return value as Address;
}

/**
 * Signs and broadcasts with a raw private key via viem. The only signer
 * implementation live-verified end-to-end this slice, against local anvil —
 * same pattern the indexer's Slice 2 verification used.
 */
export class PrivateKeySigner implements KeeperSigner {
  private readonly publicClient: PublicClient;
  private readonly walletClient: WalletClient;
  private readonly creditOracleAddress: Address;
  private readonly creditLineAddress: Address;

  constructor() {
    if (!env.KEEPER_PRIVATE_KEY) throw new Error("KEEPER_PRIVATE_KEY is not set");
    const account = privateKeyToAccount(env.KEEPER_PRIVATE_KEY as Hex);
    const transport = http(env.RPC_URL);

    this.publicClient = createPublicClient({ chain: arcTestnet, transport });
    this.walletClient = createWalletClient({ account, chain: arcTestnet, transport });
    this.creditOracleAddress = requireAddress("CREDIT_ORACLE_ADDRESS", env.CREDIT_ORACLE_ADDRESS);
    this.creditLineAddress = requireAddress("CREDIT_LINE_ADDRESS", env.CREDIT_LINE_ADDRESS);
  }

  async postScores(entries: ScoreEntry[]): Promise<Hash> {
    const ids = entries.map((e) => e.agentId);
    const scores = entries.map((e) => ({
      score: e.score,
      limit: e.limit,
      rating: e.rating,
      memoHash: e.memoHash,
      epoch: 0n, // overwritten by CreditOracle.postScores on-chain
    }));

    const hash = await this.walletClient.writeContract({
      address: this.creditOracleAddress,
      abi: creditOracleAbi,
      functionName: "postScores",
      args: [ids, scores],
      account: this.walletClient.account!,
      chain: arcTestnet,
    });
    await this.publicClient.waitForTransactionReceipt({ hash });
    return hash;
  }

  async freeze(agentId: bigint): Promise<Hash> {
    const hash = await this.walletClient.writeContract({
      address: this.creditLineAddress,
      abi: creditLineAbi,
      functionName: "freeze",
      args: [agentId],
      account: this.walletClient.account!,
      chain: arcTestnet,
    });
    await this.publicClient.waitForTransactionReceipt({ hash });
    return hash;
  }
}

/**
 * Circle Developer-Controlled Wallets: build tx -> sign via entity secret ->
 * broadcast. WRITTEN but not live-verifiable this slice — CIRCLE_ENTITY_SECRET
 * in .env is 58 hex chars (needs 64, a known separate open item). Fails fast
 * with a clear error at construction time rather than a confusing signing
 * failure later.
 */
export class CircleDcwSigner implements KeeperSigner {
  constructor() {
    if (!env.CIRCLE_API_KEY || !env.CIRCLE_ENTITY_SECRET || !env.CIRCLE_WALLET_ID) {
      throw new Error("CircleDcwSigner requires CIRCLE_API_KEY, CIRCLE_ENTITY_SECRET, and CIRCLE_WALLET_ID");
    }
    const secretHexLength = env.CIRCLE_ENTITY_SECRET.replace(/^0x/, "").length;
    if (secretHexLength !== 64) {
      throw new Error(
        `CIRCLE_ENTITY_SECRET must be 64 hex chars (32 bytes), got ${secretHexLength} — check the Circle Console`,
      );
    }
  }

  async postScores(): Promise<Hash> {
    throw new Error(
      "CircleDcwSigner.postScores is not yet implemented — wire the Circle DCW SDK once CIRCLE_ENTITY_SECRET is fixed",
    );
  }

  async freeze(): Promise<Hash> {
    throw new Error(
      "CircleDcwSigner.freeze is not yet implemented — wire the Circle DCW SDK once CIRCLE_ENTITY_SECRET is fixed",
    );
  }
}

export function getKeeperSigner(): KeeperSigner {
  if (env.KEEPER_SIGNER_MODE === "circle-dcw") return new CircleDcwSigner();
  return new PrivateKeySigner();
}
