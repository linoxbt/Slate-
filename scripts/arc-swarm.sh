#!/usr/bin/env bash
#
# Slate — run the stack + demo swarm against REAL Arc Testnet (chain 5042002).
#
# Unlike scripts/dev-up.sh this starts no anvil and deploys nothing: the
# contracts are already live on Arc. It points the services at the deployed
# addresses, resets the local index, and runs the swarm with the testnet
# profile (real USDC transfers, tiny gas, a 60s delinquency grace window).
#
# Requires a funded deployer in .env (PRIVATE_KEY + KEEPER_PRIVATE_KEY):
# native gas AND USDC from https://faucet.circle.com. The operator's USDC
# balance is a hard ceiling on the whole run — see config/agents.testnet.json.
#
# Usage: scripts/arc-swarm.sh [--no-swarm]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR=/tmp/slate
mkdir -p "$RUN_DIR"
: > "$RUN_DIR/pids"

DB_URL=postgres://slate:slate@localhost:5433/slate
API_PORT=4000
WEB_PORT=3001

log() { printf '\033[1;36m▸ %s\033[0m\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

# --- prerequisites -------------------------------------------------------------
[ -f "$ROOT/packages/facilitator/dist/index.js" ] && \
[ -f "$ROOT/apps/api/dist/index.js" ] && \
[ -d "$ROOT/apps/web/.next" ] || die "workspace not built — run 'pnpm build' first"

[ -f "$ROOT/.env" ] || die "missing .env"
set -a; . "$ROOT/.env"; set +a
[ -n "${PRIVATE_KEY:-}" ] || die "PRIVATE_KEY is not set in .env"
[ -n "${KEEPER_PRIVATE_KEY:-}" ] || die "KEEPER_PRIVATE_KEY is not set in .env"

# .env carries placeholder keys with empty values. Exported-but-empty breaks the
# services' zod schemas (an empty FACILITATOR_URL fails .url() rather than
# falling back to its default), so drop them and let the defaults apply.
while IFS= read -r name; do
  [ -n "${!name:-}" ] || unset "$name"
done < <(grep -oP '^[A-Za-z_][A-Za-z0-9_]*(?==)' "$ROOT/.env" || true)

# Asserted after sourcing .env so a stale value there can't clobber it.
export FACILITATOR_URL=http://127.0.0.1:4021

# --- live Arc Testnet deployment (contracts/broadcast/*/5042002) ----------------
export ARC_CHAIN_ID=5042002
export RPC_URL="${ARC_RPC_URL:-https://rpc.testnet.arc.network}"
export ARC_RPC_URL_OVERRIDE="$RPC_URL"
export USDC_ADDRESS=0x3600000000000000000000000000000000000000
export PROTOCOL_CONTROLLER_ADDRESS=0x5E188c1c63F72d7880d36c3C19C0A94af9fF30A4
export AGENT_REGISTRY_ADDRESS=0xB48F552a816D9834BdBe5bC712f6329DAADc7c1b
export CREDIT_ORACLE_ADDRESS=0xC56e732D60e9372C2A52bCaad46539063962C332
export LIQUIDITY_POOL_ADDRESS=0xa4202846f1Da3783A16bB1F5Cf88eaBd2f0B8ef8
export CREDIT_LINE_ADDRESS=0x8356e0a6C88c24dE326999672072806Fc95d5675
export REPAYMENT_ROUTER_ADDRESS=0xF74f0B17B54284d8ef232b15265861fdF35DE1Be
export FACILITATOR_SETTLER_ADDRESS=0xF9c5cC611f091650289c9656ef4C82Cc0C0f7f47
export DATABASE_URL="$DB_URL"

# Scanning from genesis on a real chain is hopeless, so the indexer needs a
# floor. Take the current head: everything this run does happens after it, while
# agents from earlier aborted runs — registered on-chain but never scored, and
# unfundable now — stay out of the index. Captured before any service starts so
# no event of this run can slip in underneath it.
export INDEXER_START_BLOCK=$(cast block-number --rpc-url "$RPC_URL")

# Testnet swarm profile: move real USDC instead of minting, keep gas tiny, and
# shrink the keeper interval so the 3-epoch grace window is 60s of real time.
export USDC_FUNDING_MODE=transfer
export GAS_TOP_UP_ETH=0.05
export KEEPER_INTERVAL_SECONDS=20
export SWARM_CONFIG=config/agents.testnet.json

# Recalibrate scoring for sub-USDC volumes (defaults assume 100..1e6 USDC).
export SCORING_VOLUME_FLOOR_USDC=0.01
export SCORING_VOLUME_CEILING_USDC=5
export SCORING_AGE_CEILING_DAYS=1

# --- preflight: the operator must actually be funded ---------------------------
DEPLOYER=$(cast wallet address --private-key "$PRIVATE_KEY")
GAS_WEI=$(cast balance "$DEPLOYER" --rpc-url "$RPC_URL")
USDC_RAW=$(cast call "$USDC_ADDRESS" 'balanceOf(address)(uint256)' "$DEPLOYER" --rpc-url "$RPC_URL" | awk '{print $1}')
log "operator $DEPLOYER — gas $(cast from-wei "$GAS_WEI") / USDC $(cast from-wei "$USDC_RAW" mwei)"
[ "$GAS_WEI" != "0" ]  || die "deployer has no gas — fund it at https://faucet.circle.com"
[ "$USDC_RAW" != "0" ] || die "deployer has no USDC — fund it at https://faucet.circle.com"

# The keeper posts scores in transactions of its own, so it needs its own gas.
# Nothing else ever funds it — Deploy.s.sol only grants it KEEPER_ROLE — so on a
# fresh deployment it sits at zero and the run dies at phase 4 with
# InsufficientFunds, after the expensive earns have already been paid for.
KEEPER_ADDR=$(cast wallet address --private-key "$KEEPER_PRIVATE_KEY")
KEEPER_WEI=$(cast balance "$KEEPER_ADDR" --rpc-url "$RPC_URL")
if [ "$KEEPER_WEI" -lt 100000000000000000 ]; then
  log "funding keeper $KEEPER_ADDR for score-posting gas"
  cast send "$KEEPER_ADDR" --value 0.3ether \
    --private-key "$PRIVATE_KEY" --rpc-url "$RPC_URL" >/dev/null 2>&1 \
    || die "could not fund keeper"
fi

# --- clean stale services (no anvil to kill here) ------------------------------
log "stopping stale services"
for port in 4021 "$API_PORT" "$WEB_PORT"; do
  ss -tlnp 2>/dev/null | grep ":$port " | grep -oP 'pid=\K[0-9]+' | xargs -r kill -9 2>/dev/null || true
done
sleep 1

# --- Postgres ------------------------------------------------------------------
log "ensuring Postgres is up"
docker compose -f "$ROOT/infra/docker-compose.yml" up -d postgres >/dev/null 2>&1 || die "could not start Postgres"
for _ in $(seq 1 30); do
  docker exec infra-postgres-1 pg_isready -U slate >/dev/null 2>&1 && break
  sleep 1
done

log "applying migrations"
pnpm --filter @slate/indexer db:migrate >/dev/null 2>&1 || die "db:migrate failed"

# The index is a replayable projection of the chain; wipe it so a re-run
# re-ingests from INDEXER_START_BLOCK instead of merging with a previous run.
log "resetting indexed data"
docker exec infra-postgres-1 psql -U slate -d slate -c \
  "TRUNCATE agents, credit_lines, draws, repayments, score_history, settlements, x402_receipts, disputes, pool_snapshots, earnings_routed RESTART IDENTITY CASCADE;" \
  >/dev/null 2>&1 || die "failed to reset indexed tables"

# --- services ------------------------------------------------------------------
log "starting facilitator on :4021"
( cd "$ROOT/packages/facilitator"
  FACILITATOR_PRIVATE_KEY="$PRIVATE_KEY" nohup node dist/index.js \
    > "$RUN_DIR/arc-facilitator.log" 2>&1 & echo $! ) | tail -1 >> "$RUN_DIR/pids"

log "starting API on :$API_PORT"
( cd "$ROOT/apps/api"
  PORT="$API_PORT" nohup node dist/index.js > "$RUN_DIR/arc-api.log" 2>&1 & echo $! ) \
  | tail -1 >> "$RUN_DIR/pids"

log "starting web on :$WEB_PORT"
( cd "$ROOT/apps/web"
  PORT="$WEB_PORT" nohup pnpm start > "$RUN_DIR/arc-web.log" 2>&1 & echo $! ) \
  | tail -1 >> "$RUN_DIR/pids"

# --- swarm ---------------------------------------------------------------------
if [ "${1:-}" != "--no-swarm" ]; then
  sleep 3
  log "running the demo swarm against Arc Testnet (this waits out a real 60s grace window)"
  ( cd "$ROOT/packages/agent-runner"
    OPERATOR_PRIVATE_KEY="$PRIVATE_KEY" KEEPER_SIGNER_MODE=privatekey \
      AGENT_WALLET_MODE=local FACILITATOR_URL="$FACILITATOR_URL" \
      pnpm swarm ) || die "swarm failed (see above; operator USDC may be exhausted)"
fi

cat <<EOF

$(printf '\033[1;32m✓ Slate is live on Arc Testnet\033[0m')
  web          http://127.0.0.1:$WEB_PORT
  API          http://127.0.0.1:$API_PORT   (health: /health)
  facilitator  $FACILITATOR_URL
  chain        Arc Testnet ($ARC_CHAIN_ID) — https://testnet.arcscan.app
  operator     $DEPLOYER

  logs: $RUN_DIR/arc-*.log
  stop: scripts/dev-down.sh
EOF
