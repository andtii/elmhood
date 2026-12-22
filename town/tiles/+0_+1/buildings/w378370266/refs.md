# Eriksgatan 13 (w378370266)

A long block of flats on the west side of Eriksgatan, between Pingstkyrkan (north) and the garden of
Köpmangatan 2 (south), opposite Eriksgatan 12–14.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Eriksgatan at No. 12, looking west.** Shows the middle of the street front:
  - white render over a grey plinth with wide basement windows;
  - white two-sash windows with grey sills;
  - downpipes;
  - the dark drive-through passage to the yard, just south of the middle;
  - no doors on the street.
- **Eriksgatan at No. 14, looking south-west.** Shows the north gable: plain render with no windows,
  red-painted barge boards, and a grey sheet-metal roof.
- **Eriksgatan by the Köpmangatan corner, looking north-west.** Shows the whole street front in
  perspective.

## Modelled

- Two storeys of white render on a grey plinth, under a grey sheet-metal gable roof (about 29°) with
  red barge boards on the gables, a white fascia and gutters.
- The street front:
  - window columns about every 3 m;
  - basement windows under each column;
  - four downpipes;
  - the drive-through passage, with sides, a ceiling and a window above it.
- The yard side: the same columns, the passage, and two stair doors with landing windows.
- The north gable is plain. The south gable has windows towards both corners and one in the attic.
- The floor level comes from the pavement in front.

The passage is open: `collider()` leaves it free, so one walks through to the yard.

## Known gaps

- The yard side, and the south gable behind the garden, are not visible from the street. Their
  windows and the stair doors are guesses.
- The exact window spacing is regularised. The real columns vary a little.
