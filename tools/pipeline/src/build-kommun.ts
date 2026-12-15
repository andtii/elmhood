// town/kommun.gen.json: the border of Älmhults kommun, from OpenStreetMap's boundary relation.
//   node src/build-kommun.ts            take it from the extract (osm-extract.ts) if it isn't in data/raw/kommun.json, and write the file
//   node src/build-kommun.ts --force    take it again
// Deterministic: the same raw file gives the same bytes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Kommun } from '@elmhood/protocol';
import { RAW, TOWN } from './paths.ts';
import { loadExtract } from './osm-extract.ts';
import { frame, loadGrid } from './proj.ts';
import { borderRings, type BorderMember } from './kommun.ts';

const NAME = 'Älmhults kommun', FILE = join(RAW, 'kommun.json');
/** How far (m) the simplified line may lie from OSM's. */
const TOL = 12;

if (!existsSync(FILE) || process.argv.includes('--force')) {
  mkdirSync(RAW, { recursive: true });
  writeFileSync(FILE, loadExtract().pick(null, (type, t) => type === 'relation' && t.boundary === 'administrative' && t.admin_level === '7' && t.name === NAME, 'geom'));
}
const rel = (JSON.parse(readFileSync(FILE, 'utf8')).elements as { type: string; id: number; members: BorderMember[] }[]).filter((e) => e.type === 'relation');
if (rel.length !== 1) throw new Error(`${rel.length} relations named ${NAME}`);
const rings = borderRings(rel[0]!.members, frame(loadGrid()).lonLatToWorld, TOL);
let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
for (const r of rings) for (let i = 0; i < r.length; i += 2) {
  minX = Math.min(minX, r[i]!); maxX = Math.max(maxX, r[i]!); minZ = Math.min(minZ, r[i + 1]!); maxZ = Math.max(maxZ, r[i + 1]!);
}
const out: Kommun = {
  note: `The border of ${NAME} (OSM relation ${rel[0]!.id}), within ${TOL} m: closed rings [x, z, …] in world metres. Read it with inKommun (packages/protocol/src/kommun.ts). Never edit by hand: pnpm build-kommun.`,
  sources: ['© OpenStreetMap contributors (ODbL)'],
  name: NAME, minX, minZ, maxX, maxZ, rings,
};
const { rings: _, ...head } = out;
writeFileSync(join(TOWN, 'kommun.gen.json'), `${JSON.stringify(head).slice(0, -1)},"rings":[\n${rings.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`);
console.log(`${NAME}: ${rings.length} ring(s), ${rings.map((r) => r.length / 2).join(' + ')} points, x ${minX}..${maxX}, z ${minZ}..${maxZ} -> town/kommun.gen.json`);
