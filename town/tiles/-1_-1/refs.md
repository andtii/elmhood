# Tile -1_-1: Hallandsvägen's bridge over the railway

## References
- Street View (May and June 2026, looked at only: nothing traced, downloaded or committed): from the
  bridge, from Västergatan and from Ikeagatan below it.

## Modelled
- The screens along both edges over the railway: frames that lean out, chain-link, frosted panes over the
  tracks, yellow signs that warn of the wires (screens.ts, also used by tile +0_-1).
- The signs that warn of the roundabout, where the bridge comes down to Bäckgatan.

## From the core lane
- The bridge itself: its heights and measures (packages/protocol/src/bridge.ts), its deck, columns and
  railings (apps/client/src/world/ground/deck.ts).

## Guessed / gaps
- Where each yellow sign hangs, but for two on the northern side.
- OSM has stairs from Västergatan's car park up to the bridge (w85307125). Street View of 2026 shows none
  there, so there are none here.
