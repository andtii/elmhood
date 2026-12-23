// Which home streets are drawn narrower than our guess, since front doors would open onto the asphalt: the map says of hardly any street how wide it is, and
// two lanes of 3.25 m is wide for a street of villas. What is found is written to packages/protocol/src/streetsNarrow.ts (pavements.ts lays it on the tiles'
// roads), a whole street at a time. Run it by hand, when many houses or streets have changed:
//
//   node tools/scripts/countNarrow.ts           writes the file
//   node tools/scripts/countNarrow.ts --list    shows each street, its doors nearest the asphalt, before and after
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildingFacade, frontDoor, houseLook, isHouse } from '../../packages/town-kit/src/index.ts';
import { lineDist, nearestOnSeg } from '../../packages/protocol/src/segment.ts';
import { GUESSED, NARROW } from '../../packages/protocol/src/pavements.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { genOf, loadedTile } from './loadedTiles.ts';
import { townTileIds } from './midblocks.ts';
import { townOfTile } from '../../apps/client/src/world/stream/towns.ts';
import { json } from './loadedTiles.ts';

/** Less room than this between a front door and the asphalt it looks at (m) is too little: a step and somebody on it. */
const ROOM = 1.5;
/** A door looks at a street this straight (the cosine), and is no farther from its middle (m). */
const FACES = 0.7, NEAR = 15;
/** Bays painted along a street need the width it was painted for: none so near its edge (m). */
const BAY = 2;

export type Close = { town: string; street?: string; way: string; home: string; room: number; x: number; z: number };

/** Each home whose front door looks at a home street of a guessed width, with how far the door is from that. */
export function doorsBy(root: string): { close: Close[]; bays: Set<string> } {
  const towns = json<{ towns: Parameters<typeof townOfTile>[0] }>(join(root, 'town/region.json'))!.towns, close: Close[] = [], bays = new Set<string>();
  for (const id of townTileIds(root)) {
    const l = loadedTile(root, id), gen = genOf(root, id);
    if (!l || !gen) continue;
    const { t, hand, streets } = l, town = townOfTile(towns, t.tx, t.ty) || 'almhult', site = siteOf(t), roads = gen.roads.filter((r) => r.pts.length > 1 && !r.h && !r.bridge && !r.tunnel);
    const guessed = roads.filter((r) => GUESSED(r)), key = (r: (typeof roads)[0]) => `${town} ${r.name ?? r.edge.split(':')[0]}`;
    for (const b of streets?.bays ?? []) for (const [x, z] of b.at) for (const r of guessed) if (lineDist(r.pts, x!, z!) - r.width / 2 < BAY + b.w / 2) bays.add(key(r));
    for (const b of t.buildings) {
      if (!isHouse(b) || hand.has(b.id)) continue;
      const f = buildingFacade(b, { ...site.door(b), style: houseLook(b).style }), d = f && frontDoor(b, f);
      if (!d) continue;
      const best = roads.filter((r) => /residential|unclassified|living_street|service|tertiary|secondary/.test(r.kind)).flatMap((r) => r.pts.slice(1).map((q, i) => ({ r, ...nearestOnSeg(d.x, d.z, r.pts[i]!, q) })))
        .filter((n) => n.d < NEAR && ((n.q[0] - d.x) * d.nx + (n.q[1] - d.z) * d.nz) / (n.d || 1) > FACES).sort((p, q) => p.d - p.r.width / 2 - (q.d - q.r.width / 2))[0];
      if (best && GUESSED(best.r)) close.push({ town, street: best.r.name, way: best.r.edge.split(':')[0]!, home: b.id, room: best.d - best.r.width / 2, x: d.x, z: d.z });
    }
  }
  return { close, bays };
}

const keyOf = (c: Close) => `${c.town} ${c.street ?? c.way}`;
/** The streets to draw narrower. */
export function narrowStreets({ close, bays }: ReturnType<typeof doorsBy>): string[] {
  return [...new Set(close.filter((c) => c.room < ROOM && !bays.has(keyOf(c))).map(keyOf))].sort();
}

export const asFile = (l: readonly string[]) => `// Written by tools/scripts/countNarrow.ts - do not edit: the home streets that are narrower than our guess, as front doors would open onto their asphalt; each as
// its town's key and its name, or the map's way for one without. Nobody has measured these: a \`width\` in pavementsSeen.ts wins.
export const STREETS_NARROW: ReadonlySet<string> = new Set([
${l.map((s) => `  '${s}',\n`).join('')}]);
`;

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const root = resolve(import.meta.dirname, '../..'), all = doorsBy(root), l = narrowStreets(all), more = (GUESSED.width - NARROW) / 2;
  if (process.argv.includes('--list')) {
    const under = (m: number, add: number) => all.close.filter((c) => c.room + (l.includes(keyOf(c)) ? add : 0) < m).length;
    for (const s of l) console.log(`${s}: ${all.close.filter((c) => keyOf(c) === s && c.room < ROOM).map((c) => `${c.home} ${c.room.toFixed(1)} m ?pos=${Math.round(c.x)},${Math.round(c.z)}`).join('; ')}`);
    console.log(`left out for the bays along them: ${[...new Set(all.close.filter((c) => c.room < ROOM && all.bays.has(keyOf(c))).map(keyOf))].join(', ') || 'none'}`);
    for (const m of [0, 0.5, 1, 1.5, 2]) console.log(`doors with less than ${m} m: ${under(m, 0)} before, ${under(m, more)} after`);
  } else writeFileSync(join(root, 'packages/protocol/src/streetsNarrow.ts'), asFile(l));
}
