# 33. Hallandsvägen's bridge and its ramps (core area `bridge`)

| What | Where |
|---|---|
| The bridge as measured: its middle line, road heights, deck ends, columns, lamps, how it is laid out across; the cycle tunnel by the second roundabout (`UNDERPASS`) | `packages/protocol/src/bridge.ts` (tested) |
| Road heights on it, and the tunnel's floor | `tools/pipeline/src/grade.ts` |
| The ground of its ramps, the streets under it, the hollows down to the tunnel | `tools/pipeline/src/ground-fixes.ts` |
| Carriageways moved apart for the median, the tunnel's ends | `tools/pipeline/src/line-fixes.ts` |
| Medians, pavements, the second roundabout (asphalt, islands, stonecrop), lamps, guard rails | `tools/pipeline/src/hallandsvagen.ts` (an `AREA_FIXES` part) |
| Drawing the deck with its collider; the tunnel and its yellow walls | `apps/client/src/world/ground/deck.ts`, `graded.ts` |

- A place on the bridge is (x on the axis, u metres south of it): `deckPoint`, `onBridge`, `bridgeHeightAt`. Anything a tile hangs on the deck (screens, signs, stairs) takes its place and height from there, not from `heightAt`, which is the ground below.
- A `median` area is a kerbed strip too narrow for the 1 m field: its one side's points, then the other's back again. Its tile is the one its first point lies in, so a long one is cut at the tile edges by hand.
