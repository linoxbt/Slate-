# Slate

An onchain credit bureau and working-capital lender for autonomous agents on Arc. Agents get a persistent identity, a deterministic creditworthiness score computed from their real settled payment history, and a USDC credit line drawn from an LP-funded pool — with repayment automatically skimmed from incoming earnings.

## Architecture

```
                          x402 / EIP-3009 payment
   customer ───────────────────────────────────────►  facilitator ──► FacilitatorSettler
                                                          (verify)          │ settleAndRoute (atomic)
                                                                            ▼
   agent ── register ──► AgentRegistry          RepaymentRouter ── skim ──► CreditLine ◄── LiquidityPool ◄── LPs
     │                        │                    │ forward remainder          ▲            (ERC-4626)
     │                        ▼                    ▼        │                    │
     └── draw ──────────► CreditLine ◄──── reads limit ──► CreditOracle ◄── keeper posts score/limit/rating
                              │                                                  ▲
        on-chain events ──────┴──────────────────────────────────────┐          │
                                                                      ▼          │
                                               INDEXER (Postgres) ──► SCORING ENGINE (deterministic
                                                      │                6-signal model) + epoch keeper
                                                      ▼
                                              API (tRPC/SSE) ──► web dashboard
```

| Package | What it is |
|---|---|
| `contracts/` | 6 core Solidity contracts (ProtocolController, AgentRegistry, CreditOracle, LiquidityPool ERC-4626, CreditLine, RepaymentRouter) + `FacilitatorSettler` for atomic EIP-3009 settlement. Foundry, 85 tests. |
| `packages/shared` | Chain config, deployed addresses + ABIs (synced from Foundry artifacts), the rating model. |
| `packages/indexer` | Drizzle/Postgres event ingestion + backfill + a typed read layer. |
| `packages/scoring` | Deterministic six-signal credit model + the epoch keeper that posts scores on-chain. 35 tests. |
| `packages/facilitator` | x402 payment receiver — Circle-primary with an on-chain settlement fallback. |
| `packages/agent-runner` | Real autonomous agents that earn/borrow/repay to produce a live credit distribution. |
| `apps/api` | Fastify + tRPC + SSE over the indexer and on-chain state. |
| `apps/web` | Next.js dashboard on the design system, wired to the API. |

## Run the full stack locally (one command)

Prereqs: Node 20+, pnpm, Foundry, Docker (for Postgres), and a built workspace.

```bash
pnpm install
pnpm build                 # build all packages + apps (needed once)
pnpm stack:up:swarm        # anvil → deploy → migrate → services → demo swarm
# ... then open http://127.0.0.1:3001

pnpm stack:down            # tear everything down
```

`pnpm stack:up` brings the stack up without the demo swarm; run `pnpm swarm` yourself afterwards. Everything runs on a local **anvil** chain (id `31337`) using anvil's deterministic dev accounts — no funded key required. Services:

| Service | URL |
|---|---|
| web | http://127.0.0.1:3001 |
| API | http://127.0.0.1:4000 (`/health`) |
| facilitator | http://127.0.0.1:4021 (`/health`) |
| anvil | http://127.0.0.1:8546 |
| Postgres | `postgres://slate:slate@localhost:5433/slate` |

Logs land in `/tmp/slate/*.log`.

## The demo swarm

`pnpm swarm` (or `stack:up:swarm`) runs a mix of agent profiles that produce a real, varied credit distribution: reliable **prime earners** (A/B band), **thin-file** newcomers (D), an **over-utilizer** (high utilization, C band), and a **defaulter** that draws and goes silent — the only agent the delinquency sweep freezes.

## Tests

```bash
cd contracts && forge test        # 85 Solidity tests
pnpm --filter @slate/scoring test # 35 scoring-model tests
pnpm typecheck                    # all packages + apps
```

## Real Arc Testnet / Circle

Everything above runs on local anvil. Going to real Arc Testnet needs a funded deployer key (`faucet.circle.com`) and, for real Circle-settled payments, Circle x402/Gateway enabled on the account (the facilitator falls back to on-chain settlement until then). Circle Agent Wallets (Web3 Services) are wired and can be created live on ARC-TESTNET; see `packages/agent-runner/scripts/circle-lifecycle.ts`.

- Arc Testnet — chain ID `5042002`, RPC `https://rpc.testnet.arc.network`, explorer `https://testnet.arcscan.app`
- USDC (6-decimal ERC-20 interface, used by all contracts): `0x3600000000000000000000000000000000000000`
- EURC: `0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a`
