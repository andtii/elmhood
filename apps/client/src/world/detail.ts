// The contract for hand-detailed content (see AGENTS.md).
//
// town/tiles/<tile>/buildings/<osmId>/building.tsx
//   export default component<BuildingDetailProps>(...)
//   Replaces the generated massing of that building. Receives the generated data (footprint,
//   heights, roof) so it can reuse @elmhood/town-kit and add facades, windows, signs.
//   It collides as its generated massing, unless it also exports
//     export function collider(gen: GenBuilding): { vertices: Float32Array; indices: Uint32Array }
//   (a trimesh, e.g. MeshBuilder.trimesh()) for a building you can walk into.
//
// town/tiles/<tile>/tile.tsx
//   export default component<TileLayerProps>(...)
//   Extra hand-placed things for the tile: benches, signs, fences, statues.
import { component, type Define } from 'sigx';
import type { GenBuilding, GenTile } from '@elmhood/town-kit';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Component = any;

export type BuildingDetailProps = Define.Prop<'gen', GenBuilding, true> & Define.Prop<'heightAt', (x: number, z: number) => number, true>;
/** A tile.tsx's props: its data, the terrain's height (`heightAt`), and `topAt`, the top of what one
 *  stands on there: a generated pavement, kerb, island or plaza over the terrain, else the terrain
 *  (world/ground/topAt.ts). Put a bench or a table on the street's side with `topAt`. */
export type TileLayerProps = Define.Prop<'tile', GenTile, true> & Define.Prop<'heightAt', (x: number, z: number) => number, true>
    & Define.Prop<'topAt', (x: number, z: number) => number, true>;

/** A building.tsx module: the component, and optionally its own collider (see above). */
export type DetailModule = {
    default: Component;
    collider?: (gen: GenBuilding) => { vertices: Float32Array; indices: Uint32Array };
};

/** What to mount: a building.tsx's or tile.tsx's component and its props. */
export type Made = { C: Component; props: BuildingDetailProps | TileLayerProps };

/** Mounts a building.tsx's or tile.tsx's component with its props as they are (`of` is a function,
 *  so that sigx lets what it returns alone). sigx gives a component its props as proxies that note
 *  every read, all the way down, to draw it anew when one changes: a tile's data never does, and
 *  noting the reads took most of the time that hand-made content needs. */
export const AsIs = component<Define.Prop<'of', () => Made, true>>((ctx) => {
    const { C, props } = ctx.props.of();
    return (C.__setup as (ctx: object) => () => unknown)(Object.create(ctx, { props: { value: props, enumerable: true } })) as never;
}, { name: 'AsIs' });
