#!/usr/bin/env bash
# Sends the GitHub token from server/.env (git-ignored) to the deployed Worker as a secret, without
# printing it. With it, every sticky note in the game becomes a GitHub issue in the milestone
# "Anslagstavlan" (packages/protocol/src/noteIssues.ts), closed when the note is taken down.
#
# The token: github.com -> Settings -> Developer settings -> Fine-grained tokens -> Generate new
# token; Repository access: only andtii/elmhood; Permissions: Issues "Read and write". Then put a line
# GITHUB_NOTES_TOKEN=github_pat_... in server/.env and run: bash deploy/cloudflare/set-github-token.sh
# (Another repository: wrangler.jsonc vars, or `wrangler deploy --var GITHUB_REPO:owner/name`.)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
envfile="$here/../../server/.env"
key="$(grep -E '^GITHUB_NOTES_TOKEN=' "$envfile" | head -1 | cut -d= -f2- | tr -d '[:space:]"'"'"'')"
if [ -z "$key" ]; then echo "no GITHUB_NOTES_TOKEN=... line in server/.env" >&2; exit 1; fi
echo "token found (${#key} characters); uploading as secret GITHUB_TOKEN"
cd "$here" && printf '%s' "$key" | pnpm exec wrangler secret put GITHUB_TOKEN
