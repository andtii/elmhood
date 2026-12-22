#!/bin/bash
# Makes the models (.glb) from their sources in src/ with Sculta (`sculta`, github: sculta-3d, GPL: what
# one makes with it is one's own). z up in the sources, y up in the .glb.
cd "$(dirname "$0")" && for f in src/*.sculta; do
  n=$(basename "$f" .sculta); sculta eval --no-strict --scene --out "$n.glb" "$f" | grep -E '^(ERR|WARN)'; ls -l "$n.glb" | awk '{print $9, $5}'
  node pack.ts "$n.glb"; ls -l "$n.glb" | awk '{print "packed", $5}'
done
