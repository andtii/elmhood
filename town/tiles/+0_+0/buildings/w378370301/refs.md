# Hantverksgatan 1 (w378370301)

A three-storey L on the corner of Norra Torggatan and Hantverksgatan. Café Kagan is on the corner
and an Outlet shop is on Norra Torggatan.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Hantverksgatan 2, looking north-west.** Shows the corner:
  - ochre render over a grey concrete ground floor, with dark green window frames;
  - the long corrugated canopy and Café Kagan's beige awning;
  - zoomed in, the "Café KAGAN" boards in the windows.
- **Hantverksgatan 4, looking south-west.** Shows the Hantverksgatan side and the north gable with
  its oval window, under a low metal roof with dark eaves.
- **Norra Torggatan 4, looking north-north-east.** Shows the Norra Torggatan front:
  - the Outlet shop under two grey awnings;
  - the entrance up steps;
  - the café's fenced terrace;
  - iron balconies on the upper floors.

## Modelled

- **The walls:** follow the footprint (`ringWalls`): concrete ground floor, ochre above, green-framed
  windows with sills.
- **Shops:** the shopfronts, the Outlet awnings and signs, and the café awning and boards, using the
  new `awning` helper.
- **The canopy:** corrugated, along both streets (the new `canopy` helper).
- **Norra Torggatan:** the entrance and steps, the terrace fence and seats, and the iron balconies.
- **Hantverksgatan:** the shop door and the stair door.
- **The roof:** low metal, gabled over the Hantverksgatan wing and hipped over the Norra Torggatan
  wing, with the oval gable window.

## Known gaps / guesses

- The north and west sides face the yard and the neighbour, and were only seen from far away.
- The roof shape at the corner is a guess. It looks hipped from the street.
