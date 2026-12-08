# Rikets sal, Knutsgatan 12 (w554354773)

## References

- A Street View view of Knutsgatan looking south from the railway viaduct, with the north gable and
  the street side of the hall. The project owner shared it as a screenshot in the chat. It was only
  looked at: nothing was downloaded, traced or committed (AGENTS.md §5).
- OSM: way 554354773 (`building=church`, name "Rikets sal"). Its L-shaped footprint is used as is.

## Modelled

- A long, low single-storey hall with its ridge along Knutsgatan.
  - The main hall is 12 m wide.
  - A lower wing (7 m) on the parking side sits under its own parallel gable roof (the L in the
    footprint).
- Walls:
  - A dark blue-grey plinth, with dark red-brown brick on top up to about 2.6 m.
  - Dark grey vertical boards above that, and in the gables, with a flashing strip over the brick.
- A low-pitch roof of about 18° in dark grey, with barge boards, gutters and downpipes.
- On the street side, a row of nine tall narrow white windows, each in a strip of boards, along the
  southern two thirds. The north end is plain brick, as in the reference.
- A plain blue sign on the north gable, with white stripes for lettering. The real sign's text and
  logo are left out on purpose.

## Guessed (not visible in the reference)

- The wing's roof shape. It could also be a lean-to or a cross gable.
- The west (parking) side and the south side: the windows, plus the glazed double door with a
  canopy and steps on the wing.
- Heights. The real wall height is about 3.4 m to the eave and about 5.3 m to the ridge. The
  generated height of 9 m is the pipeline's default for `church` (`heightSource: default`).

## Not modelled

- The concrete retaining wall and terrace with small trees in front of the north gable.
- The parking sign and the street lamp. These would go in `tile.tsx`.
