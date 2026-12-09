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
import type { Define } from 'sigx';
import type { GenBuilding, GenTile } from '@elmhood/town-kit';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Component = any;

export type BuildingDetailProps = Define.Prop<'gen', GenBuilding, true> & Define.Prop<'heightAt', (x: number, z: number) => number, true>;
export type TileLayerProps = Define.Prop<'tile', GenTile, true> & Define.Prop<'heightAt', (x: number, z: number) => number, true>;

/** A building.tsx module: the component, and optionally its own collider (see above). */
export type DetailModule = {
    default: Component;
    collider?: (gen: GenBuilding) => { vertices: Float32Array; indices: Uint32Array };
};
