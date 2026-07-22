import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { formatUnits, parseUnits, type Address } from "viem";
import { generatePrivateKey } from "viem/accounts";
import { getAgentHistory } from "@slate/indexer/read";
import { ratingFromUint8 } from "@slate/shared";
import { env } from "./env.js";
import { publicClient, getContracts } from "./chain.js";
import { LocalAgentWallet } from "./wallet/localAgentWallet.js";
import { registerAgent } from "./actions/register.js";
import { scoreAll, scoreAndSweepDelinquency } from "./actions/score.js";
import { currentDebt } from "./actions/borrow.js";
import { earn } from "./actions/earn.js";
import { fundGas, seedPool } from "./actions/faucet.js";
import { createCustomer } from "./customer/payer.js";
import { behaviors, type ProfileName } from "./behaviors/index.js";

interface AgentConfig {
  profile: ProfileName;
  count: number;
  metadataURI: string;
  drawUsdc?: string;
  earnUsdc?: string;
  drawToLimitPct?: number;
}
interface SwarmConfig {
  agents: AgentConfig[];
  customers: { count: number; fundUsdc: string };
}

const USDC_DECIMALS = 6;
const usdc = (v: string | undefined): bigint | undefined => (v === undefined ? undefined : parseUnits(v, USDC_DECIMALS));

/**
 * Runs the indexer backfill as a child process rather than in-process. Calling
 * the imported backfill() repeatedly in this same long-lived process silently
 * dropped CreditLine/CreditOracle log ingestion (draws/scores never landed);
 * a fresh child process — the exact path the standalone `pnpm backfill` uses —
 * ingests every event type reliably. It inherits this process's env (addresses,
 * DATABASE_URL, ARC_RPC_URL_OVERRIDE).
 */
function runBackfill(): void {
  execFileSync("pnpm", ["--filter", "@slate/indexer", "backfill"], {
    env: process.env,
    stdio: "inherit",
  });
}

/** anvil time control (chain time drives the delinquency grace window). */
async function advanceChainTime(seconds: number): Promise<void> {
  await fetch(env.RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "evm_increaseTime", params: [seconds] }),
  });
  await fetch(env.RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "evm_mine", params: [] }),
  });
}

interface RunnerAgent {
  agentId: bigint;
  wallet: LocalAgentWallet;
  profile: ProfileName;
  cfg: AgentConfig;
}

async function main(): Promise<void> {
  const configUrl = new URL("../config/agents.json", import.meta.url);
  const config = JSON.parse(readFileSync(configUrl, "utf8")) as SwarmConfig;
  const { creditOracle, agentRegistry } = getContracts();

  // --- Phase 1: setup (seed pool, customers) ---
  console.log("phase 1: setup");
  const poolSeed = parseUnits("1000000", USDC_DECIMALS); // 1M USDC liquidity
  await seedPool(poolSeed);

  const customers: LocalAgentWallet[] = [];
  for (let i = 0; i < config.customers.count; i++) {
    customers.push(await createCustomer(parseUnits(config.customers.fundUsdc, USDC_DECIMALS)));
  }
  console.log(`  seeded pool ${formatUnits(poolSeed, USDC_DECIMALS)} USDC; ${customers.length} customers`);

  // --- Phase 2: register all agents ---
  console.log("phase 2: register");
  const agents: RunnerAgent[] = [];
  for (const cfg of config.agents) {
    for (let i = 0; i < cfg.count; i++) {
      const wallet = new LocalAgentWallet(generatePrivateKey());
      await fundGas(wallet.address); // agent registers itself -> needs gas
      const agentId = await registerAgent(wallet, cfg.metadataURI, `${env.FACILITATOR_URL}/pay/<id>`);
      agents.push({ agentId, wallet, profile: cfg.profile, cfg });
      console.log(`  registered agent ${agentId} (${cfg.profile})`);
    }
  }

  const ctxOf = (agent: RunnerAgent) => ({
    agentId: agent.agentId,
    agentWallet: agent.wallet,
    customers,
    params: {
      drawUsdc: usdc(agent.cfg.drawUsdc),
      earnUsdc: usdc(agent.cfg.earnUsdc),
      drawToLimitPct: agent.cfg.drawToLimitPct,
    },
  });

  // --- Phase 3: warm-up earns (build the earnings history that grants a limit) ---
  console.log("phase 3: warm-up earns");
  for (const agent of agents) {
    await behaviors[agent.profile].warmup(ctxOf(agent));
  }

  // --- Phase 4: score (limits now reflect warm-up earnings) ---
  console.log("phase 4: score");
  runBackfill();
  await scoreAll();

  // --- Phase 5: act (draws + repay/slow earns, against the fresh limits) ---
  console.log("phase 5: behaviors act");
  for (const agent of agents) {
    await behaviors[agent.profile].act(ctxOf(agent));
  }

  // --- Phase 6: advance past grace, final score + delinquency sweep ---
  console.log("phase 6: advance time + final score/delinquency");
  runBackfill();
  await advanceChainTime(4 * 86_400); // exceeds the default 3-day grace window

  // Heartbeat: non-defaulter agents that still carry debt keep servicing it
  // (a fresh repayment) so they aren't swept as delinquent — only the silent
  // defaulter crosses the grace window. Realistic: active borrowers keep paying.
  for (const agent of agents) {
    if (agent.profile === "defaulter") continue;
    if ((await currentDebt(agent.agentId)) > 0n) {
      await earn(agent.agentId, 500_000n, customers[0]!);
    }
  }

  // Ingest the heartbeat repayments BEFORE the sweep, so evaluateDelinquency
  // sees the fresh (post-advance) activity for the heartbeaters — otherwise
  // they'd be judged on stale pre-advance timestamps and wrongly frozen.
  runBackfill();
  const frozen = await scoreAndSweepDelinquency();
  runBackfill();

  // --- Phase 7: summary ---
  console.log("\nphase 7: summary");
  console.log("agentId | profile      | rating | limit(USDC) | debt(USDC) | earns | frozen");
  for (const agent of agents) {
    const score = (await publicClient.readContract({
      address: creditOracle.address,
      abi: creditOracle.abi,
      functionName: "getScore",
      args: [agent.agentId],
    })) as { score: number; limit: bigint; rating: number };
    const debt = await currentDebt(agent.agentId);
    const agentRow = (await publicClient.readContract({
      address: agentRegistry.address,
      abi: agentRegistry.abi,
      functionName: "getAgent",
      args: [agent.agentId],
    })) as { frozen: boolean };
    const history = await getAgentHistory(agent.agentId);
    const rating = ratingFromUint8(score.rating);
    console.log(
      `${String(agent.agentId).padEnd(7)} | ${agent.profile.padEnd(12)} | ${rating.padEnd(6)} | ` +
        `${formatUnits(score.limit, USDC_DECIMALS).padEnd(11)} | ${formatUnits(debt, USDC_DECIMALS).padEnd(10)} | ` +
        `${String(history.earningsRouted.length).padEnd(5)} | ${agentRow.frozen}`,
    );
  }
  console.log(`\nfrozen agents: ${frozen.length ? frozen.join(", ") : "none"}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("swarm: failed", err);
    process.exit(1);
  });
