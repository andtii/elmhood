# Norra Torggatan 3 (w378370302)

A two-storey ochre rendered shop house on the north side of Norra Torggatan. It stands between
the brick house to the west and Hantverksgatan 1 (Café Kagan) to the east.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Norra Torggatan 3, looking north, wide.** Shows the whole front:
  - five openings on the ground floor;
  - six two-pane windows upstairs;
  - two downpipes and the low dark roof.
- **The same place, zoomed north-north-east.** Shows:
  - the Tidsbutiken sign box, with grey script on white;
  - the clock above it, and the two lamps;
  - the awnings.
- **The same place, zoomed north-west.** Shows:
  - the pottery shop's two windows with grey awnings;
  - the recessed entrance with steps and the blue "3" house-number plate.

## Modelled

- **The walls:** follow the footprint (`ringWalls`). Render, plinth and frieze.
- **The shop windows:** four, each with an `awning`.
- **The entrance:** recessed, built with the new kit helper `recess` (back wall, cheeks, ceiling
  and floor), with a door, a side window, steps and the number plate.
- **Tidsbutiken:** the sign box with its lettering (`Signs`), the clock face and hands
  (`wallFan`), and the two lamps.
- **Upstairs:** brown-framed windows (`windowWithSill`) and downpipes.
- **The other sides:** plain windows. These are guesses, as those sides were not seen.
- **The roof:** low and dark, `flatRoof` with a shallow `hipRoof` over the street range.

## Known gaps / guesses

- The flag sign at the entrance ("ÖPPET") and the green balloons are not modelled. They are
  temporary.
- The back and side walls were not seen.
