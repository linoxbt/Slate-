# @slate/agent-runner

Real autonomous agents that register, earn through the facilitator, borrow via `CreditLine`, and produce a genuine on-chain credit distribution — so Slate scores real history instead of fixtures.

## What it does

The swarm boots a mix of agents with distinct behavior profiles (`config/agents.json`):

- **primeEarner** — earns steadily, draws modestly, earnings auto-repay via the skim → A-band, low utilization.
- **thinFile** — registers, barely earns, never draws → thin score, low limit.
- **overUtilizer** — draws to ~its full limit, earns slowly → high utilization, depressed score.
- **defaulter** — draws then stops earning → frozen/delinquent after the grace window.

Each agent earns by driving the **facilitator's real x402 HTTP flow** (`POST /pay/:agentId`): a customer-payer (a local wallet) signs an EIP-3009 authorization, the facilitator settles it on-chain via `FacilitatorSettler` → `RepaymentRouter`, skimming toward the agent's debt and forwarding the remainder.

## Wallet modes

`AGENT_WALLET_MODE=local` (default) uses viem private-key wallets — the only mode that works against local anvil, and what all verification uses. `circle` mode uses real Circle Agent Wallets (SCA), whose lifecycle (create/read/balance) is live-verifiable against `api.circle.com` but whose transaction/signing methods are deferred (Circle broadcasts only on real Arc; SCA can't raw-ECDSA-sign EIP-3009). See `scripts/circle-lifecycle.ts`.

## Runbook — local anvil end-to-end

Prereqs: Postgres up (Docker, host port 5433), contracts built.

```bash
# 1. Fresh anvil; capture keys from its stdout (never hand-type them).
anvil --port 8546 > /tmp/anvil.log 2>&1 &
#    key[0] = deployer/operator/facilitator signer.

# 2. Deploy + seed + sync addresses.
cd contracts
PRIVATE_KEY=<key0> KEEPER_ADDRESS=<addr1> USDC_ADDRESS=<mockusdc> \
  forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8546 --broadcast
PRIVATE_KEY=<key0> PROTOCOL_CONTROLLER_ADDRESS=<controller> \
  forge script script/SeedConfig.s.sol --rpc-url http://127.0.0.1:8546 --broadcast
ARC_CHAIN_ID=31337 node script/sync-addresses.mjs

# 3. Migrate the indexer DB (once) and start the facilitator.
cd ../packages/indexer && DATABASE_URL=... pnpm db:migrate
cd ../facilitator && \
  ARC_CHAIN_ID=31337 RPC_URL=http://127.0.0.1:8546 \
  USDC_ADDRESS=<mockusdc> FACILITATOR_PRIVATE_KEY=<key0> \
  node dist/index.js &

# 4. Run the swarm.
cd ../agent-runner
ARC_CHAIN_ID=31337 RPC_URL=http://127.0.0.1:8546 \
  ARC_RPC_URL_OVERRIDE=http://127.0.0.1:8546 \
  DATABASE_URL=postgres://slate:slate@localhost:5433/slate \
  AGENT_WALLET_MODE=local \
  OPERATOR_PRIVATE_KEY=<key0> \
  KEEPER_PRIVATE_KEY=<key0> KEEPER_SIGNER_MODE=privatekey \
  USDC_ADDRESS=<mockusdc> AGENT_REGISTRY_ADDRESS=... CREDIT_ORACLE_ADDRESS=... \
  CREDIT_LINE_ADDRESS=... LIQUIDITY_POOL_ADDRESS=... REPAYMENT_ROUTER_ADDRESS=... \
  PROTOCOL_CONTROLLER_ADDRESS=... FACILITATOR_URL=http://127.0.0.1:4021 \
  pnpm swarm
```

The swarm runs phased: setup → register all → score all → run behaviors → advance time past the grace window → final score + delinquency sweep → summary table.

## Live Circle wallet-lifecycle check (independent of anvil)

```bash
CIRCLE_API_KEY=... CIRCLE_ENTITY_SECRET=... \
  CIRCLE_API_BASE_URL=https://api.circle.com CIRCLE_WALLET_SET_ID=... \
  pnpm circle:lifecycle
```
