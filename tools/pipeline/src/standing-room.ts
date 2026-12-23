// Is there room for a thing to stand in the town as it is built: what the steps that set things out by themselves ask (build-play.ts,
// build-path-lamps.ts). Goes by the committed tiles, their games and the loose props.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { XZ } from './osm.ts';
import { TILES } from './paths.ts';
import type { Room } from './play.ts';
import { tileId, tileOfWorld } from '../../../packages/protocol/src/grid.ts';
import { inRing } from '../../../packages/protocol/src/ring.ts';
import { lineDist, outsideDist } from '../../../packages/protocol/src/segment.ts';
import { sampleGrid } from '../../../apps/client/src/world/terrain.ts';
import { scattered } from '../../../apps/client/src/world/nature/clearings.ts';
import { spawnsFor } from '../../../apps/client/src/physics/props/spawn.ts';
import type { GenTile } from '../../../packages/town-kit/src/index.ts';

const json = <T>(f: string): T => JSON.parse(readFileSync(f, 'utf8')) as T;
/** Where games are played outdoors, or in: nothing else stands there. */
type Board = { table?: { x: number; z: number; length: number; width: number }; court?: { x: number; z: number; len: number; wid: number } };
const TAKEN = new Set(['water', 'pitch', 'parking', 'platform', 'cemetery']);

/** `woods`: the trees scattered in a wood stand in the way too (they don't where the thing has a clearing). */
export function standingRoom(woods = false): { tileAt: (x: number, z: number) => GenTile | null; room: Room } {
  const tiles = new Map<string, GenTile>(), boards: { x: number; z: number; r: number }[] = [];
  for (const id of readdirSync(TILES)) {
    const f = join(TILES, id, 'games.json');
    if (existsSync(f)) for (const { table: t, court: c } of json<{ boards: Board[] }>(f).boards) {
      if (t) boards.push({ x: t.x, z: t.z, r: Math.hypot(t.length, t.width) / 2 + 1.5 });
      if (c) boards.push({ x: c.x, z: c.z, r: Math.hypot(c.len, c.wid) / 2 + 1.5 });
    }
  }
  const tileAt = (x: number, z: number): GenTile | null => {
    const { tx, ty } = tileOfWorld(x, z), id = tileId(tx, ty), f = join(TILES, id, 'tile.gen.json');
    if (!tiles.has(id) && existsSync(f)) tiles.set(id, json<GenTile>(f));
    return tiles.get(id) ?? null;
  };
  const loose = new Map<GenTile, { x: number; z: number }[]>(), looseOn = (t: GenTile) => loose.get(t) ?? loose.set(t, spawnsFor(t)).get(t)!;
  /** Room: on level ground, off the houses, the ways, the water, the pitches, the map's trees and all else that is there. */
  const room: Room = (x, z, a, [u, v]) => {
    const here = tileAt(x, z), c = Math.cos(a), s = Math.sin(a), rad = Math.hypot(u, v);
    if (!here || boards.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + rad)) return false;
    const pts = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([i, j]): XZ => [x + c * i! * u - s * j! * v, z + s * i! * u + c * j! * v]), foot = sampleGrid(here.terrain[0]!, x, z);
    if (!pts.every((p) => { const t = tileAt(...p); return t && Math.abs(sampleGrid(t.terrain[0]!, ...p) - foot) < 0.35; })) return false;
    const over = (p: readonly number[], more: number) => { const dx = p[0]! - x, dz = p[1]! - z; return Math.abs(dx * c + dz * s) < u + more && Math.abs(dz * c - dx * s) < v + more; };
    return [...new Set(pts.map((p) => tileAt(...p)!))].every((t) => !t.trees.some((q) => (woods || !scattered(q[3])) && over(q, 0.5)) && !t.props.some((q) => over(q.p, 0.6)) && !looseOn(t).some((q) => over([q.x, q.z], 0.9))
      && t.buildings.every((b) => Math.hypot(b.obb.cx - x, b.obb.cz - z) > b.obb.len + rad + 5 || pts.every((p) => outsideDist(b.footprint, ...p) > 0.4))
      && t.roads.every((r) => r.tunnel || pts.every((p) => lineDist(r.pts, ...p) > r.width / 2 + 0.4))
      && !t.areas.some((r) => TAKEN.has(r.kind) && pts.some((p) => inRing(r.ring, ...p)))
      && (t.barriers ?? []).every((b) => pts.every((p) => lineDist(b.pts, ...p) > 0.6)));
  };
  return { tileAt, room };
}
