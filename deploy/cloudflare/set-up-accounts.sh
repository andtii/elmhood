#!/usr/bin/env bash
# One-time setup for players and sessions (docs/design/accounts-and-profiles.md, stage 1):
#   1. the D1 database `elmhood` in the EU jurisdiction (it can't be moved later), unless it exists;
#   2. the JOIN_KEY secret (a new random key, never printed) that signs join tokens.
# The next deploy binds the database by name (wrangler.jsonc), creates its tables on the first
# /api/join (src/players.ts) and hands the key to the game server. Until both exist, accounts are off
# and players join with the name they type, as before.
#
# Run from anywhere, logged in to the Cloudflare account (pnpm exec wrangler login):
#   bash deploy/cloudflare/set-up-accounts.sh             # database (if missing) + key
#   bash deploy/cloudflare/set-up-accounts.sh --key-only  # only a new key (to change it)
# A new key restarts the game server on the next request (src/worker.ts compares a fingerprint);
# everyone reconnects within seconds with a token signed by the new key.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"

if [ "${1:-}" != "--key-only" ]; then
  if pnpm exec wrangler d1 info elmhood >/dev/null 2>&1; then
    echo "D1 database elmhood exists"
  else
    echo "creating D1 database elmhood in the EU jurisdiction"
    pnpm exec wrangler d1 create elmhood --jurisdiction eu
  fi
fi

key="$(openssl rand -base64 48 | tr -d '\n=' | tr '+/' '-_')"
echo "uploading a new JOIN_KEY (${#key} characters)"
printf '%s' "$key" | pnpm exec wrangler secret put JOIN_KEY
echo "done: deploy (pnpm run deploy) to start using it"
