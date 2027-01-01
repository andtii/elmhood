#!/bin/sh
# Makes a game's models (.glb) from their sources in its models/src/ with Sculta (`sculta`, github: sculta-3d, GPL: what
# one makes with it is one's own). z up in the sources, y up in the .glb. All of them, or those named:
#   apps/client/src/portalgame/models.sh berget|flyg|bmx [name…]
here=$(cd "$(dirname "$0")" && pwd); cd "$here/../${1:?which game: berget, flyg or bmx}/models" || exit 1; shift
for f in src/*.sculta; do
  n=$(basename "$f" .sculta); if [ $# -gt 0 ]; then case " $* " in *" $n "*) ;; *) continue ;; esac; fi
  sculta eval --no-strict --scene --out "$n.glb" "$f" | grep -E '^(ERR|WARN)'; node "$here/pack.ts" "$n.glb"; ls -l "$n.glb" | awk '{print $9, $5}'
done
