# Diö ishall (OSM w368690259)

Per-Inge Ohlssons isgata 4, Diö. The village's ice rink, home of Diö GoIF's hockey teams.

## Sources
- OSM: way 368690259 (`name=Diö ishall`), the footprint (67.5 × 38 m) is the generated one, kept.
- Elite Prospects, arena 276 "Diö Ishall": built 1979, room for 800 (https://www.eliteprospects.com/arena/276/dio-ishall).
- Swehockey's club listing: the address Per-Inge Ohlsson Isgatan 4, 343 71 Diö.
- Google Street View, looked at only, through the browser: nothing was downloaded, traced or committed (AGENTS.md §5).
  From Store Backegatan 2 (the north-west side, pictures of May 2026), Store Backegatan 4 and Isgatan 4 (the south-west
  gable and the low houses before it), and down Skyttegatan (the north-west side far off).

## Modelled
- Outside, as Street View shows it: horizontal ribbed sheet metal in three bands that follow the ground, black for the
  lowest third of the wall, light grey to three quarters of it, dark green to the eaves (7 m over the floor), with flashings where they meet and dark corners; no windows;
  a nearly flat dark green roof (the ridge 0.8 m over the eaves: from the street the gable's top looks level). The
  ribs are the panels' joints (`Wall.panels`, 0.2 m), so they cost no triangles. The ground falls about 4.2 m across
  the hall (towards the north-west side), so the floor is level with the highest ground (the generated base) and the
  walls and their bands stand taller on the low side.
- Black double doors in the black band of the north-west side.
- Before the south-west gable: a tall black boarded house at the north-west corner (about 6 × 9 m, 5 m high), a small
  grey-green box beside it, and a low white rendered house over the south-east half of the gable (about 9 × 23 m,
  3.3 m high, a low dark roof) with dark-framed windows and the grey door one goes in by; the club's badge on the
  grey band of the gable between them (a plain white plate with a blue middle, not the badge itself).
- The players' way in (the hall layer's door, `../../halls.ts`, and the hockey board in `../../games.json`): a door
  in the south-east side with a ramp down to the ground. Kept where it was, so the game, the room and the board
  are unchanged.
- Inside (`inside.ts`; lit by its rows of lamps, worked out once per vertex, and drawn only within 40 m): a 56 × 26 m rink with 7 m corners (the ice,
  lines, boards and goals are the hockey court's), glass above the boards except along the benches, the players'
  benches with a gate onto the ice from each, five rows of stands along the far side with a rail, wooden panels on
  the walls to 2.4 m, steel trusses every 6 m with rows of lamps under the ceiling, the clock on the west end wall,
  a banner over the stands.
- Collider: the walls (open at the door), the floor, the ramp, the boards and glass (open at the gates), the stands'
  steps, the roof, the three low houses at the gable.

## Guessed
- The south-east side and its door: Street View has no picture of it (the flats on Svanströmsgatan stand before it).
- Where along the north-west side the black doors are, and how many.
- The low houses' sizes and heights, from how they look in Street View; the club's badge is only a plate.
- The inside: no picture of it, so the mats for the skates, the seats with two ways up between them, the panels' joints
  and the shut door to the visitors' entrance are guesses too. The rink's size (a full 60 × 30 m rink does not fit with stands in a 67.5 × 38 m
  hall), the stands' side and size.
- The ramp's fall at the door, `DOOR_DROP` = 0.37 m, and the low houses' ground (`gnd` in `hall.ts`): the terrain
  sampled once from `tile.gen.json`, again on Lantmäteriet's ground (2026-12-15: the floor, the generated base,
  went from 145.86 to 141.62 m, the ice in `games.json` with it). If the terrain changes, sample it again.

## Gaps
- No changing rooms, kiosk, ice machine garage or refrigeration plant inside.
- No signs on the outside: none was seen but the badge.
