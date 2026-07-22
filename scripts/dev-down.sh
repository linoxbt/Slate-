#!/usr/bin/env bash
#
# Slate — tear down the local stack started by dev-up.sh.
# Kills anvil + the TS services (facilitator/API/web). Leaves Postgres running
# by default; pass --postgres to stop the Docker Postgres too.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR=/tmp/slate

echo "▸ stopping Slate services"
if [ -f "$RUN_DIR/pids" ]; then
  while read -r pid; do [ -n "$pid" ] && kill -9 "$pid" 2>/dev/null || true; done < "$RUN_DIR/pids"
  : > "$RUN_DIR/pids"
fi
# belt-and-braces: anything still bound to our ports
pkill -9 -f "anvil --port 8546" 2>/dev/null || true
for port in 4021 4000 3001; do
  ss -tlnp 2>/dev/null | grep ":$port " | grep -oP 'pid=\K[0-9]+' | xargs -r kill -9 2>/dev/null || true
done

if [ "${1:-}" = "--postgres" ]; then
  echo "▸ stopping Postgres"
  docker compose -f "$ROOT/infra/docker-compose.yml" stop postgres >/dev/null 2>&1 || true
fi
echo "✓ stopped"
