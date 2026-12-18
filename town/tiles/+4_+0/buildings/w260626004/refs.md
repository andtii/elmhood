# Haganässkolan, Källargatan 38A (OSM w260626004)

## Sources

- OSM: the outline, which takes in the school, the blue sports hall and Haganäsbadet (the swimming hall).
- Google Street View, May 2026, looked at only, through the browser: nothing was downloaded, traced or committed (AGENTS.md §5). Sizes and heights are judged by eye against the OSM plan.
  - From the west: the long front, the porch, the sign, the blue hall's north and west sides.
  - From the south-east: the swimming hall, the brick wall with its figure, the round gable, the glass front, the white corner.

## Modelled

The wings in white brick, windows between wooden posts, a white ledge and brown shingles; the west wing in two storeys with its cellar windows, walk and raised dark roof; the gabled part with the sign and its porch (you can walk up onto it); the sports hall with its yellow band and red blocks, spiral stair and stone beds; Haganäsbadet; the round gable with its window and vaulted roof; the glass front. It has its own collider.

`../../school.ts` holds what the school's buildings share.

## Guessed

- The north and east sides and the inner yards: seen from afar at best. They have the same wall as the rest.
- The sports hall's south and east sides: the same pattern as the two that can be seen.
- The figure on the brick wall and the signs are drawn by hand, not copied.
- The sports hall's inside (`../../sporthall.ts`): nothing of it has been seen. Its west part, from the north steel door in, is one room with the basket court (games.json, `haganas-basket`): a light wooden floor, blue pads up to 2.4 m and pale walls above, a grey ceiling at 10.5 m with rows of lamps, wall bars on the south wall. The floor is 1.25 over BASE, a step up from the path by the door; the steel door there is now a way in (a double leaf the client swings). The east part, beyond u −72.6, stays solid.

## The ground

Lantmäteriet's ground is nearly flat round the school (145.7 to 146.5 m; before it rose six metres eastwards) and has the cellar yard along the west wing, down to 142.9 m, where the rail stands and bangolfen has its door. So the parts in the east and south-east stand 3.2 m lower than they did (`EAST` in `../../school.ts`), with one floor level.
