# Coop, Norra Esplanaden 7 (w552162737)

A one-storey supermarket block between Norra Esplanaden and Hantverksgatan. It has three shops:
Coop, Formhult and the Longview restaurant.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Norra Esplanaden at No. 7, looking west.** Shows the front:
  - white render, a white fascia band, and a tall ribbed white metal parapet with a green stripe at
    its foot;
  - Coop's dark poster windows ("Här finns nygräddat bröd varje dag", "Öppet 7–22");
  - Formhult's glazing, with its black square "form hult" sign.
- **Norra Esplanaden at No. 9, looking south-west.** Shows the north end: the Longview restaurant
  with "restaurant · bar · take away" on the band, a black-fenced terrace with parasols, and the
  green "coop" letters on the parapet.
- **Norra Esplanaden at No. 6, looking north.** Shows the south end, with the Coop entrance and
  letters.
- **Hantverksgatan, five spots along the west side** (2026-12-22, May 2026 imagery). Shows the back,
  north to south:
  - ribbed light grey metal by the loading end, with rub rails, a dark brown loading door about 3 m
    wide over a low ledge, a yellow LASTZON sign, and a narrow plain grey door by the north corner;
  - white painted brick with the metal above it, glass blocks at the ground, a downpipe, a small
    vent, two boxes and a round no-parking sign;
  - white painted brick all the way up, with two louvred vents, the green letters, "Öppet …" in pale
    letters and two framed boards about 4 x 2.5 m.
- **Hantverksgatan, looking east over the car park** (same day and imagery). Shows the south side:
  - white brick for the first 2 m, then ribbed metal;
  - a lean-to along the wall: white fascia, green edge, grey posts, a waist-high ribbed front with
    four posters, open above, its first bay open with a dark wheelie bin in it;
  - the entrance in the short slanted wall just past it, turned towards Hantverksgatan: double glazed
    doors with glass beside them in pale frames, a white canopy with a green edge, the letters on top;
  - two white flagpoles with Coop flags, one by the lean-to and one some 13 m further south.

## Modelled

- **Walls:** follow the footprint (`ringWalls`, after `footprintUV` merges collinear corners).
- **Parapet:** ribbed, built with `mansardFace`, with the green stripe at its foot.
- **Roof:** flat, inside the parapet, with roof units.
- **Shopfronts** (`shopfront`): the posters, the signs, the "coop" letters, and Longview's terrace
  fence and parasols.
- **The back** (`back.ts`) and **the side towards the car park** (`carpark.ts`), as listed above, in
  `CladWall`s that go straight up, without the shop fronts' parapet.
- **The collider:** the generated block with the lean-to and the flagpoles.

## Known gaps / guesses

- The posters and boards are plain colour fields, not the real pictures.
- Metres were judged by eye from the street. The outline (OSM) decides where the slanted entrance wall
  is; the lean-to is 2.6 m deep to stay clear of it, though it looked deeper (about 4 m).
- The flags' look (green with white letters) and the "7–22" after "Öppet" on the back (taken from the
  front) are guesses.
- **Not seen, an owner photo would settle it:** the north wall up close (one pale door and a row of
  small windows were seen from the corner, not drawn), the south wall's eastern 17 m, the entrance
  straight on, the small text on the signs, what the lean-to is used for, and the roof.
- The yellow containers right of the entrance were seen at a distance and are not drawn.
- The terrace fence is a plain black panel. The real one has vertical boards.
