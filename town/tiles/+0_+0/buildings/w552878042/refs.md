# Hantverksgatan 7, Konst & hantverk (w552878042)

A one-and-a-half storey wooden house on the west side of Hantverksgatan. It stands between the
yard of the Köpmangatan corner house and the parking lot to the south.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Hantverksgatan 8, looking west.** Shows the street side:
  - grey-green standing boards with dark green corner boards and frieze;
  - the gabled wall dormer with its loft window;
  - the door up the steps;
  - the shop window with its white awning, and the green-framed window to the north;
  - the blade sign at the south corner.
- **Hantverksgatan 8, south end, looking north-north-west, zoomed.** Shows:
  - the south gable with its two shop windows and awnings, the black board between them, the loft
    window and the green band at the eave;
  - the blade sign, which reads "Konst & hantverk / Hantverksgatan 7";
  - the red tile roof and two chimneys.

## Modelled

- **The walls:** follow the footprint (`ringWalls`). Boards, corner boards, sole board and frieze.
- **The street side:** door and steps, the shop window with an `awning`, and the window.
- **The wall dormer:** its own wall with boards, gable and loft window, its cheeks and a
  `gableRoof`.
- **The blade sign:** two-sided, using `Signs`.
- **The south gable:** shop windows and awnings, the board, the band and the loft window.
- **The north and west sides:** plain windows, which are guesses.
- **The roof:** a red tile roof (`gableRoof`) with two chimneys.

## Known gaps / guesses

- The pictures on the black board on the south gable are not legible, so it is left plain.
- The OSM data says the house is flat-roofed and 3.5 m high. The photos show a pitched tile roof,
  which is what is modelled here. That should be fixed in the pipeline (roof:shape=gabled).
- The north and west sides were seen only at an angle or not at all.
