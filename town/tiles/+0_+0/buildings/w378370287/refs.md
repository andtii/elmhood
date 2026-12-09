# The long wooden house on S:a Torggatan (w378370287)

A two-storey dark grey wooden house on the south side of S:a Torggatan, facing the square. The
gabled wooden house at its east end is w378370289.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **S:a Torggatan 3, looking south-south-west.** Shows the whole front:
  - the dark grey boards with white trim and the band between the floors;
  - the café's poster windows and round sign;
  - the centre double door up steps, under the iron balcony;
  - the plain windows, and the second door at the west end;
  - the wide triple window upstairs at the west end;
  - the black roof and two chimneys.
- **The same place, looking south-east.** Shows the east part and the neighbouring gabled house.

## Modelled

- **The walls:** follow the footprint (`ringWalls`). Boards, white corner boards, the floor band
  and the frieze.
- **The ground floor:** the café windows with their posters and round sign (`wallFan`), the doors
  with their `steps`, and the windows (`windowWithSill`).
- **The balcony:** its slab, `barRail` and door.
- **The west end:** the gable with its windows.
- **The back:** windows, which are guesses.
- **The roof:** `gableRoof`, with two chimneys.

## Known gaps / guesses

- The café is Harabas: its name was read from a zoomed view, and is drawn on the round sign and the
  window. The A-board and the window posters are left plain.
- The flower boxes and benches on the pavement are not modelled. They are street furniture for
  `tile.tsx`.
- The back was not seen.
