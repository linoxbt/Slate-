import type { Abi, Address, Hash, Hex } from "viem";

/** EIP-3009 ReceiveWithAuthorization message the customer signs. */
export interface Eip3009Auth {
  from: Address;
  to: Address;
  value: bigint;
  validAfter: bigint;
  validBefore: bigint;
  nonce: Hex;
}

/**
 * A wallet an agent (or customer) controls. Pluggable — mirrors the keeper's
 * KeeperSigner pattern in packages/scoring/src/keeper/signer.ts. LocalAgentWallet
 * drives the anvil verification loop; CircleAgentWallet's lifecycle is live but
 * its transaction/signing methods are deferred (see circleAgentWallet.ts).
 */
export interface AgentWallet {
  readonly address: Address;
  writeContract(args: {
    address: Address;
    abi: Abi;
    functionName: string;
    args: readonly unknown[];
  }): Promise<Hash>;
  signEip3009(
    auth: Eip3009Auth,
    domain: { name: string; version: string },
    verifyingContract: Address,
  ): Promise<{ v: number; r: Hex; s: Hex }>;
}
