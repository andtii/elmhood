#!/usr/bin/env bash
# Sends the Trafikverket key from server/.env (git-ignored) to the deployed Worker as a secret,
# without printing it. Run from anywhere: bash deploy/cloudflare/set-trafikverket-key.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
envfile="$here/../../server/.env"
key="$(grep -E '^TRAFIKVERKET_API_KEY=' "$envfile" | head -1 | cut -d= -f2- | tr -d '[:space:]"'"'"'')"
if [ -z "$key" ]; then echo "no TRAFIKVERKET_API_KEY=... line in server/.env" >&2; exit 1; fi
echo "key found (${#key} characters); uploading as secret TRAFIKVERKET_API_KEY"
cd "$here" && printf '%s' "$key" | pnpm exec wrangler secret put TRAFIKVERKET_API_KEY
