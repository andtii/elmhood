# Holmbergs Hörna, Norra Esplanaden 2 / Norra Parkgatan (w552878049)

A three-storey brown brick block of shops and flats on the corner opposite Kommunhuset. OSM gives
no address.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Norra Esplanaden at No. 2, looking east.** Shows the square side:
  - shops behind dark-framed glazing, with brown wooden lattice panels between the bays;
  - the black fascia band with the shop names;
  - windows, and two stacks of open balconies with white sides and grey lattice fronts;
  - the flat roof with its thin dark eave.
- **Norra Parkgatan at No. 1, looking north-east at the corner.** Shows:
  - the cut-off corner, with JEANSBOLAGET on the fascia;
  - the sign stack: a red LED temperature display, the black "h / Holmbergs Hörna" panel, a
    SCORETT panel and two poster frames;
  - the Norra Parkgatan side, with white-framed glazed balconies stacked over the shops and
    SCORETT / h:mode on its fascia.

## Modelled

- **Walls:** follow the generated footprint, with the cut-off corner as its own wall.
- **Shopfronts** (the shared `shopfront` in `../../kit.ts`): glazed bays, doors, lattice pilasters
  and the fascia box, with the shop names as text signs.
- **The corner's sign stack:** panels and text signs.
- **Upper floors:** windows with sills, the open balconies with lattice fronts, and the glazed
  balconies.
- **The back and north sides:** plain windows, and a back door.
- **The roof:** flat (the shared `flatRoof`), with vents.

## Known gaps

- The glazed balconies' glass is opaque, and their side panels are drawn solid.
- The back faces a car park and was only seen from far away. Its windows are guesses.
- The temperature display is fixed at 11°, as in the photo.
- The posters in the frames are plain colour fields.
