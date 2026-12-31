#!/usr/bin/env bash
# Gives one player on elmhood.com an animal nobody else may have along (docs/agents/68-pets.md), or
# with --remove takes it back. Whoever had that animal before no longer has it: there is one of each.
#
#   bash deploy/cloudflare/set-pet.sh anna@example.se squirrel
#   bash deploy/cloudflare/set-pet.sh anna@example.se --remove
#
# The player needs an account with that email address. Needs wrangler login, and a Worker with the
# column deployed (it makes it on the first request). They choose it in the wardrobe (K) after a reload.
set -euo pipefail
cd "$(dirname "$0")"

email="$(printf '%s' "${1:-}" | tr '[:upper:]' '[:lower:]')"
pet="${2:-}"
# both go into SQL: nothing but what an address is made of, and the animals of GIVEN_PETS (look.ts)
if ! [[ "$email" =~ ^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]+$ ]] || { [ "$pet" != squirrel ] && [ "$pet" != "--remove" ]; }; then
    echo "usage: bash deploy/cloudflare/set-pet.sh <email> <squirrel | --remove>" >&2; exit 1
fi
sql() { pnpm exec wrangler d1 execute elmhood --remote --json --command "$1"; }
# the first value called $1 in what wrangler answers
value() { sed -n "s/.*\"$1\": *\"\{0,1\}\([^\",]*\)\"\{0,1\},\{0,1\} *\$/\1/p" | head -1; }

found="$(sql "SELECT p.pid FROM players p JOIN credentials c ON c.player_id = p.id WHERE c.id = 'email:$email' AND p.kind = 'account'")"
pid="$(printf '%s\n' "$found" | value pid)"
if ! [[ "$pid" =~ ^p_[A-Za-z0-9_-]+$ ]]; then echo "no account with that address: nothing changed" >&2; exit 1; fi

if [ "$pet" = "--remove" ]; then
    sql "UPDATE players SET own_pet = '' WHERE pid = '$pid'" >/dev/null
    echo "done: $pid has no animal of their own any more"
else
    sql "UPDATE players SET own_pet = '' WHERE own_pet = '$pet'; UPDATE players SET own_pet = '$pet' WHERE pid = '$pid'" >/dev/null
    echo "done: $pid has the $pet"
fi
