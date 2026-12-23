// How far OpenStreetMap's houses in Älmhult lie from where they stand (house-offsets.ts), measured by Lantmäteriet's Laserdata
// Nedladdning, skog (LM_LASER=<folder>, else data/raw/laserdata-skog), into town/house-offsets.gen.json. build.ts moves them by it:
// run it after this. It measures the outlines as the map has them, so run again it changes nothing.
//   node src/build-house-offsets.ts -4_+2 ...   the houses of these tiles; the others' lines stay
//   node src/build-house-offsets.ts --list <id>...   writes nothing: how far each would go, the farthest first
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseTileId, tileId } from '../../../packages/protocol/src/grid.ts';
import { KERBED_ROADS } from '../../../packages/protocol/src/frontage.ts';
import { STREET } from '../../../packages/protocol/src/street.ts';
import { frame, loadGrid } from './proj.ts';
import { writeLines } from './lines.ts';
import { OFFSETS_FILE, RAW, TILES } from './paths.ts';
import { buildRoadGraph } from './roads.ts';
import { laserHits } from './laser-hits.ts';
import { houseOffsets, middled, offsets, roofAt, type Fit, type Way } from './house-offsets.ts';
import type { GenBuilding } from './buildings.ts';
import { centroid, loadOsm, type XZ } from './osm.ts';
import { KOMMUNER, housesFile } from './fetch-lm-houses.ts';
import { Rings, liesOff, polygonsOf } from './lm-houses.ts';

const only = process.argv.includes('--list'), ids = process.argv.slice(2).filter((a) => a !== '--list');
if (!ids.length) throw new Error('which tiles?');
const before = houseOffsets();
const osm = loadOsm(frame(loadGrid()).lonLatToWorld, undefined, true);
const map = new Map(osm.areas.filter((a) => a.tags.building).map((a) => [a.id, centroid(a.outer)]));
// with the tiles round them: their neighbours, and what they could meet
const round = new Set(ids.flatMap((id) => { const { tx, ty } = parseTileId(id); return [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => tileId(tx + i, ty + j))); }));
const mine = new Set<string>(), list: GenBuilding[] = [], is = new Map<string, 'hand' | 'lm'>();
// the streets' and paths' lines as the map has them, not eased off houses that lie wrong (off-houses.ts), a street with room for its
// pavements: an outline the map has drawn too large would have a corner in one, where the wall stands well behind it in life
const ways: Way[] = buildRoadGraph({ ...osm, areas: [] }).edges.filter((r) => !r.tunnel && !r.bridge).map((r) => ({ pts: r.pts as XZ[], width: r.width + (KERBED_ROADS.has(r.kind) ? 2 * STREET.pavement : 0), name: `${r.kind} ${r.id}` }));
for (const id of [...round].sort()) {
  const f = join(TILES, id, 'tile.gen.json');
  if (!existsSync(f)) continue;
  const t = JSON.parse(readFileSync(f, 'utf8')) as { buildings: GenBuilding[] };
  for (const b of t.buildings) {
    // where the map has it, whether the tile was built with it moved or not
    const at = map.get(b.id), c = centroid(b.footprint), [dx, dz] = at ? [c[0] - at[0], c[1] - at[1]] : [0, 0];
    list.push({ ...b, footprint: b.footprint.map(([x, z]): XZ => [x - dx, z - dz]), obb: { ...b.obb, cx: b.obb.cx - dx, cz: b.obb.cz - dz } });
    if (ids.includes(id)) mine.add(b.id);
    if (existsSync(join(TILES, id, 'buildings', b.id, 'building.tsx'))) is.set(b.id, 'hand');
    else if (b.id.startsWith('lm')) is.set(b.id, 'lm');
  }
}
// Lantmäteriet's own outlines (pnpm run fetch lm-houses): only where they lie is read
const { e, n } = loadGrid().origin, outlines: XZ[][] = [];
for (const k of KOMMUNER) for (const r of new DatabaseSync(housesFile(k), { readOnly: true }).prepare('select geometri g from byggnad').all() as { g: Uint8Array }[]) {
  for (const p of polygonsOf(r.g)) outlines.push(p[0]!.slice(0, -1).map(([x, y]): XZ => [x - e, n - y]));
}
const theirs = new Rings(outlines);
const hits = await laserHits(list, process.env.LM_LASER ?? join(RAW, 'laserdata-skog'), loadGrid().origin);
const measured = list.map((b) => {
  const at = roofAt(b.footprint, hits.get(b.id)!);
  return { id: b.id, ring: b.footprint, area: b.area, s: at?.s ?? null, fit: at?.fit ?? 0, ...(is.has(b.id) && { is: is.get(b.id)! }), theirs: is.has(b.id) ? null : liesOff(b.footprint, theirs.near(b.footprint)) };
});
const fits: Fit[] = process.env.LASER_ONLY ? measured : middled(measured), { moves, listed } = offsets(fits, ways);
if (process.env.DUMP) writeFileSync(process.env.DUMP, JSON.stringify({ measured: measured.map(({ ring, ...m }) => ({ ...m, at: centroid(ring), mine: mine.has(m.id) })), moves, listed }));
const out = [...before.filter((o) => !mine.has(o.id)), ...moves.filter((o) => mine.has(o.id))].sort((a, b) => (a.id < b.id ? -1 : 1));
if (!only) writeFileSync(OFFSETS_FILE, writeLines({
  generated: 'tools/pipeline - do not edit', source: 'Laserdata Nedladdning, skog © Lantmäteriet, processed, CC BY 4.0',
  note: "How far OpenStreetMap's outlines are moved to where the houses stand (house-offsets.ts), by OpenStreetMap id: d = metres east and south; by = its own fit, or its neighbours'.",
}, { offsets: out }));
if (only) for (const { id, d, by } of moves.filter((o) => mine.has(o.id)).sort((a, b) => Math.hypot(...b.d) - Math.hypot(...a.d))) console.log(`${id} ${Math.hypot(...d).toFixed(2)} m (${d.join(', ')}) by ${by}`);
for (const l of listed) if (mine.has(l.split(':')[0]!)) console.log(l);
console.log(`${moves.filter((o) => mine.has(o.id)).length} of ${mine.size} buildings move${only ? '' : ` -> ${OFFSETS_FILE}`}`);
