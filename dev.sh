#!/usr/bin/env bash
# Starts SpaceTodo locally for trying it out:
#   Postgres + mock login server (Docker), backend and frontend (bun, with reload).
#
#   ./dev.sh         start everything, open http://localhost:5173
#   ./dev.sh stop    stop the Docker containers (data is kept)
#   ./dev.sh reset   stop and delete all local test data
set -euo pipefail

cd "$(dirname "$0")"
ROOT="$(pwd)"
COMPOSE=(docker compose -f docker-compose.dev.yml)
ENV_FILE="$ROOT/.env.dev"

case "${1:-start}" in
  stop)
    "${COMPOSE[@]}" stop
    exit 0
    ;;
  reset)
    "${COMPOSE[@]}" down -v
    echo "Lokale Testdaten gelöscht."
    exit 0
    ;;
  start) ;;
  *)
    echo "Benutzung: ./dev.sh [start|stop|reset]" >&2
    exit 1
    ;;
esac

export PATH="$HOME/.bun/bin:$PATH"
command -v bun >/dev/null || { echo "bun fehlt: https://bun.com" >&2; exit 1; }
command -v docker >/dev/null || { echo "docker fehlt" >&2; exit 1; }

# Install dependencies on first run
[ -d backend/node_modules ] || (cd backend && bun install --frozen-lockfile)
[ -d frontend/node_modules ] || (cd frontend && bun install --frozen-lockfile)

# Create the local config once, including keys for push notifications
if [ ! -f "$ENV_FILE" ]; then
  echo "Erzeuge $ENV_FILE ..."
  VAPID_JSON="$(cd backend && bunx web-push generate-vapid-keys --json)"
  VAPID_PUBLIC="$(echo "$VAPID_JSON" | sed -E 's/.*"publicKey":"([^"]+)".*/\1/')"
  VAPID_PRIVATE="$(echo "$VAPID_JSON" | sed -E 's/.*"privateKey":"([^"]+)".*/\1/')"
  cat >"$ENV_FILE" <<EOF
# Local test configuration, created by dev.sh (not committed)
DATABASE_URL=postgresql://spacetodo:spacetodo@localhost:5433/spacetodo
SESSION_SECRET=$(openssl rand -hex 32)
COOKIE_SECURE=false
FRONTEND_URL=http://localhost:5173
OIDC_ISSUER_URL=http://localhost:8081/default
OIDC_CLIENT_ID=spacetodo-dev
OIDC_CLIENT_SECRET=dev-secret
OIDC_REDIRECT_URI=http://localhost:5173/auth/callback
PORT=4000
VAPID_PUBLIC_KEY=$VAPID_PUBLIC
VAPID_PRIVATE_KEY=$VAPID_PRIVATE
VAPID_SUBJECT=mailto:dev@localhost
EOF
fi

"${COMPOSE[@]}" up -d --wait

set -a
# shellcheck source=/dev/null
. "$ENV_FILE"
set +a

# Stop backend and frontend together on Ctrl+C
trap 'kill 0' EXIT

(cd backend && bun --watch src/index.ts) &
(cd frontend && bunx vite --host localhost --port 5173 --strictPort) &

cat <<'EOF'

  SpaceTodo läuft lokal:  http://localhost:5173

  Anmelden: auf der Login-Seite einen beliebigen Namen eintragen
  (z. B. "ludo") und "Sign-in" klicken. Gleicher Name = gleicher Account.

  Beenden mit Strg+C. Daten bleiben erhalten (löschen: ./dev.sh reset).

EOF

wait
