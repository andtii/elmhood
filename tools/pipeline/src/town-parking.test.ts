// The region's towns' committed bays (their tiles' streets.gen.json): no bay across a shop's door, a footway or path, a
// cycle rack, a garage or a drive. A car in front of its own garage (`garage:` rows) stands on its drive by design.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TILES, TOWN } from './paths.ts';
import { townTileIds } from './town-tiles.ts';
import { lineDist, type Bays } from './streets.ts';
import type { XZ } from './osm.ts';

const ROOT = join(TOWN, '..');
const inRing = (p: XZ, r: XZ[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if ((b > p[1]) !== (e > p[1]) && p[0] < ((d - a) * (p[1] - b)) / (e - b) + a) c = !c; } return c; };
/** A box's corners, middle and the middles of its sides: centre (x, z), half sizes along (ux, uz) and across. */
const probes = (x: number, z: number, ux: number, uz: number, hu: number, hv: number): XZ[] => {
  const out: XZ[] = [[x, z]];
  for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1], [1, 0], [-1, 0], [0, 1], [0, -1]]) out.push([x + ux * hu * a - uz * hv * b, z + uz * hu * a + ux * hv * b]);
  return out;
};
const bayProbes = (r: Bays, [x, z, yaw]: [number, number, number]) => probes(x, z, Math.sin(yaw), Math.cos(yaw), r.l / 2 - 0.1, r.w / 2 - 0.1);

for (const key of ['osby', 'lonsboda', 'killeberg', 'dio', 'liatorp']) {
  test(`${key}: no bay across a door, a footway, a rack, a garage or a drive`, () => {
    const places = JSON.parse(readFileSync(join(TOWN, 'areas', key, 'places.gen.json'), 'utf8')).places as { name: string; door?: { x: number; z: number; nx: number; nz: number } }[];
    const doors = places.flatMap((p) => (p.door ? [{ n: p.name, pts: [[p.door.x, p.door.z], [p.door.x + p.door.nx * 2.5, p.door.z + p.door.nz * 2.5]] as XZ[] }] : []));
    const bad: string[] = [];
    let n = 0;
    for (const id of townTileIds(ROOT, key)) {
      const f = join(TILES, id, 'streets.gen.json'), g = join(TILES, id, 'tile.gen.json');
      if (!existsSync(f) || !existsSync(g)) continue;
      const s = JSON.parse(readFileSync(f, 'utf8')) as { bays?: Bays[]; things?: { k: string; p: XZ; a: number }[] };
      const t = JSON.parse(readFileSync(g, 'utf8')) as { roads: { kind: string; width: number; pts: XZ[] }[]; buildings: { id: string; kind: string; footprint: XZ[] }[] };
      const walks = t.roads.filter((r) => /footway|path|steps|cycleway|pedestrian/.test(r.kind));
      const drives = t.roads.filter((r) => !/footway|path|steps|cycleway|pedestrian|track/.test(r.kind));
      const garages = t.buildings.filter((b) => b.kind === 'garage' || b.kind === 'garages');
      const racks = (s.things ?? []).filter((k) => k.k === 'rack');
      for (const r of s.bays ?? []) for (const [i, c] of r.at.entries()) {
        if (r.no?.includes(i)) continue;
        n++;
        const ps = bayProbes(r, c), at = `${r.id} at ${c[0]}, ${c[1]}`;
        for (const d of doors) if (ps.some((p) => lineDist(p, d.pts) < 1)) bad.push(`${at}: before the door of ${d.n}`);
        for (const w of walks) if (ps.some((p) => lineDist(p, w.pts) < w.width / 2)) { bad.push(`${at}: on a ${w.kind}`); break; }
        if (!r.id.startsWith('garage:')) for (const w of drives) if (ps.some((p) => lineDist(p, w.pts) < w.width / 2 - 0.3)) { bad.push(`${at}: on a ${w.kind} road`); break; }
        for (const k of racks) {
          const kp = probes(k.p[0], k.p[1], Math.cos(k.a), -Math.sin(k.a), 1.8, 0.85), kr = [kp[1], kp[2], kp[3], kp[4]];
          const br = ps.slice(1, 5);
          if (ps.some((p) => inRing(p, kr)) || kp.some((p) => inRing(p, br))) bad.push(`${at}: on a rack`);
        }
        if (!r.id.startsWith('garage:')) for (const h of garages) if (ps.some((p) => inRing(p, h.footprint))) bad.push(`${at}: in garage ${h.id}`);
      }
    }
    assert.ok(n > 0, `${key} has bays`);
    assert.deepEqual(bad.slice(0, 8), [], `${bad.length} of ${n} bays`);
  });
}
