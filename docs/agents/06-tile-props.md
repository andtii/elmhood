# 6. Hand-placed props: `tile.tsx`

`town/tiles/<id>/tile.tsx` adds things the pipeline does not create, such as benches, signs, fences, statues, bike racks and extra trees:

```tsx
import { component } from 'sigx';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
export default component<TileLayerProps>((ctx) => {
    const y = ctx.props.heightAt(120, -40);      // world x, z -> ground height
    return () => <group>{/* meshes at world coordinates */}</group>;
});
```

`heightAt` is the terrain; a generated pavement, kerb, island or plaza lies up to 0.18 m over it.
Stand a bench, a table or a bin on the street's side with `ctx.props.topAt(x, z)`, the top of what
is there (the terrain where nothing is): a `Yard`'s `y` is usually `topAt`.

**A churchyard** is a plan, not code: `export default churchyard('name', { walls, rails, gates, steps, paths, graves, hedges, trees, lamps, poles, benches })`
(`apps/client/src/world/churchyard.tsx`), as Virestad's. Which stones stand in a quarter is made up, clear of all the rest; a large
tree is as high and as wide as Lantmäteriet's laser has it (`measuredTree`). What nobody has seen is left out, and `refs.md` says so.

**`clearings.ts`.** Where the pipeline's filler trees must not stand: a fairway through a wood, a
clearing round a hand-placed thing. Export plain data (`import type { Clearing } from
'../../../apps/client/src/world/nature/clearings.ts'`):

```ts
export const clearings: Clearing[] = [{ pts: [[510.6, 793.7], [470.2, 840.8]], r: 3 }];  // a corridor of half-width r; one point is a circle
```

It removes only the trees the pipeline scattered over forest, parks and gardens, never trees mapped
in OSM, and only in this tile. It is applied where the tile's data is loaded, so the drawing, the
trunk colliders and the animals agree on every client. The client loads every tile's
`clearings.ts` at start: keep it to data.

**`benches.ts`.** Benches the map lacks, where one would stand in life (by a station, outside a shop):
plain data (`import type { TileBench } from '../../../apps/client/src/world/props/tileBenches.ts'`):

```ts
export const benches: TileBench[] = [{ id: 'coop', p: [11218.8, 17066.6], a: -1.53 }];   // world x, z; a: where its front faces (atan2(dx, dz))
```

They join the tile's props when its data is loaded, so they are drawn and solid like the map's,
stand on the pavement, are seats, and the townsfolk sit on them (`tools/scripts/walknet.ts` reads
them too). Keep them off paths and doors, facing something, and say in `refs.md` which are seen
(where) and which are guessed.

**`landmark.ts`.** The one thing in a tile that is seen from all over town (a water tower, a church
spire; hardly anything else), drawn up to 1150 m away, where its tile isn't loaded, with thinner
haze over it:

```ts
import type { Landmark } from '../../../apps/client/src/world/landmark.ts';
// world x and z, and the height of the ground there
export const landmark: Landmark = { x: 705.9, y: 151.2, z: 111.4, build: () => ({ object, dispose() { /* … */ } }) };
```

`apps/client/src/world/Landmarks.tsx` draws it near and far alike, and always: don't draw it in
`tile.tsx` too, but do add what is solid of it there. It can't ask for `heightAt` (its tile may not
be there): write the heights down. It is drawn all over town, on phones too: a few thousand
triangles and a couple of draw calls.

**`lifts.ts`.** Lifts people ride (a footbridge's lift towers): `export function lifts(tile): Lift[]`,
plain data (`import type { Lift } from '../../../apps/client/src/lift/types.ts'`). The tile draws
the shaft and leaves a doorway at each stop; the lift layer draws the car and the doors and runs
them (section 39).
