#!/usr/bin/env bash
# One-time setup for the radio's songs (docs/design/radio.md, "Where the files live"): the R2
# bucket `elmhood-radio`, near Sweden (location hint: Western Europe). The Worker answers
# /radio/songs/* and /folk/* from it (src/worker.ts, binding RADIO in wrangler.jsonc): the songs, and the
# townsfolk's clips under folk/; the radio's voice clips are not in it (they ship with the client build). The deploy needs the bucket to exist, so run this first.
#
# Run from anywhere, logged in to the Cloudflare account (pnpm exec wrangler login):
#   bash deploy/cloudflare/set-up-radio.sh
# Then songs go up with `pnpm radio upload` (from the computer that has them in data/radio/songs/), and
# the townsfolk's clips with `pnpm folk upload` (from the computer that has them in town/folk/).
# R2's free tier: 10 GB stored (~1 000 songs), no charge for traffic out.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"

if pnpm exec wrangler r2 bucket info elmhood-radio >/dev/null 2>&1; then
  echo "R2 bucket elmhood-radio exists"
else
  echo "creating R2 bucket elmhood-radio (Western Europe)"
  pnpm exec wrangler r2 bucket create elmhood-radio --location weur
fi
echo "done: deploy (pnpm run deploy), then pnpm radio upload and pnpm folk upload"
