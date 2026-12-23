# Älmhults station (OSM way 50062075)

Hand-detailed pilot. Footprint, base height and collider come from the generated data;
everything visual is in `building.tsx`. The footbridge and stair are in `../../tile.tsx`.

## References
- **Primary, current look:** Google Street View from S:a Torggatan, May 2026 (viewed only, not
  stored or traced). Shows the red render with cream trim/quoins, two town-side cross gables,
  dormer row on the south wing, terrace with steps and black railings, café canopy, signs
  "Jacobs", "Jacobs Krog", "SYDRESOR", footbridge with stair and lift towers at the south end.
- Older (cream paint, before repainting), CC BY-SA 4.0, Wikimedia Commons: used for proportions only
  - https://commons.wikimedia.org/wiki/File:Almhult_railroad_station.JPG (2007)
  - https://commons.wikimedia.org/wiki/File:Station_i_%C3%84lmhult.jpg (2017)
  - https://commons.wikimedia.org/wiki/File:%C3%84lmhult_station,_20220507.jpg (platform side, 2022)
- OSM: steps w1446699181 / w1446699184 (terrace steps -> door positions), footbridge w437879988.

## How it is drawn
- Walls, plinth and terrace have the houses' material (town-kit's `createBuildingMaterial`), with a coat of render
  (`rendered`) on every upright face of 0.4 m or more. That the terrace wall is smooth render and not blocks is a guess.
- The walls aren't cut open: glass, bars and door leaves lie on them, 0.6 to 3.4 cm out, inside surrounds that stand 5 cm
  out. (Until December 2026 they lay behind the wall's face, and no window or door was seen.) Which windows are lit in the
  evening is made up.

## Known gaps / next steps
- Track-side facade is a guess (only the north cross gable is mirrored); check Street View from the platform.
- Window counts/positions per bay are approximate; verify bay by bay against Street View.
- The south wing next to the footbridge has a separate lower roof section in reality.
- Lamp posts, benches, bike racks, and the café furniture on the terrace are not modelled.
- Street View has no panorama on the platform side (checked Dec 2026: requests there snap to
  Stortorget on the town side). Use Commons photos (2022 platform-side link above) or own photos.

## The waiting hall (vänthallen), open to walk into

- The south end, from the south cross gable to the end wall, is a room you can walk into
  (the client's hall layer, AGENTS.md section 18). The room's numbers are in `hall.ts`;
  `../../halls.ts` declares the hall and its door. The idea wall was here until December 2026: it
  is in kommunhuset now (w70161560), and a strip on the north wall says so. Over the strip hang
  three monitors (our own idea, not the real station's): trains, a live map, buses; the client draws them.
- Its sliding glass door replaces the town-side window straight ahead from the square (u ≈ 19.3),
  with its own steps up the terrace and a break in the railing, a cream surround and a
  "VÄNTHALL" board over it. The glass leaves are drawn and slid by the client.
- Inside (`waiting-room.ts`; guessed, game furnishing): a stone chequer floor, green panelling with a rail under cream
  plaster, skirting and a cornice, windows with casings, sills and bars, radiators under those that have room, globe
  lamps, old wooden benches, a notice board, a bin and a mat. Its light is its lamps', worked out once per vertex with
  shade in the corners and under the benches; by day the whole of it is paler and brighter, for the windows (one colour,
  a guess).
- The building exports its own collider: solid north of the hall; the hall hollow with 0.3 m
  walls, a floor at terrace height, a doorway; the terrace, its steps and railing, and the cross
  gables. The OSM guard rail along the foot of the terrace (w1446699176) gets a gap in front of
  the hall's steps.
- The plinth, sill band and cornice are now strips set into the walls instead of solid blocks,
  so their tops don't show inside.
