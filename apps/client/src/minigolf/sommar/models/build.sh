#!/bin/bash
# Makes the models (.glb) from their sources in src/ with Sculta (`sculta`, github: sculta-3d, GPL: what one
# makes with it is one's own), and packs them (pack.mjs). z up in the sources, y up in the .glb.
# `build.sh name` makes one.
cd "$(dirname "$0")" && tmp=$(mktemp -d) && for f in src/${1:-*}.sculta; do
  n=$(basename "$f" .sculta); sculta eval --no-strict --scene --out "$tmp/$n.glb" "$f" 2>&1 | grep -E '^ERR' && exit 1
  thin='{}'; [ "$n" = plants ] && thin='{"palmA_leaf":0.012,"palmA_young":0.012,"palmA_dry":0.012,"palmB_leaf":0.012,"palmB_young":0.012,"palmFar_leaf":0.02,"fern":0.005,"taro_leaf":0.006,"banana_leaf":0.008,"bush_leaf":0.006,"bush_flower":0.003,"blossom_white":0.002,"bird_leaf":0.006,"bird_sail":0.003}'
  node pack.mjs "$tmp/$n.glb" "$n.glb" "$thin"
done; rm -r "$tmp"
