# Le Cèdre, Eriksgatan 6 (w552162735)

A two-storey red brick house from around 1900 on the east side of Eriksgatan. It is now the
restaurant Le Cèdre.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Eriksgatan 6, looking east.** Shows the front:
  - the projecting middle bay, rising above the eave into a curved, scalloped gable with a date
    panel;
  - the round-headed ground-floor windows and door with green frames, under brick arches;
  - square upper windows with brick lintels, a pair in the bay;
  - the canopy over the door;
  - the corbelled cornice and the small round-headed window at the south corner;
  - the raised terrace with steps and black railings.
- **Eriksgatan 7, looking south-south-east.** Shows the long, plain north side with a few windows,
  the low pitched dark roof and a chimney.
- **Eriksgatan 4, looking north.** Shows the corner from the south.

## Modelled

- **The walls:** follow the L footprint (`ringWalls`), with the plinth, storey band and corbelled
  cornice.
- **Windows:** round-headed (`archWindow`, with brick arches from `wallFan`) and square, with stone
  sills and brick lintels.
- **The middle bay:** its own wall, with the door and fanlight, canopy and windows; the scalloped
  gable with its coping, date panel and end piers.
- **The terrace:** with steps, railings (the new `barRail`) and handrails.
- **The north side:** windows.
- **Roofs:** low gables over both wings, the gable ends and the chimney.

## Known gaps / guesses

- The date on the gable panel was not legible, so the panel is blank.
- The yard sides (south and east) were not seen. Their windows are guesses.
- The terrace furniture and the "LUNCH" board are not modelled. They are street furniture for
  `tile.tsx`.
