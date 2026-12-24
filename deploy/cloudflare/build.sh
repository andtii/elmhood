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

# The road graph the server drives its cars on (the image's /app/town, found by --town auto).
mkdir -p "$here/bin/town"
cp "$root/town/roads.gen.json" "$here/bin/town/roads.gen.json"
# The roads between the towns' graphs, each graph's half added where it is loaded (packages/traffic/src/links.ts).
cp "$root/town/links.gen.json" "$here/bin/town/links.gen.json"
# The level crossings (packages/protocol/src/crossings.ts): where cars stop for trains, and how the trains get there.
cp "$root/town/crossings.json" "$here/bin/town/crossings.json"
# How many cars the towns' bigger roads have.
cp "$root/town/traffic.json" "$here/bin/town/traffic.json"
# The region's towns' road graphs (town/areas/<key>/roads.gen.json): each town's cars of its own.
rm -rf "$here/bin/town/areas"
areas=$(cd "$root" && ls town/areas/*/roads.gen.json 2>/dev/null || true)
for f in $areas; do
  mkdir -p "$here/bin/$(dirname "$f")"
  cp "$root/$f" "$here/bin/$f"
done
# The bus timetable's trip and stop ids: the server keeps the live bus data for those trips.
cp "$root/town/buses.json" "$here/bin/town/buses.json"
# The lines between the towns, each trip its whole way: the cars keep clear of those buses where the pages draw them.
rm -rf "$here/bin/town/bus-lines"
mkdir -p "$here/bin/town/bus-lines"
cp "$root"/town/bus-lines/*.json "$here/bin/town/bus-lines/"
# The refuse truck's ways through Älmhult, one a weekday: the cars keep clear of it as of the buses.
mkdir -p "$here/bin/town/refuse"
cp "$root"/town/refuse/almhult-*.json "$here/bin/town/refuse/"
# The region's towns' bus timetables (town/areas/<key>/buses.json): their trips too, from the same poll.
busareas=$(cd "$root" && ls town/areas/*/buses.json 2>/dev/null || true)
for f in $busareas; do
  mkdir -p "$here/bin/$(dirname "$f")"
  cp "$root/$f" "$here/bin/$f"
done
# The boards where games start (docs/design/games.md): each tile's games.json, as the server reads them.
rm -rf "$here/bin/town/tiles"
games=$(cd "$root" && ls town/tiles/*/games.json 2>/dev/null || true)
for f in $games; do
  mkdir -p "$here/bin/$(dirname "$f")"
  cp "$root/$f" "$here/bin/$f"
done

# The build id the Worker compares to restart a running game server when the server changed
# (src/worker.ts). From git: the trees the server is built from (server/ and the shared
# packages it imports), the road graph and the Dockerfile, so client-only deploys don't
# disconnect anyone. Outside git: the hashes of the binary and the road graph (may restart on
# every deploy).
inputs="server packages/protocol packages/traffic packages/buses packages/gamekit packages/sports town/roads.gen.json town/links.gen.json town/crossings.json town/traffic.json town/buses.json town/bus-lines town/refuse deploy/cloudflare/Dockerfile $games $areas $busareas"
if build=$(cd "$root" && git rev-parse $(printf 'HEAD:%s ' $inputs) 2>/dev/null) && [ -z "$(cd "$root" && git status --porcelain -- $inputs)" ]; then
  build="$(echo "$build" | shasum | cut -c1-40)"
else
  build="bin-$(cat "$here/bin/elmhood-server" "$here/bin/town/roads.gen.json" "$here/bin/town/links.gen.json" "$here/bin/town/crossings.json" "$here/bin/town/traffic.json" "$here/bin/town/buses.json" "$here"/bin/town/bus-lines/*.json "$here"/bin/town/refuse/*.json $(for f in $games $areas $busareas; do echo "$here/bin/$f"; done) | shasum -a 256 | cut -c1-40)"
fi
echo "$build" > "$here/bin/server-build"
# the server tells it in /health (server/src/build.velt), so the release sees which image runs
cp "$here/bin/server-build" "$here/bin/town/server-build"
echo "== server build id: $build"
