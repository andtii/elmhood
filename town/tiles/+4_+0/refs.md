# Tile +4_+0: round Haganässkolan

The buildings have their own `refs.md`. This is about `tile.tsx`.

## Sources

- OSM: roads, paths, the car park.
- Google Street View, May 2026, looked at only, through the browser: nothing was downloaded, traced or committed (AGENTS.md §5).

## Modelled

To the west: the setts before the school, the black fence, benches, lamps, bike racks with bikes, the stone beds and shrubs by the blue hall. To the south-east: the asphalt round the swimming hall, the marked bays, the gravel by the pavilion, the willow, the stone benches, boulders, lamps, the no-smoking sign.

## Guessed

- Where exactly lamps, bikes and shrubs stand, and the edges of the paving.
- The row of shrubs behind the stone wall ends before the sports hall's north door, which leads into its room: one stood right in front of it.
- The willow is drawn with the linden's shape: there is no willow among the trees.

## Bangolfen (minigolf.ts, halls.ts)

- The entrance: a white door in the west wing's cellar wall, reached down a short ramp with a black rail, about where plus code H534+33 points. Seen in Google Street View (May 2026) only, through screenshots the owner looked at: nothing downloaded, traced or committed.
- The rail before the school has a gap there (`tile.tsx`), so the door can be reached from the plaza.
- The room itself is made up: no photos from inside. It is drawn under the plaza west of the school (clear of the school's collider), not where the real cellar is; the door leads down to it.

## Haganäsbadet (badhus.ts, halls.ts)

- The room and its pool stand in the school's own building; what is seen and what is guessed is in the building's `refs.md`.
- The ground is left out under the room (`cuts` in `halls.ts`), to the middle of its outer walls.
- The asphalt along its walls (`tile.tsx`) is drawn without an offset that grows with the slope: with one it was seen through the walls from inside.
- The room's light is worked out from its own lamps, with a little from the water; its frosted windows are as light as it is outside. The tiles on the
  floor and the walls, the windows' bars: guesses like the rest.

## Haganäs sporthall's room (sporthall.ts, sporthall-inside.ts)

- Nobody has seen the inside: the boards, the padded walls, the steel beams, the lamps and the wall bars are guesses, for a sports hall of this size. Its
  light is its own lamps', the same at every hour. It is drawn only to those inside and to whoever stands before its open door (`hall/room.ts`).
