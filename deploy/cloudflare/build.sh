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

# The build id the Worker compares to restart a running game server when the server changed
# (src/worker.ts). From git: the tree of server/ plus the Dockerfile, so client-only deploys
# don't disconnect anyone. Outside git: the binary's hash (may restart on every deploy).
if build=$(cd "$root" && git rev-parse HEAD:server 2>/dev/null) && [ -z "$(cd "$root" && git status --porcelain -- server deploy/cloudflare/Dockerfile)" ]; then
  build="$build-$(cd "$root" && git rev-parse HEAD:deploy/cloudflare/Dockerfile)"
else
  build="bin-$(shasum -a 256 "$here/bin/elmhood-server" | cut -c1-40)"
fi
echo "$build" > "$here/bin/server-build"
echo "== server build id: $build"
