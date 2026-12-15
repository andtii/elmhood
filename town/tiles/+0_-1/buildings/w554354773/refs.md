# Rikets sal, Knutsgatan 12 (w554354773)

## References

- Google Street View, May 2026, looked at only (nothing was downloaded, traced or committed,
  AGENTS.md §5):
  - from Knutsgatan in front of the street side (the windows, the panels under them, the plinth and
    the cross gable showing over the ridge);
  - from Knutsgatan by the viaduct, looking south-west (the north gable, the terrace, its wall, the
    trees, the drive into the car park).
- Google's aerial picture, looked at only: the roofs (the hall's gable along the street, the wing's
  cross gable), the terrace's outline, the asphalt and the car park.
- A Street View screenshot the project owner shared earlier (the first version of this building).
- OSM: way 554354773 (`building=church`, name "Rikets sal"). Its L-shaped footprint is used as is.
  The address is not in OSM; Google's map puts Knutsgatan 12 on this building.

## Modelled

- The hall along Knutsgatan: 12 m wide, its ridge along the street, a low-pitch roof (about 18°)
  of dark grey concrete tiles.
- The meeting room (the wing, on the parking side) under a cross gable (about 22°), its ridge
  across the street. It runs from the wing's west gable to the hall's ridge and stands about 0.8 m
  over it. From the street you see the top of its east gable, as in Street View. The valleys
  between the two roofs are where the roofs meet.
- Walls:
  - A dark blue-grey plinth, then red-brown brick up to about 2.6 m.
  - A band of dark grey vertical boards under the eaves, and in the gables.
- The street side has seven wide white two-light windows, about 1.2 × 1.1 m, every 3.1 m along the
  whole wall. Each sits over a panel of grey horizontal boards down to the plinth, as in
  Street View. A small light plate for the house number is at the south end.
- A plain blue sign on the north gable, with white stripes for lettering. The real sign's text and
  logo are left out on purpose.
- The yard (in the tile, `../../riketssal.ts`):
  - A paved terrace in front of the north gable on a concrete retaining wall.
  - Three young lindens in beds along the gable, as in Street View.
  - Steps with handrails down to the car park on the terrace's west side.
  - Asphalt from the car park's drive round the terrace to the wing. The drive in off Knutsgatan by
    the viaduct, the two rows of bays and the P sign are the pipeline's (OSM).

## Guessed

- The west side (to the car park) and the south side:
  - their windows, in the street side's style;
  - the glazed double door with a canopy and steps on the wing's west gable.
- The species of the terrace trees, and the shape of the steps. Street View shows a handrail going
  down on the west side of the terrace, but not the steps themselves.
- Heights:
  - About 3.4 m to the eave, about 5.3 m to the hall's ridge and about 6.1 m to the cross gable's
    ridge.
  - The generated height of 9 m is the pipeline's default for `church` (`heightSource: default`).

## Known gaps

- **The ground**: in the game Knutsgatan climbs about 2.5 m along the building, from the viaduct
  southwards. In Street View the street side's plinth is about the same height all along, and the
  terrace's wall stands less than a metre over the drive.
  - So the terrace (0.45 m under the building's base) stands on a wall of about 1.5 m in the game.
  - At its north-east corner the wall stands over the pavement, where in life the two are nearly
    level.
  - The fix belongs to the ground model (core), not here. It is in the claim's notes.
- The lamp post and the parking sign on the corner by the street are not modelled (the street's
  lamps are the pipeline's).
