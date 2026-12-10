#!/usr/bin/env bash
# Uploads the key of Cloudflare's TURN relay (voice calls between players who can't reach each
# other directly, packages/protocol/src/turn.ts) as the Worker's secrets TURN_KEY_ID and
# TURN_KEY_API_TOKEN, without printing them.
# Make a key in the Cloudflare dashboard: Realtime > TURN > Create. Put what it shows in
# server/.env (git-ignored; `pnpm dev` reads them there too):
#   TURN_KEY_ID=...
#   TURN_KEY_API_TOKEN=...
# then, from anywhere (needs wrangler login): bash deploy/cloudflare/set-turn-key.sh
# The Worker uses them on the next request; no deploy needed. To turn the relay off:
#   pnpm exec wrangler secret delete TURN_KEY_API_TOKEN
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
envfile="$here/../../server/.env"
value() { { grep -E "^$1=" "$envfile" || true; } | head -1 | cut -d= -f2- | tr -d '[:space:]"'"'"; }
id="$(value TURN_KEY_ID)"
token="$(value TURN_KEY_API_TOKEN)"
if [ -z "$id" ] || [ -z "$token" ]; then echo "no TURN_KEY_ID=... and TURN_KEY_API_TOKEN=... lines in server/.env" >&2; exit 1; fi

# the header goes to curl on stdin, so the token is in no process list
status="$(printf 'Authorization: Bearer %s\n' "$token" | curl -sS -o /dev/null -w '%{http_code}' -X POST -H @- \
  -H 'Content-Type: application/json' -d '{"ttl":60}' "https://rtc.live.cloudflare.com/v1/turn/keys/$id/credentials/generate-ice-servers")"
if [ "$status" != 201 ]; then echo "Cloudflare doesn't accept this key (HTTP $status): nothing uploaded" >&2; exit 1; fi
echo "the key works; uploading the secrets TURN_KEY_ID and TURN_KEY_API_TOKEN"
cd "$here"
printf '%s' "$id" | pnpm exec wrangler secret put TURN_KEY_ID
printf '%s' "$token" | pnpm exec wrangler secret put TURN_KEY_API_TOKEN
