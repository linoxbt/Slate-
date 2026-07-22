import { generatePrivateKey } from "viem/accounts";
import type { Hex } from "viem";
import { env } from "../env.js";
import type { AgentWallet } from "./agentWallet.js";
import { LocalAgentWallet } from "./localAgentWallet.js";

/** Selects the wallet implementation. Default `local` (works on anvil today);
 * `circle` uses a real Circle Agent Wallet whose tx/sign methods are deferred. */
export function getAgentWallet(mode: "local" | "circle" = env.AGENT_WALLET_MODE, key?: Hex): AgentWallet {
  if (mode === "circle") {
    throw new Error(
      "getAgentWallet('circle') is synchronous but Circle wallets require async creation — use CircleAgentWallet.create() directly.",
    );
  }
  return new LocalAgentWallet(key ?? generatePrivateKey());
}
