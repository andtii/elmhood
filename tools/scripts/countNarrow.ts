// Which home streets are drawn narrower than our guess, since front doors would open onto the asphalt: the map says of hardly any street how wide it is, and
// two lanes of 3.25 m is wide for a street of villas. What is found is written to packages/protocol/src/streetsNarrow.ts (pavements.ts lays it on the tiles'
// roads), a whole street at a time. Run it by hand, when many houses or streets have changed:
//
//   node tools/scripts/countNarrow.ts           writes the file
//   node tools/scripts/countNarrow.ts --list    shows each street, its doors nearest the asphalt, before and after
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildingFacade, frontDoor, houseLook, isHouse } from '../../packages/town-kit/src/index.ts';
import { lineDist, nearestOnSeg, segDist } from '../../packages/protocol/src/segment.ts';
import { GUESSED, NARROW } from '../../packages/protocol/src/pavements.ts';
import { STREETS_NARROW } from '../../packages/protocol/src/streetsNarrow.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { genOf, json, loadedTile } from './loadedTiles.ts';
import { townTileIds } from './midblocks.ts';
import type { XZ } from '../../packages/protocol/src/street.ts';
import { townOfTile } from '../../apps/client/src/world/stream/towns.ts';

/** Less room than this between a front door and the asphalt it looks at (m) is too little: a step and somebody on it. */
const ROOM = 1.5;
/** A door looks at a street this straight (the cosine), and is no farther from its middle (m). */
const FACES = 0.7, NEAR = 15;
/** Bays painted along a street need the width it was painted for: none so near its edge (m). */
const BAY = 2;
/** A bus is wider than the cars such a street is as wide as: none drives along it, this near its middle (m), this straight along it (the cosine). */
const BUS = 3, ALONG = 0.9;

/** Every stretch a bus of a town or between the towns drives. */
function busWays(root: string): [XZ, XZ][] {
  const dir = (d: string) => (existsSync(join(root, d)) ? readdirSync(join(root, d)) : []);
  return ['town/buses.json', ...dir('town/areas').map((k) => `town/areas/${k}/buses.json`), ...dir('town/bus-lines').map((f) => `town/bus-lines/${f}`)].flatMap((f) => json<{ shapes: { pts: number[] }[] }>(join(root, f))?.shapes ?? [])
    .flatMap(({ pts }) => Array.from({ length: pts.length / 2 - 1 }, (_, i): [XZ, XZ] => [[pts[2 * i]!, pts[2 * i + 1]!], [pts[2 * i + 2]!, pts[2 * i + 3]!]]));
}

export type Close = { town: string; street?: string; way: string; home: string; room: number; x: number; z: number };

/** Each home whose front door looks at a home street of a guessed width, with how far the door is from that, when the streets `narrow` are drawn narrower: a door may move with them. */
export function doorsBy(root: string, narrow: readonly string[] = []): { close: Close[]; bays: Set<string>; buses: Set<string> } {
  const list = STREETS_NARROW as Set<string>;
  list.clear();
  for (const s of narrow) list.add(s);
  const towns = json<{ towns: Parameters<typeof townOfTile>[0] }>(join(root, 'town/region.json'))!.towns, close: Close[] = [], bays = new Set<string>(), buses = new Set<string>(), ways = busWays(root);
  for (const id of townTileIds(root)) {
    const l = loadedTile(root, id), gen = genOf(root, id);
    if (!l || !gen) continue;
    const { t, hand, streets } = l, town = townOfTile(towns, t.tx, t.ty) || 'almhult', site = siteOf(t), roads = gen.roads.filter((r) => r.pts.length > 1 && !r.h && !r.bridge && !r.tunnel);
    const guessed = roads.filter((r) => GUESSED(r)), key = (r: (typeof roads)[0]) => `${town} ${r.name ?? r.edge.split(':')[0]}`;
    for (const b of streets?.bays ?? []) for (const [x, z] of b.at) for (const r of guessed) if (lineDist(r.pts, x!, z!) - r.width / 2 < BAY + b.w / 2) bays.add(key(r));
    const { minX, maxX, minZ, maxZ } = t.bounds, here = ways.filter(([a, b]) => Math.max(a[0], b[0]) > minX - BUS && Math.min(a[0], b[0]) < maxX + BUS && Math.max(a[1], b[1]) > minZ - BUS && Math.min(a[1], b[1]) < maxZ + BUS);
    for (const r of guessed) if (r.pts.slice(1).some((q, i) => { const p = r.pts[i]!, mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, l = Math.hypot(q[0] - p[0], q[1] - p[1]); return here.some(([a, b]) => segDist(mx, mz, a, b) < BUS && Math.abs((b[0] - a[0]) * (q[0] - p[0]) + (b[1] - a[1]) * (q[1] - p[1])) > ALONG * l * Math.hypot(b[0] - a[0], b[1] - a[1])); })) buses.add(key(r));
    for (const b of t.buildings) {
      if (!isHouse(b) || hand.has(b.id)) continue;
      const f = buildingFacade(b, { ...site.door(b), style: houseLook(b).style }), d = f && frontDoor(b, f);
      if (!d) continue;
      const best = roads.filter((r) => /residential|unclassified|living_street|service|tertiary|secondary/.test(r.kind)).flatMap((r) => r.pts.slice(1).map((q, i) => ({ r, ...nearestOnSeg(d.x, d.z, r.pts[i]!, q) })))
        .filter((n) => n.d < NEAR && ((n.q[0] - d.x) * d.nx + (n.q[1] - d.z) * d.nz) / (n.d || 1) > FACES).sort((p, q) => p.d - p.r.width / 2 - (q.d - q.r.width / 2))[0];
      if (best && GUESSED(best.r)) close.push({ town, street: best.r.name, way: best.r.edge.split(':')[0]!, home: b.id, room: best.d - (list.has(key(best.r)) ? NARROW : best.r.width) / 2, x: d.x, z: d.z });
    }
  }
  return { close, bays, buses };
}

const keyOf = (c: Close) => `${c.town} ${c.street ?? c.way}`;
/** The streets to draw narrower. */
export function narrowStreets({ close, bays, buses }: ReturnType<typeof doorsBy>): string[] {
  return [...new Set(close.filter((c) => c.room < ROOM && !bays.has(keyOf(c)) && !buses.has(keyOf(c))).map(keyOf))].sort();
}

export const asFile = (l: readonly string[]) => `// Written by tools/scripts/countNarrow.ts - do not edit: the home streets that are narrower than our guess, as front doors would open onto their asphalt; each as
// its town's key and its name, or the map's way for one without. Nobody has measured these: a \`width\` in pavementsSeen.ts wins.
export const STREETS_NARROW: ReadonlySet<string> = new Set([
${l.map((s) => `  '${s}',\n`).join('')}]);
`;

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const root = resolve(import.meta.dirname, '../..'), all = doorsBy(root), l = narrowStreets(all);
  if (process.argv.includes('--list')) {
    const after = doorsBy(root, l), under = (m: number, a: typeof all) => a.close.filter((c) => c.room < m).length;
    for (const s of l) console.log(`${s}: ${all.close.filter((c) => keyOf(c) === s && c.room < ROOM).map((c) => `${c.home} ${c.room.toFixed(1)} m ?pos=${Math.round(c.x)},${Math.round(c.z)}`).join('; ')}`);
    for (const [why, by] of [['the bays along them', all.bays], ['the buses in them', all.buses]] as const) console.log(`left out for ${why}: ${[...new Set(all.close.filter((c) => c.room < ROOM && by.has(keyOf(c))).map(keyOf))].join(', ') || 'none'}`);
    for (const m of [0, 0.5, 1, 1.5, 2]) console.log(`doors with less than ${m} m: ${under(m, all)} before, ${under(m, after)} after`);
  } else writeFileSync(join(root, 'packages/protocol/src/streetsNarrow.ts'), asFile(l));
}
