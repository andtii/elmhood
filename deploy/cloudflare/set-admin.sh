#!/usr/bin/env bash
# Makes a player an admin on elmhood.com (docs/design/admin.md), or with --remove takes it back.
# Admins also do this on the admin page; this is for the first one, and for the owner:
# --owner makes them an admin nobody can act on on the page (not ban, rename or take the role
# from). Only this script makes or unmakes the owner; --remove takes it too.
#
#   bash deploy/cloudflare/set-admin.sh anna@example.se [--remove | --owner]
#
# The player needs an account with that email address and a saved passkey. Needs wrangler login, and
# a Worker with the admin page deployed (it makes the columns on the first request). The page is
# elmhood.com/admin/ ; it lets them in once they've signed in with the passkey.
set -euo pipefail
cd "$(dirname "$0")"

email="$(printf '%s' "${1:-}" | tr '[:upper:]' '[:lower:]')"
what="${2:-}"
# it goes into SQL: nothing but what an address is made of
if ! [[ "$email" =~ ^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]+$ ]] || { [ -n "$what" ] && [ "$what" != "--remove" ] && [ "$what" != "--owner" ]; }; then
    echo "usage: bash deploy/cloudflare/set-admin.sh <email> [--remove | --owner]" >&2; exit 1
fi
sql() { pnpm exec wrangler d1 execute elmhood --remote --json --command "$1"; }
# the first value called $1 in what wrangler answers
value() { sed -n "s/.*\"$1\": *\"\{0,1\}\([^\",]*\)\"\{0,1\},\{0,1\} *\$/\1/p" | head -1; }

found="$(sql "SELECT p.pid, p.kind, p.role, p.owner, (SELECT COUNT(*) FROM credentials k WHERE k.player_id = p.id AND k.type = 'passkey') AS passkeys FROM players p JOIN credentials c ON c.player_id = p.id WHERE c.id = 'email:$email'")"
pid="$(printf '%s\n' "$found" | value pid)"
kind="$(printf '%s\n' "$found" | value kind)"
role="$(printf '%s\n' "$found" | value role)"
owner="$(printf '%s\n' "$found" | value owner)"
passkeys="$(printf '%s\n' "$found" | value passkeys)"
if ! [[ "$pid" =~ ^p_[A-Za-z0-9_-]+$ ]] || [ "$kind" != account ]; then echo "no account with that address: nothing changed" >&2; exit 1; fi

if [ "$what" = "--remove" ]; then new=""; detail="ingen"; else new="admin"; detail="admin"; fi
if [ "$what" = "--owner" ]; then mark=1; detail="ägare"; elif [ "$what" = "--remove" ]; then mark=0; else mark="${owner:-0}"; fi
if [ "$role" = "$new" ] && [ "${owner:-0}" = "$mark" ]; then echo "nothing to change"; exit 0; fi
if [ "$new" = admin ] && [ "$passkeys" = 0 ]; then
    echo "that account has no passkey: save one in the game (menu > Konto), then run this again. Nothing changed" >&2; exit 1
fi
sql "UPDATE players SET role = '$new', owner = $mark WHERE pid = '$pid' AND kind = 'account'; INSERT INTO staff_log (at, by_pid, by_name, act, pid, name, detail) SELECT unixepoch(), '', 'set-admin.sh', 'role', pid, name, '$detail' FROM players WHERE pid = '$pid'" >/dev/null
if [ "$mark" = 1 ]; then echo "done: $pid is an admin and the owner"; elif [ -n "$new" ]; then echo "done: $pid is an admin"; else echo "done: $pid is no admin any more"; fi
