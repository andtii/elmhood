#!/usr/bin/env bash
# Gives one player on elmhood.com an animal nobody else may have along (docs/agents/68-pets.md), or
# with --remove takes it back. Whoever had that animal before no longer has it: there is one of each.
#
#   bash deploy/cloudflare/set-pet.sh "Anna" squirrel
#   bash deploy/cloudflare/set-pet.sh "Anna" --remove
#
# Who: the account's name in the game, written as it stands there (an account's name is unique), or its
# email address. Needs wrangler login, and a Worker with the
# column deployed (it makes it on the first request). They choose it in the wardrobe (K) after a reload.
set -euo pipefail
cd "$(dirname "$0")"

who="${1:-}"
pet="${2:-}"
# both go into SQL: an address or a name (names.ts: a name has no @), its ' doubled below, and the animals of GIVEN_PETS (look.ts)
if [ -z "$who" ] || [ "${#who}" -gt 100 ] || [[ "$who" == -* ]] || [[ "$who" == *[\"\;\\%]* ]] || { [ "$pet" != squirrel ] && [ "$pet" != "--remove" ]; }; then
    echo "usage: bash deploy/cloudflare/set-pet.sh <name in the game | email> <squirrel | --remove>" >&2; exit 1
fi
sql() { pnpm exec wrangler d1 execute elmhood --remote --json --command "$1"; }
# the first value called $1 in what wrangler answers
value() { sed -n "s/.*\"$1\": *\"\{0,1\}\([^\",]*\)\"\{0,1\},\{0,1\} *\$/\1/p" | head -1; }

quoted="$(printf '%s' "$who" | sed "s/'/''/g")"
if [[ "$who" == *@* ]]; then
    quoted="$(printf '%s' "$quoted" | tr '[:upper:]' '[:lower:]')"
    found="$(sql "SELECT p.pid FROM players p JOIN credentials c ON c.player_id = p.id WHERE c.id = 'email:$quoted' AND p.kind = 'account'")"
else
    found="$(sql "SELECT p.pid FROM players p WHERE p.name = '$quoted' AND p.kind = 'account'")"
fi
pid="$(printf '%s\n' "$found" | value pid)"
if ! [[ "$pid" =~ ^p_[A-Za-z0-9_-]+$ ]]; then echo "no account with that name or address: nothing changed" >&2; exit 1; fi

if [ "$pet" = "--remove" ]; then
    sql "UPDATE players SET own_pet = '' WHERE pid = '$pid'" >/dev/null
    echo "done: $pid has no animal of their own any more"
else
    sql "UPDATE players SET own_pet = '' WHERE own_pet = '$pet'; UPDATE players SET own_pet = '$pet' WHERE pid = '$pid'" >/dev/null
    echo "done: $pid has the $pet"
fi
