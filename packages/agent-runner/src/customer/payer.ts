import { generatePrivateKey } from "viem/accounts";
import { LocalAgentWallet } from "../wallet/localAgentWallet.js";
import { mintUsdc } from "../actions/faucet.js";

/**
 * A customer-payer: a local wallet that pays agents through the facilitator.
 * MUST be a local key — SCA/Circle wallets can't produce the raw-ECDSA EIP-3009
 * signature the facilitator + USDC require. Needs no gas: it only signs the
 * authorization off-chain; the facilitator submits (and pays for) the
 * settlement transaction.
 */
export async function createCustomer(fundUsdc: bigint): Promise<LocalAgentWallet> {
  const customer = new LocalAgentWallet(generatePrivateKey());
  await mintUsdc(customer.address, fundUsdc);
  return customer;
}
