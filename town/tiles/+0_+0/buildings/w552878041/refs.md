# Köpmangatan / Hantverksgatan corner (w552878041)

A three-storey cream rendered house from about 1900. It stands on the south side of Köpmangatan, at
the corner with Hantverksgatan. Coop is across Hantverksgatan, and Thai Palace is across
Köpmangatan (tile +0_+1).

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Köpmangatan 23, looking south-west, wide and zoomed.** Shows the cut-off corner:
  - a glazed door up three steps, and an iron cross on the wall;
  - the two-storey corner bay of three windows on a moulded corbel, with its small gable and date
    panel over the eave;
  - the round-headed café windows either side of the corner;
  - the railed terrace along Köpmangatan.
- **Hantverksgatan 8, looking north-west and west.** Shows the east gable with its arched
  windows, and the yard side with the balcony on posts and the pergola under it.

## Modelled

- **The walls:** the footprint with the north-east corner cut off (2 m), drawn with `ringWalls`;
  render, plinth, the band over the ground floor and the cornice.
- **The corner:** the door, steps and cross, and the proud bay with its corbel, cheeks, windows,
  small gable, date panel and roof.
- **The windows:** round-headed café windows (`archWindow`) and dark-framed two-pane windows
  (`windowWithSill`).
- **Köpmangatan:** the terrace deck with `barRail`.
- **The yard side:** the balcony with its railing and posts, the pergola and doors.
- **The roof:** a gable roof (`gableRoof`) with rendered gable ends and two chimneys.

## Known gaps / guesses

- The café's name in its windows was not legible, so it is left out.
- The date on the corner gable was not legible, so the panel is blank.
- The footprint has a square corner. The cut-off corner is modelled here only, so the collider
  keeps the square corner.
- The yard side was only seen at an angle. Its window rhythm is a guess.
