# Rödhakestigen, Blåmesstigen and Sparvgatan, Klöxhult

Every house of the three streets in this tile has a line in `looks.ts`, with its windows and doors (`openings`) and its
garden (`garden`) as they were seen. Their outlines are OpenStreetMap's; how high the walls and the ridge are and the roof's
shape are measured from Lantmäteriet's laser data (`heightSource` `laser`, `docs/design/lm-houses.md`), the height of the eaves
as seen (`eaves`).

## Sources

- Google Street View, looked at only: nothing downloaded, traced or committed. **All three streets May 2026.**
- The laser got nothing from the roofs of …977, 979, 982 and 6005: their height is by the look of them.
- Sizes were judged by eye against doors and storeys: a tenth off either way on the walls, a fifth in the gardens.

## Seen

- **Sparvgatan**: on the north side wooden houses of one kind with lying boards, white, blue and red, each with a garage in a
  wing; on the south side the same kind in red with gates of dark boards, and brick houses. Low hedges, a rail fence, open lawns.
- **Rödhakestigen**: low brick houses under black roofs in the north, three of them hipped with the garage in the front wall;
  then houses with the gable to the street, white or yellow brick below and boards above, the door in the long side and a flat
  carport or garage beside it. Along the street low walls of block and stone, rail fences, clipped hedges.
- **Blåmesstigen**: brick in white, grey, red and brown with boards in the gables, nearly every house with a flat garage of its
  own beside it; …995 is a red-brown timber house with a balcony in the gable, …996 has a wide dormer, …6001 and 6003 have
  boards over the brick from the sills up.

## Guessed

- Exactly where the bins stand: nine pairs are up to 3 m from where they were seen, to keep clear of drives, paths and doors.
- The front doors of …6025 and 6030 on Rödhakestigen, of which only a glimpse was seen.
- The far sides, which can't be seen from the street, and what stands behind the houses.

## Where the laser's figure isn't followed

Looked at in the laser's own points, a cut across each roof:

- w1349806017: the laser's figure for the ridge is 8.1 m over the floor, its points lie on one of 7.2 m: `roofHeight` 4.7.
- w1349806038, the garage: 5.6 m by the laser's figure, 5.0 m in its points: `roofHeight` 3.1.

w1349805998's main roof lies over the west part, the whole depth of the house, as in life: the measuring sees that by itself now (`main`).

## Known gaps

- Solar panels (…980, 984, 986, 6013, 6020, 6022, 6034, 6039): the slope as seen; on …980 and …986 their length too, elsewhere how many by eye.
  …6020 has three fields of 3 x 2, each where it was seen (May 2026); …6013's on the garden side were only glimpsed.
- The carports' walls of boards as seen; whether …6029's back is closed is a guess from …6031 and 6033. …6018 has boards 1.4 m high along the
  street with air over them, and a closed left end: drawn so.
- Not drawn, for want of a word: heat pumps, the panels over the windows of …6030, 6032, 6034 and 6039, window trim in another colour than the corner boards (…988,
  6030's black bargeboards), shutters (…6017), a lean-to (…6016), the bin house and rear carport of …6043.
- …995's balcony lies back in the gable, 5.4 m wide behind a rail of dark brown boards: here a wide window, since a recess can't lie over the eaves. The
  covered terrace under it is drawn, 1.7 m in (its depth is taken from the balcony's; the left half of its wall wasn't seen). …996's garage door stands
  1.5–2 m in, in an open recess: here 1.8. …998's outside stair isn't drawn.
- …6023: the double doors and the carport beside them are a little narrower than seen, to fit the outline. …6025's own garage isn't in the map.
- …6019's garage door was open: its colour is a guess.
- On Blåmesstigen: …989's deck by its east gable, 4.4 m out, is drawn 3.5 m long (its far edge by eye), without its pergola; a deck glimpsed at the house's other end
  isn't. …991's deck and grey screen as seen, but not the narrow strip of deck past its front door; the shed of …6009 keeps its made-up colour; …6010's glazed
  room is drawn as windows.
- …979 has no path to its door: none was seen, the lawn goes up to the steps.
- …6007 looks out on the southern turning circle with the side its door is in: that is the front in its line. The hedge behind it
  has no word.

## The chimneys (from the same views, December 2026)

Each stands where it was seen, in its colour, all in `chimneys` in `looks.ts`; widths are by eye.

- Measured along the front: …980, 984, 986, 982 (only a flue), …6001, 6008 and 6022. By eye ("a third from the left", "near the gable"): …977, 981, 991, 6010, 6013, 6041.
- Seen, but not how far along: …993, 997, 998, 6015, 6024 and 6025. …991's colour wasn't noted: brick here.
- Only flues, one drawn slim where there were several: …987, 988, 6005, 6016 and 6043; …989 has two small brown ones. How far in is a guess.
- …6007 has one near the ridge, its colour and place not noted, and …6003's two weren't noted at all: made up. None was seen on …979 and 996.
