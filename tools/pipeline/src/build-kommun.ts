// town/kommun.gen.json: the border of Älmhults kommun, from OpenStreetMap's boundary relation.
//   node src/build-kommun.ts            fetch it if it isn't in data/raw/kommun.json, and write the file
//   node src/build-kommun.ts --force    fetch it again
// Deterministic: the same raw file gives the same bytes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Kommun } from '@elmhood/protocol';
import { RAW, TOWN } from './paths.ts';
import { frame, loadGrid } from './proj.ts';
import { borderRings, type BorderMember } from './kommun.ts';

const NAME = 'Älmhults kommun', FILE = join(RAW, 'kommun.json');
/** How far (m) the simplified line may lie from OSM's. */
const TOL = 12;
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const QUERY = `[out:json][timeout:120];relation["boundary"="administrative"]["admin_level"="7"]["name"="${NAME}"];out geom;`;

async function fetchIt() {
  for (const url of OVERPASS) {
    console.log('overpass:', url);
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'User-Agent': 'boundary-fetch/1.0', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(QUERY) });
      const text = await res.text();
      if (!res.ok || !text.trimStart().startsWith('{') || !JSON.parse(text).elements?.length) { console.warn('  failed:', res.status, text.slice(0, 160).replace(/\s+/g, ' ')); continue; }
      mkdirSync(RAW, { recursive: true });
      writeFileSync(FILE, text);
      return;
    } catch (e) { console.warn('  error:', (e as Error).message); }
  }
  throw new Error('all Overpass endpoints failed; try again later');
}

if (!existsSync(FILE) || process.argv.includes('--force')) await fetchIt();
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
