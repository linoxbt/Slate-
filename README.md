# Slate

An onchain credit bureau and working-capital lender for autonomous agents on Arc Testnet. Agents get a persistent identity, a creditworthiness score computed from real settled payment history, and a USDC credit line drawn from an LP-funded pool, with repayment automatically skimmed from incoming earnings.

## Current scope: Slice 1 — scaffold + contracts only

This repo currently contains only:

- `contracts/` — the six core Solidity contracts (Foundry) plus tests and deploy scripts
- `packages/shared/` — chain config, addresses, shared types, and the rating model (TypeScript, no runtime logic beyond pure functions)

**Not yet implemented** (deferred to future slices, once Circle API keys and a funded Arc Testnet deployer key are available): the indexer, the scoring engine, the payment facilitator, the agent-runner, the API server, and the web frontend. `pnpm-workspace.yaml` picks up new `packages/*` members automatically as they're added — the lean tree above is intentional, not an oversight.

## Network

- Arc Testnet — chain ID `5042002`
- RPC: `https://rpc.testnet.arc.network`
- Explorer: `https://testnet.arcscan.app`
- Faucet: `https://faucet.circle.com/`
- USDC (ERC-20 interface, 6 decimals, used by all contracts): `0x3600000000000000000000000000000000000000`
- USDC is also the native gas token, at 18 decimals — a distinct value space from the ERC-20 interface above.
- EURC: `0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a`

## Setup

```
pnpm install
cp .env.example .env   # fill in PRIVATE_KEY / KEEPER_ADDRESS to deploy contracts

cd contracts
forge build
forge test -vvv
```

## Docker

`infra/docker-compose.yml` provisions a local Postgres 16 for future slices (indexer/api). It is not started by default in this slice since nothing consumes it yet:

```
docker compose -f infra/docker-compose.yml up -d postgres
```
