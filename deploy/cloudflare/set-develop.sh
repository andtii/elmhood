#!/usr/bin/env bash
# Sends the develop board's secrets (docs/design/develop.md) from server/.env (git-ignored) to the
# deployed Worker, without printing them. Lines it reads, each optional, the ones that are there are sent:
#   DEVELOP_GITHUB_TOKEN=github_pat_...   fine-grained token: andtii/elmhood, Issues read+write, Pull requests read
#   DEVELOP_GITHUB_REPO=andtii/elmhood    only for another repository
#   CLAUDE_ROUTINE_ID=trig_...            the routine the board starts Claude sessions with
#   CLAUDE_ROUTINE_TOKEN=sk-ant-oat01-... its API token (claude.ai/code/routines, Trigger, API, Generate token)
# Run from anywhere: bash deploy/cloudflare/set-develop.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
envfile="$here/../../server/.env"
sent=0
for name in DEVELOP_GITHUB_TOKEN DEVELOP_GITHUB_REPO CLAUDE_ROUTINE_ID CLAUDE_ROUTINE_TOKEN; do
    value="$(grep -E "^$name=" "$envfile" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '[:space:]"'"'"'' || true)"
    if [ -z "$value" ]; then echo "$name: no line in server/.env, skipped"; continue; fi
    echo "$name found (${#value} characters); uploading as a secret"
    (cd "$here" && printf '%s' "$value" | pnpm exec wrangler secret put "$name")
    sent=$((sent + 1))
done
if [ "$sent" = 0 ]; then echo "nothing sent: put the lines in server/.env first" >&2; exit 1; fi
