# Lokstallarna (OSM w50059521, "Lokstället")

The old railway roundhouse west of the tracks, modelled as a neon bar and arcade (a made-up use:
the building's shape is real, the inside is invented).

## References

- OpenStreetMap: way 50059521 (building=warehouse, name Lokstället), its footprint as the pipeline
  gives it in `tile.gen.json` (2779 m²).
- A satellite view of the roundhouse and its turntable pit, shared by the owner (not committed),
  for the number of stalls, the doors facing the turntable and the curve of the building.
- No Street View or other imagery was used or copied.

## What was modelled

- The footprint is kept as generated. The ring is fitted to it: inner wall radius about 34 m round
  (-104.3, 415.1), outer about 54 m, 15 stalls of 12.3° each (`ring.ts`).
- Brick walls with pilasters and bands, an arched door to each stall facing the turntable (closed
  plank doors with panes; the three in the middle open as the entrance), two windows per stall in
  the back wall, a roof sloping from 7 m at the doors to 5.6 m at the back with a skylight per stall,
  trusses and two columns on each stall line.
- Inside (`layout.ts`): stage, lounge, arena (Spårväxel, air hockey), pinball with glazed old
  inspection pits, the round bar in the middle stall flanked by high tables, Vändskivan, retro
  rows, racing seats, Rullboll lanes, darts and shuffleboard, and a steam engine in the last stall.
- Stall 13's three electronic dartboards (the arcade's `dart` machines, 1.7 m apart on the back wall,
  played from the glowing line 2.37 m out) stand where painted boards were.
- The turntable (21 m across) and rails from it into the stalls.
- The smaller things (`decor.ts`): arcade carpet in the game stalls, a pixel picture in neon on the
  inside of each shut door, three tap towers, glasses and a till on the bar, its menu signs, drinks
  and candles on the tables, a bar of stage lights and the DJ's decks, a mirror ball, two claw
  machines, a photo booth, a change machine, a snack machine, plants by the doors, exit signs.
- The crew's places (`layout.ts`, `../../arcade.ts`): the ring the bartenders walk inside the bar,
  the DJ behind the decks, the floor staff's way along the hall 2.6 m in from the doors and in to
  the machines, and every seat and standing place for guests.

## Guessed

- The number of stalls (15) and the doors' sizes (4.4 × 5 m).
- The heights (7 m at the doors, 5.6 m at the back; OSM has no height, the pipeline's default is 7 m).
- Window sizes and the roof's lanterns.
- Everything inside, the people included (made up: the building has no such use).

## Known gaps

- The real turntable pit may be larger and its exact place is fitted from the footprint's curve.
- The open doors are the three facing the yard's lowest ground; the ground in front is graded by
  the pipeline only, so the aprons are drawn with `heightAt`.
- The neon's light on the floor, walls, roof boards, columns and furniture (`wash.ts`) is worked out from where the tubes hang: how strong it is, is a guess.
