# Norra Esplanaden 13 (w555555387)

This is the long block on the west side of Norra Esplanaden, from the Köpmangatan corner (Lindex)
to the Blackbird corner. OSM draws it as one footprint, about 93 × 38 m. On the street it has four
parts: Lindex, the red brick middle (montico, Olofssons kläder), the Swedbank gallery block, and a
single-storey hall behind them towards the station car park.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Norra Esplanaden × Köpmangatan (12 Norra Esplanaden), looking north-west and west.** Shows:
  - the single-storey Lindex corner shop, with its grey fascia and the red LINDEX sign;
  - the three-storey block behind it: light ribbed cladding, two floors of ribbon windows and a low
    gable with vertical boards facing Köpmangatan.
- **Norra Esplanaden at No. 11, looking north-west.** Shows:
  - the Lindex block's street front, with large windows on a brick plinth;
  - the start of the red brick part.
- **Norra Esplanaden opposite Olofssons, looking west and north-west.** Shows:
  - the red brick part: three storeys, white windows, French balconies with white panels, the
    montico shopfront, and Olofssons kläder under red awnings with a blue sign;
  - the Swedbank block: an arcade with cash machines, a passage to the yard, three floors of white
    gallery bands and slim columns.
- **Norra Esplanaden at the Blackbird corner, looking south-west.** Shows the north end:
  - a plain dark brown brick gable under a steep roof, with the BLACKBIRD sign;
  - a terrace fence in front;
  - the lower brick wing of the hall to the west.
- **Hantverksgatan by the station car park, looking east.** Shows the back:
  - a long single-storey hall, with a red brick base, high windows and light cladding above;
  - the brick part and its dark roof behind.
- **Google Maps satellite view.** Shows the roofs: a flat light roof over the hall, the dark pitched
  roofs of the street range, and the courtyard notch behind the passage.

## Modelled

**Lindex**
- The single-storey corner shop: shop glazing on a brick plinth round the slanted Köpmangatan
  corner, a grey fascia, and LINDEX signs on both streets.
- The three-storey block:
  - shop windows between brick piers;
  - two floors of ribbon windows with dark bands;
  - vertical ribs on the cladding;
  - the boarded south gable;
  - a low dark roof.

**Red brick middle**
- Three storeys.
- Ground floor: shop glazing, a stair door, the montico sign, the OLOFSSONS KLÄDER sign over two red
  awnings, and the LINDEX name on the glass.
- Upper floors: white two-sash windows and French balconies with white panels.
- A low dark roof.

**Swedbank gallery block**
- The arcade:
  - a dark brick back wall with shop glazing and doors;
  - two cash machines under the Swedbank sign;
  - the passage to the yard.
- Columns on the street line.
- Three gallery floors, each with a slab, a white parapet band with joints, and a metal cap. Behind
  them, a light wall with doors and windows.
- A steep roof, and a dark brick north gable with the BLACKBIRD sign.
- A terrace fence.

**Hall**
- A single storey all round the rest of the footprint: a red brick base with high windows, light
  cladding, and a flat roof.

Floor levels come from the ground in front of each part.

**Signs** are text textures from `../../signs.ts`.

## Inside Blackbird (2026-12-13)

The room behind the door at Norra Esplanaden 13 (`pub.ts`: its measures, `pub-inside.ts`, `pub-art.ts`).
There is little to go by: the place has no site of its own with pictures of the room. Only looked at,
nothing downloaded or committed.

**Known**
- "Burgare, bärs och rock n' roll": a burger bar with a rock theme, in what used to be Café Olé, since about
  2020. Open Tuesday to Thursday 16-22, Friday and Saturday 16-00.
- Seen faintly through the window and in small pictures: the bar across the far end in purple light, a
  low ceiling of square tiles, bar stools, tables along both sides, and a large board painted in many
  colours with a black bird, guitars and flowers.
- There is a pool table (told by somebody who knows the place, not seen).

**Guessed** (all of it plain numbers in `pub.ts`)
- The room's size (13.0 × 11.0 m), its height (2.86 m), and that the floor is a step above the arcade's.
- Where the pool table stands (by the south wall) and its size (7 feet, 2.2 × 1.25 m).
- Where the booths, the small tables, the board and the shelf by the pool table are, and how many.
- The dark wooden floor, the red seats, brick on the north wall and dark paint on the others.
- The door's and the window's exact places in the arcade wall.
- Behind the two doors in the back wall (kitchen, toilets) there is nothing.

The painted board, the posters and the menu are drawn for the game: they show the same kind of things,
but are not copies. The blackboard names no real dish or price.

## Known gaps

- The generated height (9.5 m, 3 levels) is too low for the Swedbank block. It has a ground floor
  and three gallery floors under a steep roof, so its eave is modelled at about 12.3 m. For the
  pipeline: the north end should be about 4 levels.
- The yard side and the hall's west wall are only seen from a distance. Their windows are guesses.
- The Lindex window displays, the Blackbird terrace furniture and the bike racks are not modelled.
