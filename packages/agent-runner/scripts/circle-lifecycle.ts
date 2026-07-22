import { CircleAgentWallet } from "../src/wallet/circleAgentWallet.js";

/**
 * Live Circle Agent Wallet lifecycle check — does NOT touch anvil.
 * Creates a real SCA wallet in the configured wallet-set on ARC-TESTNET via
 * the DCW SDK against api.circle.com, then reads its balance.
 *
 * This proves the CircleAgentWallet path works for what it CAN do off-anvil.
 * It deliberately does NOT try to transact: the created wallet cannot join the
 * anvil verification loop — Circle broadcasts only on real Arc, and an SCA
 * wallet can't produce the raw-ECDSA EIP-3009 signature the facilitator needs.
 */
async function main(): Promise<void> {
  console.log("circle: creating a Developer-Controlled (Agent) Wallet on ARC-TESTNET...");
  const wallet = await CircleAgentWallet.create();
  console.log(`circle: created wallet id=${wallet.walletId} address=${wallet.address}`);

  const balances = await wallet.getBalance();
  console.log(`circle: token balances: ${balances.length ? JSON.stringify(balances) : "(empty — unfunded)"}`);

  console.log(
    "\nNOTE: this SCA wallet cannot participate in the local-anvil transaction loop " +
      "(Circle broadcasts only on real Arc; SCA can't raw-ECDSA-sign EIP-3009). " +
      "Its writeContract/signEip3009 methods are deferred by design.",
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("circle: lifecycle check failed", err);
    process.exit(1);
  });
