// Measures the roofs of Älmhult's generated buildings (lm-roofs.ts) in Lantmäteriet's Laserdata Nedladdning, skog
// (data/raw/laserdata-skog/*.copc.laz, git-ignored; this machine's or, for a worktree, the main checkout's:
// LM_LASER=<folder>), into town/roofs.gen.json. build.ts puts them on the buildings; so does this, on the tiles as
// they are built. A hand-made building keeps the block it was made on, one of buildHouse's is measured. Deterministic; run again it changes nothing.
//   node src/build-lm-roofs.ts            measure and put on
//   node src/build-lm-roofs.ts --theirs   measure only the buildings that are Lantmäteriet's own (lm-houses.ts), after new ones: they go by each other alone
//   node src/build-lm-roofs.ts --mains    on tiles that have their roofs: only those that lie over another part of an L than its largest rectangle are measured anew, or for the first time
//   node src/build-lm-roofs.ts --rest     on tiles that have their roofs: only the buildings without one, after a new square of the laser's (pnpm run fetch lm-laser)
//   node src/build-lm-roofs.ts --apply    only put on what town/roofs.gen.json says (no raw data needed)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Copc } from 'copc';
import { loadGrid } from './proj.ts';
import { writeLines } from './lines.ts';
import { RAW, ROOFS_FILE, ROOT, TILES } from './paths.ts';
import { almhultTileIds } from './town-tiles.ts';
import { likeliestRoof, measureRoof, shiftOf, withRoof, withoutRoof, type Hit, type Roof } from './lm-roofs.ts';
import { isOutbuilding } from './lm-houses.ts';
import type { GenBuilding } from './buildings.ts';
import type { XZ } from './osm.ts';

const { e, n } = loadGrid().origin;
const ids = almhultTileIds(ROOT), file = (id: string) => join(TILES, id, 'tile.gen.json');
const tiles = new Map(ids.map((id) => [id, JSON.parse(readFileSync(file(id), 'utf8')) as Record<string, unknown> & { buildings: GenBuilding[] }]));
const before: Roof[] = existsSync(ROOFS_FILE) ? JSON.parse(readFileSync(ROOFS_FILE, 'utf8')).roofs : [];
let roofs = before;

/** Made by hand on the block it has; one that only gives the generated house its colours (buildHouse) isn't. */
const page = (tile: string, id: string) => join(TILES, tile, 'buildings', id, 'building.tsx');
const madeByHand = (tile: string, id: string): boolean => {
  const f = page(tile, id);
  return existsSync(f) && !readFileSync(f, 'utf8').includes('buildHouse(ctx.props.gen');
};

/** No shed's or single garage's walls are higher (m); a barn's or a store's may be. */
const SHED_MOST = 4.5;
/** Smaller than this (m²) a building's roof is measured or not at all, never the likeliest. */
const LIKELY_FROM = 50;
/** How high the eaves and the ridge are has been seen (looks.ts) where the laser said nothing: a later square changes nothing there. */
const seen = new Set<string>();
for (const id of ids) {
  const f = join(TILES, id, 'looks.ts');
  if (!existsSync(f)) continue;
  const { looks } = await import(pathToFileURL(f).href) as { looks: Record<string, { eaves?: number; roofHeight?: number; roofShape?: string }> };
  for (const [b, l] of Object.entries(looks)) if (l.eaves !== undefined && (l.roofHeight !== undefined || l.roofShape === 'flat')) seen.add(b);
}
const CELL = 10, key = (x: number, z: number) => Math.floor(x / CELL) * 100_000 + Math.floor(z / CELL);
if (!process.argv.includes('--apply')) {
  const dir = process.env.LM_LASER ?? join(RAW, 'laserdata-skog'), had = new Set(before.map((r) => r.id));
  const theirs = (b: { id: string }) => b.id.startsWith('lm'), only = process.argv.includes('--theirs'), mains = process.argv.includes('--mains'), rest = process.argv.includes('--rest');
  const old = new Map(before.map((r) => [r.id, r]));
  if (mains) for (const t of tiles.values()) t.buildings = t.buildings.map((b) => { const r = old.get(b.id); return r && b.heightSource === 'laser' ? Object.assign(withoutRoof(b, r), { was: b }) : b; });
  const list = [...tiles].flatMap(([id, t]) => t.buildings.filter((b) => (!only || theirs(b)) && (had.has(b.id) && !mains || !madeByHand(id, b.id))));
  // only the points round the buildings are kept
  const cells = new Map<number, Hit[]>();
  const cellsOf = (b: GenBuilding) => {
    const out: number[] = [], R = Math.hypot(b.obb.len, b.obb.wid) / 2 + 10;
    for (let x = Math.floor((b.obb.cx - R) / CELL); x <= (b.obb.cx + R) / CELL; x++) for (let z = Math.floor((b.obb.cz - R) / CELL); z <= (b.obb.cz + R) / CELL; z++) out.push(x * 100_000 + z);
    return out;
  };
  for (const b of list) for (const k of cellsOf(b)) if (!cells.has(k)) cells.set(k, []);
  for (const f of readdirSync(dir).filter((q) => q.endsWith('.copc.laz')).sort()) {
    const fh = await open(join(dir, f));
    const get = async (a: number, z: number) => { const u = new Uint8Array(z - a); await fh.read(u, 0, z - a, a); return u; };
    const c = await Copc.create(get), { nodes } = await Copc.loadHierarchyPage(get, c.info.rootHierarchyPage);
    for (const node of Object.values(nodes)) {
      const v = await Copc.loadPointDataView(get, c, node!), X = v.getter('X'), Y = v.getter('Y'), Z = v.getter('Z'), C = v.getter('Classification');
      for (let i = 0; i < v.pointCount; i++) {
        const x = X(i) - e, z = n - Y(i), at = cells.get(key(x, z));
        if (!at) continue;
        const k = C(i);
        if (k === 1 || k === 2) at.push({ x, z, y: Z(i), ground: k === 2 });
      }
    }
    await fh.close();
    console.log(`${f}: ${c.header.pointCount} points`);
  }
  const hits = new Map(list.map((b) => [b.id, cellsOf(b).flatMap((k) => cells.get(k)!)]));
  // each outline's own shift, then the middle of its neighbours', and its own again near that: OSM's and Lantmäteriet's
  // (lm-houses.ts) apart, as only OSM's were drawn from pictures taken at a slant
  const own = list.map((b) => ({ b, s: b.area > 60 ? shiftOf(b, hits.get(b.id)!) : null })).filter((q): q is { b: GenBuilding; s: XZ } => !!q.s);
  const mid = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]!;
  roofs = rest ? [...before] : only ? before.filter((r) => !theirs(r)) : [];
  let anew = 0;
  const hand = new Set([...tiles].flatMap(([id, t]) => t.buildings.filter((b) => existsSync(page(id, b.id))).map((b) => b.id)));
  for (const b of list) {
    const near = own.filter((q) => theirs(q.b) === theirs(b) && Math.hypot(q.b.obb.cx - b.obb.cx, q.b.obb.cz - b.obb.cz) < 150);
    const m: XZ = near.length > 4 ? [mid(near.map((q) => q.s[0])), mid(near.map((q) => q.s[1]))] : [0, 0];
    if (seen.has(b.id) && !had.has(b.id) || rest && (had.has(b.id) || b.heightSource === 'laser' || b.heightSource === 'osm')) continue;
    if (mains && 'was' in b && !(b.roof.height > 0)) continue;
    const s = shiftOf(b, hits.get(b.id)!, m, 1.5) ?? m, over = hits.get(b.id)!;
    const r = measureRoof(b, over, s, hand.has(b.id)) ?? (mains || b.area < LIKELY_FROM || hand.has(b.id) ? null : likeliestRoof(b, over, s));
    // a shed or a garage as high as a house: the points are of the tree or the hall beside it
    if (r && !(isOutbuilding(b) && b.area < 70 && r.top - b.base > SHED_MOST)) {
      if (mains && !r.main) continue;
      if (mains) anew++;
      roofs.push(r);
    }
  }
  if (mains) { const now = new Map(roofs.map((r) => [r.id, r])); roofs = [...before.map((r) => now.get(r.id) ?? r), ...roofs.filter((r) => !old.has(r.id))]; console.log(`${anew} roofs over another part than the largest`); }
  // (all the others as they stand, to the last figure)
  if (mains) { const now = new Set(roofs.filter((r) => r.main).map((r) => r.id)); for (const t of tiles.values()) t.buildings = t.buildings.map((b) => ('was' in b ? now.has(b.id) ? (({ was: _, ...q }) => q)(b as GenBuilding & { was: GenBuilding }) : b.was as GenBuilding : b)); }
  roofs.sort((a, b) => (a.id < b.id ? -1 : 1));
  writeFileSync(ROOFS_FILE, writeLines({
    generated: 'tools/pipeline - do not edit', source: 'Laserdata Nedladdning, skog © Lantmäteriet, processed, CC BY 4.0',
    note: 'Roofs as measured (lm-roofs.ts), by OpenStreetMap id: top = the walls\' top, metres above the sea; roof = the ridge over it; across = the ridge runs across the outline\'s long side; main = the middle (world x, z) of the part the main roof lies over, when not the largest; about = no roof fits most of the points, this one lies nearest them.',
  }, { roofs }));
  console.log(`${roofs.filter((r) => rest ? !had.has(r.id) : !only || theirs(r)).length} of ${list.length} buildings measured, ${roofs.filter((r) => r.about).length} roofs are the likeliest -> ${ROOFS_FILE}${only || !own.length ? '' : `; the outlines lie ${mid(own.filter((q) => !theirs(q.b)).map((q) => -q.s[0])).toFixed(1)}, ${mid(own.filter((q) => !theirs(q.b)).map((q) => -q.s[1])).toFixed(1)} m (x, z) off the roofs`}`);
}

const by = new Map(roofs.map((r) => [r.id, r]));
let put = 0;
for (const [id, t] of tiles) {
  const list = t.buildings.map((b) => withRoof(b, by.get(b.id)));
  const changed = list.filter((b, i) => b !== t.buildings[i]).length;
  if (!changed) continue;
  put += changed;
  const head: Record<string, unknown> = {}, lists: Record<string, unknown[]> = {};
  for (const [k, v] of Object.entries({ ...t, buildings: list })) if (Array.isArray(v)) lists[k] = v; else head[k] = v;
  writeFileSync(file(id), writeLines(head, lists));
}
console.log(`${put} buildings changed in the tiles`);
