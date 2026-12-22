# Norra Torggatan 7–9 and Hantverksgatan (w1409627121)

OSM draws a single footprint addressed Norra Torggatan 9. On the street it is three buildings
standing wall to wall. The generated footprint and height are kept: the generated block stays as
the collider, and the three houses are drawn over it.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Norra Torggatan 9, straight on.** Shows:
  - beige render on a dark plinth;
  - shop windows up a few steps under blue awnings;
  - doors with steps and iron rails;
  - the iron balcony, and the green standing-seam mansard with box dormers.
- **Norra Torggatan / Norra Esplanaden corner.** Shows the corner tower over the entrance, rising
  above the mansard, with a green copper bell cap and a finial.
- **Norra Torggatan 7 at the Hantverksgatan corner.** Shows:
  - the green-rendered house with its copper mansard and dormers;
  - the cut corner with an oriel;
  - the dark stone-panelled shop under a flat steel-and-glass canopy that runs round the corner.
- **Hantverksgatan 2.** Shows the wooden house: dark green vertical boards over a granite rubble
  ground floor, white trim, and red-brown sashes.

## Modelled

- **C, No. 9:**
  - shops, steps, rails, blue awnings and the iron balcony;
  - windows with sills, a cornice and the storey band;
  - the mansard with seams (the shared `mansardFace`) and box dormers (`boxDormer`);
  - the tower, with its bell built from `frustum`s, and the yard-side walls.
- **B, No. 7:**
  - the shopfront (the shared `shopfront`) and the canopy on posts;
  - windows, the oriel over the corner, and the copper mansard with dormers.
- **A, the wooden house:**
  - board walls on granite, with lighter and darker stones;
  - white trim, red sashes, a door, and the gable roof with a chimney.

## Known gaps / guesses

- The yard sides were not seen. Their windows are guesses, and so is the wooden house's yard side: a low granite part in two
  steps, as the footprint has it, under boards with windows.
- B's north side and the narrow strip that joins it to A are plain.
- There are no shop names: the shops on Norra Torggatan 9 have only small signs in their windows,
  which aren't modelled.
- The bell cap is drawn with square frustums. The real one is a smooth ogee shape.
