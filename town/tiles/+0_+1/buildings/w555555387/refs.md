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

## Known gaps

- The generated height (9.5 m, 3 levels) is too low for the Swedbank block. It has a ground floor
  and three gallery floors under a steep roof, so its eave is modelled at about 12.3 m. For the
  pipeline: the north end should be about 4 levels.
- The yard side and the hall's west wall are only seen from a distance. Their windows are guesses.
- The Lindex window displays, the Blackbird terrace furniture and the bike racks are not modelled.
