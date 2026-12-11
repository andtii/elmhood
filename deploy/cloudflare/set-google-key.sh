#!/usr/bin/env bash
# "Fortsätt med Google" (docs/design/sign-in.md): uploads the OAuth client as the Worker's secrets
# GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, without printing them. Free. First, after
# set-up-sign-in.sh, at https://console.cloud.google.com :
#   1. Make a project ("Elmhood"), then "Google Auth Platform": app name Elmhood, audience External,
#      home page https://elmhood.com, privacy policy https://elmhood.com/integritet, authorised
#      domain elmhood.com. No scopes to add. Publish the app ("In production").
#   2. Clients > Create client > Web application, with these authorised redirect URIs:
#        https://elmhood.com/api/account/google/callback
#        http://localhost:5180/api/account/google/callback     (pnpm dev; one per dev port)
#   3. Put what it shows in server/.env (git-ignored; `pnpm dev` reads them there too):
#        GOOGLE_CLIENT_ID=...
#        GOOGLE_CLIENT_SECRET=...
# then, from anywhere (needs wrangler login): bash deploy/cloudflare/set-google-key.sh
# The Worker uses them on the next request; no deploy needed. To turn it off:
#   pnpm exec wrangler secret delete GOOGLE_CLIENT_SECRET
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
envfile="$here/../../server/.env"
value() { { grep -E "^$1=" "$envfile" || true; } | head -1 | cut -d= -f2- | tr -d '[:space:]"'"'"; }
id="$(value GOOGLE_CLIENT_ID)"
secret="$(value GOOGLE_CLIENT_SECRET)"
if [ -z "$id" ] || [ -z "$secret" ]; then echo "no GOOGLE_CLIENT_ID=... and GOOGLE_CLIENT_SECRET=... lines in server/.env" >&2; exit 1; fi
case "$id" in *.apps.googleusercontent.com) ;; *) echo "GOOGLE_CLIENT_ID should end with .apps.googleusercontent.com: nothing uploaded" >&2; exit 1 ;; esac
cd "$here"
printf '%s' "$id" | pnpm exec wrangler secret put GOOGLE_CLIENT_ID
printf '%s' "$secret" | pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET
echo "done: \"Fortsätt med Google\" shows on elmhood.com"
