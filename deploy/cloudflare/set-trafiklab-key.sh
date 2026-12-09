#!/usr/bin/env bash
# Sends the Trafiklab realtime key from server/.env (git-ignored) to the deployed Worker as a
# secret, without printing it. Live bus positions (server/src/buses.velt) need it.
# Run from anywhere: bash deploy/cloudflare/set-trafiklab-key.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
envfile="$here/../../server/.env"
key="$(grep -E '^TRAFIKLAB_RT_KEY=' "$envfile" | head -1 | cut -d= -f2- | tr -d '[:space:]"'"'"'')"
if [ -z "$key" ]; then echo "no TRAFIKLAB_RT_KEY=... line in server/.env" >&2; exit 1; fi
echo "key found (${#key} characters); uploading as secret TRAFIKLAB_RT_KEY"
cd "$here" && printf '%s' "$key" | pnpm exec wrangler secret put TRAFIKLAB_RT_KEY
