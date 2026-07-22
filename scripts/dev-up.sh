#!/usr/bin/env bash
#
# Slate — one-command local stack bring-up.
#
# Boots the entire protocol against a local anvil chain:
#   anvil -> deploy + seed contracts -> sync addresses -> Postgres migrate ->
#   facilitator + API + web, and (optionally) the agent-runner swarm.
#
# Usage:
#   scripts/dev-up.sh            # bring the stack up (no swarm)
#   scripts/dev-up.sh --swarm    # bring it up AND run the demo swarm
#
# Everything runs on chain id 31337 with anvil's deterministic dev accounts.
# Logs: /tmp/slate/*.log   PIDs: /tmp/slate/pids
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR=/tmp/slate
mkdir -p "$RUN_DIR"
: > "$RUN_DIR/pids"

RPC=http://127.0.0.1:8546
CHAIN_ID=31337
DB_URL=postgres://slate:slate@localhost:5433/slate
FACILITATOR_URL=http://127.0.0.1:4021
API_PORT=4000
WEB_PORT=3001

log()  { printf '\033[1;36m▸ %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
track(){ echo "$1" >> "$RUN_DIR/pids"; }

# --- prerequisites -------------------------------------------------------------
[ -f "$ROOT/packages/facilitator/dist/index.js" ] && \
[ -f "$ROOT/apps/api/dist/index.js" ] && \
[ -d "$ROOT/apps/web/.next" ] || die "workspace not built — run 'pnpm build' first, then rerun this script"

# --- clean any stale processes on our ports ------------------------------------
log "stopping stale anvil / services"
pkill -9 -f "anvil --port 8546" 2>/dev/null || true
for port in 4021 "$API_PORT" "$WEB_PORT"; do
  ss -tlnp 2>/dev/null | grep ":$port " | grep -oP 'pid=\K[0-9]+' | xargs -r kill -9 2>/dev/null || true
done
sleep 1

# --- Postgres (Docker) ---------------------------------------------------------
log "ensuring Postgres is up (docker compose)"
docker compose -f "$ROOT/infra/docker-compose.yml" up -d postgres >/dev/null 2>&1 || \
  die "could not start Postgres via docker compose"
# wait for readiness
for _ in $(seq 1 30); do
  docker exec infra-postgres-1 pg_isready -U slate >/dev/null 2>&1 && break
  sleep 1
done

# --- anvil ---------------------------------------------------------------------
log "starting anvil on :8546"
nohup anvil --port 8546 > "$RUN_DIR/anvil.log" 2>&1 &
track $!
for _ in $(seq 1 30); do
  curl -s -X POST "$RPC" -H 'content-type: application/json' \
    -d '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}' >/dev/null 2>&1 && break
  sleep 0.5
done

# deterministic dev keys straight from anvil's stdout (never hand-typed)
DEPLOYER_KEY=$(sed -n '30p' "$RUN_DIR/anvil.log" | grep -oP '0x[0-9a-fA-F]{64}')
KEEPER_KEY=$(sed -n '31p' "$RUN_DIR/anvil.log"   | grep -oP '0x[0-9a-fA-F]{64}')
KEEPER_ADDR=0x70997970C51812dc3A010C7d01b50e0d17dc79C8   # anvil account #1
[ -n "$DEPLOYER_KEY" ] || die "could not read deployer key from anvil log"

# --- deploy contracts ----------------------------------------------------------
log "deploying MockUSDC + Slate contracts + seed config"
cd "$ROOT/contracts"
USDC=$(forge create src/mocks/MockUSDC.sol:MockUSDC \
        --rpc-url "$RPC" --private-key "$DEPLOYER_KEY" --broadcast 2>/dev/null \
        | grep "Deployed to" | awk '{print $3}')
[ -n "$USDC" ] || die "MockUSDC deploy failed"

PRIVATE_KEY="$DEPLOYER_KEY" KEEPER_ADDRESS="$KEEPER_ADDR" USDC_ADDRESS="$USDC" \
  forge script script/Deploy.s.sol --rpc-url "$RPC" --broadcast \
  > "$RUN_DIR/deploy.log" 2>&1 || die "Deploy.s.sol failed (see $RUN_DIR/deploy.log)"

grab() { grep "$1" "$RUN_DIR/deploy.log" | grep -oP '0x[0-9a-fA-F]{40}' | head -1; }
CONTROLLER=$(grab PROTOCOL_CONTROLLER)
REGISTRY=$(grab AGENT_REGISTRY)
ORACLE=$(grab CREDIT_ORACLE)
POOL=$(grab LIQUIDITY_POOL)
LINE=$(grab CREDIT_LINE)
ROUTER=$(grab REPAYMENT_ROUTER)
SETTLER=$(grab FACILITATOR_SETTLER)

PRIVATE_KEY="$DEPLOYER_KEY" PROTOCOL_CONTROLLER_ADDRESS="$CONTROLLER" \
  forge script script/SeedConfig.s.sol --rpc-url "$RPC" --broadcast >/dev/null 2>&1 \
  || die "SeedConfig.s.sol failed"

log "syncing deployed addresses into @slate/shared"
ARC_CHAIN_ID="$CHAIN_ID" node script/sync-addresses.mjs >/dev/null 2>&1 || true
cd "$ROOT"

# shared addresses to hand every service (env overrides win over @slate/shared)
export RPC_URL="$RPC" ARC_CHAIN_ID="$CHAIN_ID" ARC_RPC_URL_OVERRIDE="$RPC" \
  DATABASE_URL="$DB_URL" USDC_ADDRESS="$USDC" \
  AGENT_REGISTRY_ADDRESS="$REGISTRY" CREDIT_ORACLE_ADDRESS="$ORACLE" \
  CREDIT_LINE_ADDRESS="$LINE" LIQUIDITY_POOL_ADDRESS="$POOL" \
  REPAYMENT_ROUTER_ADDRESS="$ROUTER" PROTOCOL_CONTROLLER_ADDRESS="$CONTROLLER" \
  FACILITATOR_SETTLER_ADDRESS="$SETTLER"

# --- Postgres schema -----------------------------------------------------------
log "applying indexer DB migrations"
pnpm --filter @slate/indexer db:migrate >/dev/null 2>&1 || die "db:migrate failed"

# Each bring-up deploys a fresh anvil (agent ids restart at 1), so any indexed
# rows from a previous chain are stale and would merge into the new agents.
# Reset the indexed tables to match the fresh chain.
log "resetting indexed data to match the fresh chain"
docker exec infra-postgres-1 psql -U slate -d slate -c \
  "TRUNCATE agents, credit_lines, draws, repayments, score_history, settlements, x402_receipts, disputes, pool_snapshots, earnings_routed RESTART IDENTITY CASCADE;" \
  >/dev/null 2>&1 || die "failed to reset indexed tables"

# --- services ------------------------------------------------------------------
log "starting facilitator on :4021"
( cd "$ROOT/packages/facilitator"
  FACILITATOR_PRIVATE_KEY="$DEPLOYER_KEY" nohup node dist/index.js \
    > "$RUN_DIR/facilitator.log" 2>&1 & echo $! ) | tail -1 >> "$RUN_DIR/pids"

log "starting API on :$API_PORT"
( cd "$ROOT/apps/api"
  PORT="$API_PORT" nohup node dist/index.js > "$RUN_DIR/api.log" 2>&1 & echo $! ) \
  | tail -1 >> "$RUN_DIR/pids"

log "starting web on :$WEB_PORT"
( cd "$ROOT/apps/web"
  PORT="$WEB_PORT" nohup pnpm start > "$RUN_DIR/web.log" 2>&1 & echo $! ) \
  | tail -1 >> "$RUN_DIR/pids"

# --- optional demo swarm -------------------------------------------------------
if [ "${1:-}" = "--swarm" ]; then
  sleep 3
  log "running the agent-runner demo swarm"
  ( cd "$ROOT/packages/agent-runner"
    OPERATOR_PRIVATE_KEY="$DEPLOYER_KEY" KEEPER_PRIVATE_KEY="$KEEPER_KEY" \
      KEEPER_SIGNER_MODE=privatekey AGENT_WALLET_MODE=local \
      FACILITATOR_URL="$FACILITATOR_URL" \
      SCORING_VOLUME_FLOOR_USDC=1 SCORING_VOLUME_CEILING_USDC=10000 SCORING_AGE_CEILING_DAYS=7 \
      pnpm swarm ) || die "swarm failed"
fi

cat <<EOF

$(printf '\033[1;32m✓ Slate is up\033[0m')
  web          http://127.0.0.1:$WEB_PORT
  API          http://127.0.0.1:$API_PORT   (health: /health)
  facilitator  $FACILITATOR_URL   (health: /health)
  anvil        $RPC   (chain $CHAIN_ID)
  Postgres     $DB_URL

  logs: $RUN_DIR/*.log
  stop: scripts/dev-down.sh
$([ "${1:-}" = "--swarm" ] || printf '  demo: re-run with --swarm, or `pnpm --filter @slate/agent-runner swarm` (see README)')
EOF
