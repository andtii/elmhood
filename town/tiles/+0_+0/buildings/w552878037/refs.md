# Drottninggatan 6–8 (w552878037)

OSM draws one footprint along Drottninggatan, facing the railway. On the street it is three
houses. The generated footprint is kept, and the generated block stays as the collider.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Drottninggatan 8, looking east.** Shows the newer infill house: beige render, white windows,
  two tall glazed bays with round grey caps rising through the eave, and a grey tiled gable roof.
- **Drottninggatan 6, looking east and north-east.** Shows the old house:
  - grey-cream render, a band between the floors and pilaster strips;
  - round-headed upper windows;
  - the pediment with an oculus, over a round-arched door with two stone posts;
  - a hipped grey roof with oeil-de-boeuf dormers and chimneys.
- **Örtengrens gränd, looking north-east.** Shows the three-storey block of flats at the south end:
  beige render, balconies and a grey metal roof.

## Modelled

- **The walls:** follow the footprint (`ringWalls`), each run coloured and sized for its house.
- **N, the infill:** windows, two doors, the glazed bays with half-barrel caps, the gable roofs of
  the front range and the east wing, and a chimney.
- **M, the old house:**
  - the band, pilasters, and windows (round-headed above, with the new `archWindow` and
    `wallFan`);
  - the door with its arch, steps and posts;
  - the pediment with its cornice, oculus and small roof;
  - the hipped roof, oeil-de-boeuf dormers and chimneys.
- **S, the flats:** windows on three floors, balconies with railings, a door, and hipped metal
  roofs.

## Known gaps / guesses

- The yard sides (east) were not seen. Their windows are guesses.
- The balcony fronts on the flats are drawn as lattice. The real ones are plain bars.
- The N wing's roof meets the front range's roof without a proper valley.
- N's taller neighbour M shows no end wall above N's roof.
