#!/usr/bin/env bash
# Uploads the private list of words that display names and chat lines may not contain, as the
# NAME_BLOCKLIST secret. The list is never in the repo (a public list is a cheat sheet): keep it in
# deploy/cloudflare/name-blocklist.txt (git-ignored) or pass another file.
#
# Format (packages/protocol/src/names.ts, parseBlocklist): one word per line (or comma-separated),
# lines starting with # are comments. A word is refused anywhere in a name (slurs); a word written
# =like-this only as a whole word (milder words, so ordinary names that contain them still pass).
# Words are compared folded: case, accents and leetspeak don't matter. The chat's filter
# (packages/protocol/src/wordfilter.ts) reads the same list, and sees through spaced-out words too.
#
#   bash deploy/cloudflare/set-name-blocklist.sh [file]
# The Worker reads it on the next request; no deploy needed. The game server gets it when it starts,
# so a new list restarts it on the next connection (players reconnect by themselves).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
file="${1:-$here/name-blocklist.txt}"
[ -s "$file" ] || { echo "no list at $file" >&2; exit 1; }
words="$(grep -cvE '^[[:space:]]*(#|$)' "$file" || true)"
echo "uploading $words lines from $file as secret NAME_BLOCKLIST"
cd "$here" && pnpm exec wrangler secret put NAME_BLOCKLIST < "$file"
