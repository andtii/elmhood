// town/play.gen.json: what stands on the kommun's playgrounds (play.ts) and where its sports pitches lie (pitches.ts), from
// OpenStreetMap's extract (leisure=playground, playground=*, leisure=pitch)
// and the tiles that are there, which say where there is room.
//   node src/build-play.ts      (pnpm build-play; needs the extract: pnpm run fetch extract)
// Run it again when a tile with a playground is built anew: apps/client/src/world/playgrounds.test.ts says when something stands in a house.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRegion } from './area.ts';
import { loadBorder, within } from './border.ts';
import { writeLines } from './lines.ts';
import { loadOsm, type XZ } from './osm.ts';
import { degrees, loadExtract } from './osm-extract.ts';
import { RAW, TILES, TOWN } from './paths.ts';
import { areaOf, layOut, saidKind, type PlayGround, type Room } from './play.ts';
import { pitchesOf } from './pitches.ts';
import { frame, loadGrid } from './proj.ts';
import { tileId, tileOfWorld } from '../../../packages/protocol/src/grid.ts';
import { inRing } from '../../../packages/protocol/src/ring.ts';
import { lineDist, outsideDist } from '../../../packages/protocol/src/segment.ts';
import { sampleGrid } from '../../../apps/client/src/world/terrain.ts';
import { scattered } from '../../../apps/client/src/world/nature/clearings.ts';
import { spawnsFor } from '../../../apps/client/src/physics/props/spawn.ts';
import type { GenTile } from '../../../packages/town-kit/src/index.ts';

/** Furnished by hand: Stortorget's own (tile +0_+0), whose swings the map has as benches, and the yard with a fence in tile +0_+1. */
const BY_HAND = new Set(['w1411137134', 'n13108822574']);
/** A playground the map has as a point: so far to each side (m). */
const POINT = 9;
/** Things the map has outside every playground, nearer each other than this, are laid out as one (m). */
const TOGETHER = 45;

const json = <T>(f: string): T => JSON.parse(readFileSync(f, 'utf8')) as T;
const raw = join(RAW, 'play.json');
mkdirSync(RAW, { recursive: true });
writeFileSync(raw, loadExtract().pick(degrees(loadRegion()), (type, t) => type !== 'relation' && (t.leisure === 'playground' || t.leisure === 'pitch' || !!t.playground)));
const osm = loadOsm(frame(loadGrid()).lonLatToWorld, raw), border = loadBorder();

type Board = { table?: { x: number; z: number; length: number; width: number }; court?: { x: number; z: number; len: number; wid: number } };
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
const TAKEN = new Set(['water', 'pitch', 'parking', 'platform', 'cemetery']);
/** Room for a thing: on level ground, off the houses, the ways, the water, the pitches, the map's trees (the scattered ones give way: playgrounds.ts) and all else that is there. */
const room: Room = (x, z, a, [u, v]) => {
  const here = tileAt(x, z), c = Math.cos(a), s = Math.sin(a), rad = Math.hypot(u, v);
  if (!here || boards.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + rad)) return false;
  const pts = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([i, j]): XZ => [x + c * i! * u - s * j! * v, z + s * i! * u + c * j! * v]), foot = sampleGrid(here.terrain[0]!, x, z);
  if (!pts.every((p) => { const t = tileAt(...p); return t && Math.abs(sampleGrid(t.terrain[0]!, ...p) - foot) < 0.35; })) return false;
  const over = (p: readonly number[], more: number) => { const dx = p[0]! - x, dz = p[1]! - z; return Math.abs(dx * c + dz * s) < u + more && Math.abs(dz * c - dx * s) < v + more; };
  return [...new Set(pts.map((p) => tileAt(...p)!))].every((t) => !t.trees.some((q) => !scattered(q[3]) && over(q, 0.5)) && !t.props.some((q) => over(q.p, 0.6)) && !looseOn(t).some((q) => over([q.x, q.z], 0.9))
    && t.buildings.every((b) => Math.hypot(b.obb.cx - x, b.obb.cz - z) > b.obb.len + rad + 5 || pts.every((p) => outsideDist(b.footprint, ...p) > 0.4))
    && t.roads.every((r) => r.tunnel || pts.every((p) => lineDist(r.pts, ...p) > r.width / 2 + 0.4))
    && !t.areas.some((r) => TAKEN.has(r.kind) && pts.some((p) => inRing(r.ring, ...p)))
    && (t.barriers ?? []).every((b) => pts.every((p) => lineDist(b.pts, ...p) > 0.6)));
};

const box = ([x, z]: XZ, r: number): XZ[] => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
const middle = (r: readonly XZ[]): XZ => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
// (a playhouse that is a building of the map's is there already)
const said = [...osm.points, ...osm.areas.map((a) => ({ id: a.id, tags: a.tags, p: middle(a.outer) }))].flatMap(({ id, tags, p }) => {
  const kind = saidKind(tags), t = kind && !tags.building && within(border, ...p) ? tileAt(...p) : null;
  return kind && t && !BY_HAND.has(id) && !t.buildings.some((b) => inRing(b.footprint, ...p)) ? [{ id, kind, p }] : [];
});
const grounds = [
  ...osm.areas.filter((a) => a.tags.leisure === 'playground').map((a) => ({ id: a.id, ring: a.outer })),
  ...osm.points.filter((p) => p.tags.leisure === 'playground').map((p) => ({ id: p.id, ring: box(p.p, POINT) })),
].filter((g) => !BY_HAND.has(g.id) && within(border, ...middle(g.ring)) && tileAt(...middle(g.ring)));
const out: PlayGround[] = [], left = new Set(said);
for (const g of grounds) {
  const on = [...left].filter((s) => outsideDist(g.ring, ...s.p) < 6);
  for (const s of on) left.delete(s);
  const { things, seen } = layOut(g.ring, on, room);
  if (things.length) out.push({ id: g.id, ...(seen ? { seen } : {}), things });
  console.log(`  ${g.id} ${Math.round(areaOf(g.ring))} m² at ${middle(g.ring).map(Math.round)}: ${on.length} of the map's; ${things.map((t) => t[0]).join(', ') || 'NO ROOM'}`);
}
for (const first of said) {
  if (!left.delete(first)) continue;
  const group = [first];
  for (const s of group) for (const o of [...left]) if (Math.hypot(o.p[0] - s.p[0], o.p[1] - s.p[1]) < TOGETHER) { group.push(o); left.delete(o); }
  const { things, seen } = layOut(box(first.p, POINT), group, room, true);
  if (seen) out.push({ id: first.id, seen, things });
  console.log(`  by itself ${first.id} at ${first.p.map(Math.round)}: ${things.map((t) => t[0]).join(', ') || 'NO ROOM'} of ${group.map((s) => s.kind).join(', ')}`);
}
const pitches = pitchesOf(osm.areas.filter((a) => within(border, ...middle(a.outer)) && tileAt(...middle(a.outer))));
out.sort((a, b) => (a.id < b.id ? -1 : 1));
writeFileSync(join(TOWN, 'play.gen.json'), writeLines({ note: 'What stands on the playgrounds (tools/pipeline/src/build-play.ts): the first `seen` of each as the map has them, the rest a guess by its size; the sports pitches as boxes. Never edit by hand.', sources: ['© OpenStreetMap contributors (ODbL)'] }, { grounds: out, pitches }));
console.log(`play: ${out.reduce((n, g) => n + g.things.length, 0)} things on ${out.length} grounds, ${pitches.length} pitches -> town/play.gen.json`);
