# Kommunhuset, Stortorget 1 (w70161560)

Älmhult's town hall, on the square at Södra Esplanaden.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Södra Esplanaden, straight on at the square front.** Shows:
  - eleven window bays on three storeys of ochre brick over a granite plinth;
  - larger three-light windows on the ground floor;
  - black diamond-lattice railings at the top-floor windows;
  - the light stone portal over the middle three bays: two glazed doors, a glazed panel between
    them, and "KOMMUNHUS" on the lintel;
  - wide granite steps, and a ramp with black railings to the north;
  - a hipped dark roof with a copper-green eave band, three chimneys and a roof light;
  - four flagpoles: Swedish flags by the corners, white municipal flags outside them.
- **Södra Esplanaden × Södra Parkgatan, looking north-east, and zoomed in.** Shows the same front at
  an angle, the south gable with the outdoor spiral steel stair to a top-floor door, and the
  downpipes.
- **Södra Parkgatan, looking north.** Shows the south side:
  - the glazed link in dark teal glass, with a rounded glass stair tower;
  - the east block's two brick storeys of closely set windows, three round windows low near its
    east end, and the dark grey mansard storey with a band of windows and small dormers.
- **Norra Parkgatan and the park, looking south-west.** Shows the east block from the park and the
  north side.

The lobby, from photos on the web (December 2026), only looked at, nothing downloaded or committed:

- **Älmhults kommun, the servicecenter's page:** the curved dark grey counter with a lower part to
  sit at, grey floor, white walls, a panelled ceiling with round downlights, square white columns.
- **Smålänningen, "Vägen in till kommunen har blivit enklare":** the same counter from the side,
  grey tub chairs and a round table, plants in white pots.

## The lobby, Idéverkstan, open to walk into

- Behind the portal: five of the front's bays, 16.5 x 9.4 m, 3 m high. The numbers are in `hall.ts`
  (shared by the drawing, the collider and `../../halls.ts`), the room in `lobby.ts`.
- **Idéväggen**, the wall of sticky notes, is on its north wall. It keeps the id it had in the
  station's waiting hall (`vanthallen`), so every note came along. The notes and the sliding doors
  are drawn by the client's hall layer (AGENTS.md section 18).
- The light is its lamps' own, worked out once per vertex with shade in the corners and under what stands there
  (`room.ts`, shared with Historiken): the sky's would come through the walls. By day it is paler and brighter for the
  windows. In the dark its windows shine on the steps as they are.
- The doors are not recorded as the shop doors are (`Wall.door`): they are the hall layer's. They
  are always open to players, whatever kommunhuset's opening hours say.
- **Seen in the photos:** the counter's shape and colours, floor, walls, ceiling, columns, chairs.
  **Guessed:** the room's depth and height, where the columns stand, what is on the other side of
  the counter, the floor's tiles and their joints, the boards round windows and doors, the radiators. **The game's own:** the idea wall, the name on the rear wall, the mat, the sign in
  the glass panel.
- The steps have a landing in front of the doors, so the ramp leads to them; how deep it is, is
  guessed. Steps, ramp and railings are solid (`collider` in `building.tsx`).

## Historiken, beside the lobby

- The game's own room, not the real house's: what is behind the front's three southern bays and the
  south gable on the ground floor was not seen, so it is guessed, and given to Historiken. The house
  keeps its shape: the room sits inside the west wing, 9.3 x 9.4 m, as deep and high as the lobby.
- The way in is a pair of glass doors (the client's) in the lobby's south wall, near the rear wall,
  with the name over them. The front's bays 8 to 10 and the gable's two ground-floor windows open on
  it, as bays 3 and 7 do on the lobby.
- The numbers are in `hall.ts`, the room in `historiken.ts` (its shell and light in `room.ts`), what is solid of it in `collider` (`building.tsx`). The timeline wall along the
  partition and the rear wall, and the kiosk in the middle, are the client's (AGENTS.md section 41):
  `halls.ts` says where.

## Modelled

- **West wing:**
  - walls and plinth, with basement windows;
  - the windows of all three storeys, with sills, and the lattice railings;
  - the entrance portal, its doors and the lettering, the steps and the ramp with railings;
  - the gables' windows, and the spiral stair with its platform;
  - the hipped roof with copper gutters, chimneys and the roof light.
- **The glazed link:** curtain walls with mullions and floor bands, its door, and the rounded glass
  stair tower.
- **East block:**
  - the brick storeys and their windows, and the round windows;
  - the mansard: a dark apron, the set-back storey with its window band, a low hipped top and
    small dormers;
  - the back door with steps.
- **Flagpoles (in `../../props.ts`, drawn by `tile.tsx`):** two Swedish flags and two white
  municipal flags.

## Known gaps

- The glass is drawn opaque (dark teal), in the shared building material, but for the lobby's.
- The north side of the west wing and the courtyard faces were not seen up close. Their windows
  follow the front's rhythm.
- The municipal flags are plain white: the emblem is not drawn.
- The brick has no texture, only colour.

The boards besides Idéväggen (Planeras, Byggs nu, Nytt) and the table with the town on it are the
game's, not the real lobby's: the client draws them where `halls.ts` says (AGENTS.md section 41).
