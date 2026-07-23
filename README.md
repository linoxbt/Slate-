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

## Live on Arc Testnet

The protocol is deployed to real Arc Testnet (chain `5042002`), against the real USDC at `0x3600000000000000000000000000000000000000`. Browse on [testnet.arcscan.app](https://testnet.arcscan.app).

| Contract | Address |
|---|---|
| ProtocolController | `0x5E188c1c63F72d7880d36c3C19C0A94af9fF30A4` |
| AgentRegistry | `0xB48F552a816D9834BdBe5bC712f6329DAADc7c1b` |
| CreditOracle | `0xC56e732D60e9372C2A52bCaad46539063962C332` |
| LiquidityPool | `0xa4202846f1Da3783A16bB1F5Cf88eaBd2f0B8ef8` |
| CreditLine | `0x8356e0a6C88c24dE326999672072806Fc95d5675` |
| RepaymentRouter | `0xF74f0B17B54284d8ef232b15265861fdF35DE1Be` |
| FacilitatorSettler | `0xF9c5cC611f091650289c9656ef4C82Cc0C0f7f47` |

Redeploy with `pnpm deploy:contracts` (needs a `PRIVATE_KEY` funded at [faucet.circle.com](https://faucet.circle.com)); it chains `Deploy.s.sol` and `script/sync-addresses.mjs`, then run `SeedConfig.s.sol` for risk params and tranche caps.

### Local vs Arc

`packages/shared/src/deployed.generated.ts` holds one address set at a time — `scripts/dev-up.sh` overwrites it with the local anvil deployment. Every service also accepts `*_ADDRESS` env overrides, which take precedence, so either target can be used without re-syncing.

### Caveats

- **The demo swarm is anvil-only.** It mints MockUSDC (`actions/faucet.ts`), seeds the pool with 1M USDC, sends 1 native token of gas per fresh wallet, and fast-forwards 4 days via `evm_increaseTime` to trigger the delinquency freeze. None of that is possible against real USDC and a real clock — running it on Arc needs a scaled-down testnet profile.
- **Circle x402/Gateway** is not enabled on the account (endpoints 404), so the facilitator uses its on-chain settlement path. Circle Agent Wallets (Web3 Services) do work — see `packages/agent-runner/scripts/circle-lifecycle.ts`.
- EURC, if needed: `0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a`
