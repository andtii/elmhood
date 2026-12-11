#!/usr/bin/env bash
# Photo jobs (AGENTS.md section 34): the private bucket for the photos of the real town, and the
# agents' key. People get in as admins (signed in with a passkey: set-admin.sh), with no key.
#
# Run from anywhere, logged in to the Cloudflare account (pnpm exec wrangler login):
#   bash deploy/cloudflare/set-up-photos.sh                   once, before the deploy: the R2 bucket
#                                                             `elmhood-photos` in the EU (it can't be moved later)
#   bash deploy/cloudflare/set-up-photos.sh agent-key [name]  a key for `pnpm photos` (server to server,
#                                                             never in a page): put the printed PHOTO_KEY=...
#                                                             line in the main checkout's server/.env
#   bash deploy/cloudflare/set-up-photos.sh list              which agents' keys there are
#   bash deploy/cloudflare/set-up-photos.sh revoke <name>     takes every key with that name away
#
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
TABLE="CREATE TABLE IF NOT EXISTS photo_agent_keys (key_hash TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL)"

case "${1:-}" in
  '')
    if pnpm exec wrangler r2 bucket info elmhood-photos --jurisdiction eu >/dev/null 2>&1; then
      echo "R2 bucket elmhood-photos exists"
    else
      echo "creating R2 bucket elmhood-photos in the EU jurisdiction"
      pnpm exec wrangler r2 bucket create elmhood-photos --jurisdiction eu
    fi
    echo "done: admins open elmhood.com/foto/; for the agents  bash deploy/cloudflare/set-up-photos.sh agent-key"
    ;;
  agent-key)
    name="${2:-agents}"; name_ok "$name"
    key="$(openssl rand -hex 24)"
    hash="$(printf '%s' "$key" | openssl dgst -sha256 -r | cut -d' ' -f1)"
    d1 "$TABLE" >/dev/null
    d1 "INSERT INTO photo_agent_keys (key_hash, name, created) VALUES ('$hash', '$name', unixepoch())" >/dev/null
    echo
    echo "in the main checkout's server/.env (git-ignored; never in a page or a pull request):"
    echo "  PHOTO_KEY=$key"
    ;;
  list) d1 "$TABLE" >/dev/null; d1 "SELECT name, date(created, 'unixepoch') AS since FROM photo_agent_keys ORDER BY created" ;;
  revoke)
    name="${2:-}"; name_ok "$name"
    d1 "DELETE FROM photo_agent_keys WHERE name = '$name'"
    ;;
  *) echo "set-up-photos.sh [agent-key [name] | list | revoke <name>]" >&2; exit 1 ;;
esac
