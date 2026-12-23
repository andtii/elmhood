# Tile -8_+1: references

## OakValley bowling (`tile.tsx`, `oakvalley.ts`, `halls.ts`, `games.json`)

**Made up.** There is no bowling hall here in real life. The owner asked for an imaginary hall, "OakValley bowling",
near Norra Ringvägen, with parking and a bike rack and no outdoor terrace.

- Asked-for place: x −2180, z 259 (tile -9_+1). That tile lies outside the built grid, so the hall stands on the nearest
  free ground in this tile, x −1989…−1916, z −334…−288, by the road from Hallandsvägen up to the Norra Ringvägen roundabout.
- Inspiration: Google image results for a modern bowling hall (a hall in Åhus), **looked at only**. Nothing was downloaded,
  traced or committed, and no name, logo or colour scheme of a real hall is used.
- Everything is guessed: the building's size (38 × 26 m, 6 m high), the 8 lanes (19.6 m from the foul line, 1.73 m wide incl. gutters),
  the ball rack by the door with the yellow path and "VÄLJ KLOT HÄR", the counter (KASSA · SKOR), the sofas, the lights and colours.
- Outside: parking with bays (two blue disabled bays), a driveway to the road, tall lamps, bike hoops by the door, a bench, a bin,
  flower barrels, name signs on the facade and a road pylon.
- Known gaps: no toilets, kitchen or staff rooms; the generated block's garden is not there (no building here in OSM).
- The inside (`inside.ts`, `furnish.ts`), made up too: a blue carpet with sparks in it, blue walls over wooden panelling, a sofa for every two
  lanes, low walls beside them, shoes on their shelves, a lounge under orange lamps. Its light is worked out from the hall's own lamps: the strips
  in the ceiling, the pink and blue neon along the walls. One can sit on the sofas, chairs and stools. It is drawn only to those inside and to
  whoever stands before the glass front (`hall/room.ts`); else dark panes stand behind the glass.
- `clearings.ts` keeps the field's tall grass out of the hall.
- Known gap inside: the lanes themselves (the game's, `apps/client/src/bowling/`) are lit by the sky, so by day they are greyer than the hall.
