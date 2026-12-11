#!/usr/bin/env bash
# Photo jobs (AGENTS.md section 34): the private bucket for builders' photos of the real town, and
# the keys of those who may take and see them.
#
# Run from anywhere, logged in to the Cloudflare account (pnpm exec wrangler login):
#   bash deploy/cloudflare/set-up-photos.sh                 once, before the deploy: the R2 bucket
#                                                           `elmhood-photos` in the EU (it can't be moved later)
#   bash deploy/cloudflare/set-up-photos.sh invite <name>   a new key: prints the link to open on the phone
#   bash deploy/cloudflare/set-up-photos.sh list            who has a key
#   bash deploy/cloudflare/set-up-photos.sh revoke <name>   takes every key with that name away
#
# Agents need a key too: `invite agents`, and put the printed PHOTO_KEY=... line in server/.env.
# A key is shown once: the database (D1 `elmhood`) keeps only its sha256.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"

d1() { pnpm exec wrangler d1 execute elmhood --remote --command "$1"; }
name_ok() {
  case "$1" in
    '' | *[!A-Za-z0-9_-]*) echo "a name of letters, digits, - and _, please" >&2; exit 1 ;;
  esac
}

case "${1:-}" in
  '')
    if pnpm exec wrangler r2 bucket info elmhood-photos --jurisdiction eu >/dev/null 2>&1; then
      echo "R2 bucket elmhood-photos exists"
    else
      echo "creating R2 bucket elmhood-photos in the EU jurisdiction"
      pnpm exec wrangler r2 bucket create elmhood-photos --jurisdiction eu
    fi
    echo "done: now  bash deploy/cloudflare/set-up-photos.sh invite <your name>"
    ;;
  invite)
    name="${2:-}"; name_ok "$name"
    key="$(openssl rand -hex 24)"
    hash="$(printf '%s' "$key" | openssl dgst -sha256 -r | cut -d' ' -f1)"
    d1 "CREATE TABLE IF NOT EXISTS photo_builders (key_hash TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL)" >/dev/null
    d1 "INSERT INTO photo_builders (key_hash, name, created) VALUES ('$hash', '$name', unixepoch())" >/dev/null
    echo
    echo "$name, on the phone (open it once, keep it to yourself):"
    echo "  https://elmhood.com/foto/#k=$key"
    echo "or for agents, in server/.env:"
    echo "  PHOTO_KEY=$key"
    ;;
  list) d1 "SELECT name, date(created, 'unixepoch') AS since FROM photo_builders ORDER BY created" ;;
  revoke)
    name="${2:-}"; name_ok "$name"
    d1 "DELETE FROM photo_builders WHERE name = '$name'"
    ;;
  *) echo "set-up-photos.sh [invite <name> | list | revoke <name>]" >&2; exit 1 ;;
esac
