// How Lantmäteriet's ground lies against what the game is built on now: for each town the difference under its
// tiles, along the line the rails, at its level crossings how far the bed lies under the road, and the lakes.
// Reads data/raw/lm/dem (pnpm run fetch lm) and the committed files; writes nothing. The numbers in
// docs/design/lm-ground.md are its own.
//   node src/ground-report.ts
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lmDem } from './dem.ts';
import { loadGrid } from './proj.ts';
import { loadRegion } from './area.ts';
import { TOWN } from './paths.ts';
import { decodeMid } from '../../../apps/client/src/world/mid/format.ts';

type P3 = [number, number, number];
const json = (f: string) => JSON.parse(readFileSync(join(TOWN, f), 'utf8'));
const dem = lmDem(loadGrid()), region = loadRegion();

/** Of some differences: their middle, the 5 and 95 per cent, the most either way. */
export function spread(v: number[]) {
  const s = [...v].sort((a, b) => a - b), q = (f: number) => s[Math.min(s.length - 1, Math.floor(s.length * f))]!;
  return { n: s.length, low: s[0]!, p5: q(0.05), mid: q(0.5), p95: q(0.95), high: s[s.length - 1]! };
}
const say = (name: string, v: number[]) => { if (!v.length) return; const s = spread(v); console.log(`${name.padEnd(34)} ${String(s.n).padStart(7)}  middle ${s.mid.toFixed(2)}, 90 % within ${s.p5.toFixed(2)}..${s.p95.toFixed(2)}, all within ${s.low.toFixed(2)}..${s.high.toFixed(2)} m`); };

console.log('Lantmäteriet minus the game now, under the tiles (every 10 m):');
const tiles = readdirSync(join(TOWN, 'tiles')).filter((d) => existsSync(join(TOWN, 'tiles', d, 'tile.gen.json')));
const by = new Map<string, number[]>(region.towns.map((t) => [t.name, []]));
for (const id of tiles) {
  const g = json(`tiles/${id}/tile.gen.json`).terrain[0] as { step: number; n: number; origin: [number, number]; heights: number[] };
  const [ox, oz] = g.origin, t = region.towns.find((b) => ox + 125 >= b.minX && ox + 125 < b.maxX && oz + 125 >= b.minZ && oz + 125 < b.maxZ);
  if (t) for (let j = 0; j < g.n; j += 2) for (let i = 0; i < g.n; i += 2) by.get(t.name)!.push(dem.height(ox + i * g.step, oz + j * g.step) - g.heights[j * g.n + i]!);
}
for (const [name, v] of by) say(name, v);

console.log('\nand under the far blocks (every 100 m):');
const far: number[] = [];
for (const f of readdirSync(join(TOWN, 'far'))) {
  if (!/^f.*\.bin$/.test(f)) continue;
  const b = decodeMid(new Uint8Array(readFileSync(join(TOWN, 'far', f)))), s = b.size / (b.n - 1);
  for (let j = 0; j < b.n; j += 2) for (let i = 0; i < b.n; i += 2) far.push(dem.height(b.bx * b.size + i * s, -(b.by + 1) * b.size + j * s) - b.heights[j * b.n + i]!);
}
say('the region', far);

console.log('\nThe bed in the middle of the main tracks minus the rails now:');
const edges = json('line.gen.json').edges as { id: string; kind: string; pts: P3[] }[], main = edges.filter((e) => e.kind === 'main');
say('the whole line', main.flatMap((e) => e.pts.map((p) => dem.height(p[0], p[2]) - p[1])));
for (const t of region.towns) say(t.name, main.flatMap((e) => e.pts.filter((p) => p[0] >= t.minX && p[0] < t.maxX && p[2] >= t.minZ && p[2] < t.maxZ).map((p) => dem.height(p[0], p[2]) - p[1])));

// a level crossing: a road over a track at the rails' height. The bed 12 to 25 m to either side, straight between,
// against the ground in the middle of the crossing is how far the top of the rail stands over the bed.
console.log('\nLevel crossings: the road in the track over the bed beside it (the rail over the bed):');
const roads: [number, number][][] = [];
for (const f of ['roads.gen.json', ...readdirSync(join(TOWN, 'areas')).map((a) => `areas/${a}/roads.gen.json`)]) for (const e of json(f).edges as { pts: [number, number][]; bridge?: boolean; tunnel?: boolean }[]) roads.push(e.pts);
for (const f of readdirSync(join(TOWN, 'far'))) if (/^r.*\.json$/.test(f)) for (const r of json(`far/${f}`).roads as { p: number[]; b?: string }[]) if (!r.b) roads.push(Array.from({ length: r.p.length / 2 }, (_, i) => [r.p[i * 2]! / 10, r.p[i * 2 + 1]! / 10]));
const seen: number[] = [];
for (const e of edges) {
  const c = [0];
  for (let i = 1; i < e.pts.length; i++) c.push(c[i - 1]! + Math.hypot(e.pts[i]![0] - e.pts[i - 1]![0], e.pts[i]![2] - e.pts[i - 1]![2]));
  const at = (s: number) => { let i = 0; while (i < c.length - 2 && c[i + 1]! < s) i++; const u = (s - c[i]!) / (c[i + 1]! - c[i]! || 1), a = e.pts[i]!, b = e.pts[i + 1]!; return dem.height(a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u); };
  for (const r of roads) for (let k = 1; k < r.length; k++) for (let i = 1; i < e.pts.length; i++) {
    const [ax, , az] = e.pts[i - 1]!, [bx, , bz] = e.pts[i]!, [px, pz] = r[k - 1]!, [qx, qz] = r[k]!;
    const d = (bx - ax) * (qz - pz) - (bz - az) * (qx - px); if (!d) continue;
    const u = ((px - ax) * (qz - pz) - (pz - az) * (qx - px)) / d, v = ((px - ax) * (bz - az) - (pz - az) * (bx - ax)) / d;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
    const s = c[i - 1]! + (c[i]! - c[i - 1]!) * u;
    if (s < 25 || s > c[c.length - 1]! - 25) continue;
    const side = [-25, -20, -16, -12, 12, 16, 20, 25].map((o) => at(s + o)), up = (at(s - 1) + at(s) + at(s + 1)) / 3 - side.reduce((a, b) => a + b, 0) / side.length;
    console.log(`  ${e.id} (${e.kind}) at ${(ax + (bx - ax) * u).toFixed(0)}, ${(az + (bz - az) * u).toFixed(0)}: ${up.toFixed(2)} m, the bed ${at(s).toFixed(2)}`);
    if (Math.abs(up) < 0.6) seen.push(up);
  }
}
say('level crossings', seen);

console.log('\nLakes: their level now, Lantmäteriet\'s in the middle of them:');
for (const [x, z, name] of [[1500, -5500, 'Möckeln'], [600, -3400, 'Möckeln, south'], [1800, -8500, 'Möckeln, north'], [-9400, 19700, 'Osbysjön']] as const) console.log(`  ${name}: ${dem.height(x, z).toFixed(2)} at ${x}, ${z}`);
