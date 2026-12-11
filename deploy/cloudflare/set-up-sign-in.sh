#!/usr/bin/env bash
# One-time setup for signing in (docs/design/sign-in.md), after set-up-accounts.sh:
#   1. Email Sending for elmhood.com, so the Worker can mail sign-in codes from konto@elmhood.com.
#      Cloudflare adds the DNS records (on cf-bounce.elmhood.com); they take some minutes.
#   2. who is responsible for the players' data: the secrets CONTROLLER_NAME and CONTROLLER_CONTACT.
#      The privacy page (elmhood.com/integritet) shows them to everyone. Signing in is off until then.
#
# Run from anywhere, logged in to the Cloudflare account (pnpm exec wrangler login):
#   bash deploy/cloudflare/set-up-sign-in.sh
# Works on the next request once a Worker with the `send_email` binding is deployed. To turn signing
# in off again (accounts and sessions stay): pnpm exec wrangler secret delete CONTROLLER_NAME
set -euo pipefail
cd "$(dirname "$0")"

read -r -p "Who is responsible for the players' data? A person or an organisation, shown to everyone: " name
read -r -p "Where can players reach them? An email address, shown to everyone: " contact
name="$(printf '%s' "$name" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
contact="$(printf '%s' "$contact" | tr -d '[:space:]')"
if [ -z "$name" ]; then echo "no name: nothing changed" >&2; exit 1; fi
case "$contact" in ?*@?*.?*) ;; *) echo "that is no email address: nothing changed" >&2; exit 1 ;; esac

echo "turning on Email Sending for elmhood.com"
pnpm exec wrangler email sending enable elmhood.com

echo "uploading the secrets CONTROLLER_NAME and CONTROLLER_CONTACT"
printf '%s' "$name" | pnpm exec wrangler secret put CONTROLLER_NAME
printf '%s' "$contact" | pnpm exec wrangler secret put CONTROLLER_CONTACT
echo "done. Read https://elmhood.com/integritet, then make an account in the game's menu."
