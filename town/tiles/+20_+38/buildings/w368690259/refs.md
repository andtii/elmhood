# Diö ishall (OSM w368690259)

Per-Inge Ohlssons isgata 4, Diö. The village's ice rink, home of Diö GoIF's hockey teams.

## Sources
- OSM: way 368690259 (`name=Diö ishall`), the footprint (67.5 × 38 m) is the generated one, kept.
- Elite Prospects, arena 276 "Diö Ishall": built 1979, room for 800 (https://www.eliteprospects.com/arena/276/dio-ishall).
- Swehockey's club listing: the address Per-Inge Ohlsson Isgatan 4, 343 71 Diö.
- No photos used: none could be fetched from here (no Mapillary, no Street View).

## Modelled
- Outside: dark red ribbed sheet metal on a concrete plinth, white corners and eave boards, a band of high windows on both long sides, a low-pitched dark grey sheet roof with the ridge along the hall. The ground falls about 5 m across the hall (towards the north-west side), so the floor is level with the highest ground (the generated base) and the plinth stands tall on the low side.
- The way in: a glazed double door under a white canopy in the high long side, with "DIÖ ISHALL" over it, a ramp down to the ground. The sliding leaves are the hall layer's (`../../halls.ts`).
- Inside (drawn unlit, as under the hall's lamps, and only within 160 m): a 56 × 26 m rink with 7 m corners, white boards with a yellow kick plate, glass above them except along the benches, red centre line, blue lines, goal lines, the centre circle, four end face-off circles and the spots, two goals with nets and creases. The players' benches behind the boards on the door's side, with a gate onto the ice from each. Five rows of stands along the far side with a rail. Wooden panels on the walls to 2.4 m, steel trusses every 6 m with rows of lamps, the clock on the west end wall, a banner over the stands.
- Collider: the walls (open at the door), the floor, the ramp, the boards and glass (open at the gates), the stands' steps, the roof.

## Guessed
- Everything about the look: the colours, the roof's pitch (eaves 7 m, ridge 10.2 m), the windows, where the door is, the rink's size (a full 60 × 30 m rink does not fit with stands in a 67.5 × 38 m hall), the stands' side and size.
- The real hall's entrance, its colours and whether it has a window band should be checked against photos.
  Street View could not be opened from where it was built, so the outside still waits for a photo job (AGENTS.md section 34).
- The ramp's fall at the door, `DOOR_DROP` = 0.27 m: the terrain 1.5 m out (145.59) against the floor (145.86), measured once from `tile.gen.json`. If the terrain changes, measure it again.

## Gaps
- No changing rooms, kiosk, ice machine garage or refrigeration plant.
- The hockey game itself comes with the court engine (core lane), and its board with this tile's `games.json`.
