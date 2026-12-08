#!/usr/bin/env bash
# Builds everything the Cloudflare deploy needs:
#   - the client (apps/client/dist, same-origin game server)
#   - the Velt game server for Linux x86_64 (deploy/cloudflare/bin/elmhood-server)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"

echo "== client"
(cd "$root/apps/client" && npx vite build)

echo "== game server (linux/amd64)"
mkdir -p "$here/bin"
(cd "$root/server" && velt build --release --target x86_64-unknown-linux-gnu -o "$here/bin/elmhood-server")
file "$here/bin/elmhood-server"
