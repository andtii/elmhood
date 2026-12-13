// Downloads the railway of the line through the region (line.ts) into data/raw/line/osm.json
// (gitignored): its tracks, platforms and the switches and ends of tracks, nothing else.
//   node src/fetch-line.ts   (pnpm fetch-line)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import { loadRegion } from './area.ts';
import { lineRect } from './line.ts';

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const PAD = 800;
const f = frame(loadGrid()), r = lineRect(loadRegion());
const corners = [[r.minX - PAD, r.minZ - PAD], [r.maxX + PAD, r.minZ - PAD], [r.minX - PAD, r.maxZ + PAD], [r.maxX + PAD, r.maxZ + PAD]].map(([x, z]) => f.worldToLonLat(x!, z!));
const s = Math.min(...corners.map((c) => c[1])), n = Math.max(...corners.map((c) => c[1]));
const w = Math.min(...corners.map((c) => c[0])), e = Math.max(...corners.map((c) => c[0]));
const query = `[out:json][timeout:180][bbox:${s},${w},${n},${e}];
(
  way["railway"="rail"];
  way["railway"="platform"]; relation["railway"="platform"];
  node["railway"~"switch|buffer_stop|railway_crossing|station|halt|stop"];
);
(._;>;);
out body qt;`;
const dir = join(RAW, 'line');
mkdirSync(dir, { recursive: true });
for (const url of OVERPASS) {
  console.log(`overpass: ${url}`);
  try {
    const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(query), headers: { 'User-Agent': 'elmhood-pipeline/0.1', 'Content-Type': 'application/x-www-form-urlencoded' } });
    const text = await res.text();
    if (!res.ok || !text.startsWith('{')) { console.warn(`  ${res.status}: ${text.slice(0, 120)}`); continue; }
    const json = JSON.parse(text);
    writeFileSync(join(dir, 'osm.json'), text);
    console.log(`  ok: ${json.elements.length} elements -> data/raw/line/osm.json`);
    process.exit(0);
  } catch (err) { console.warn('  error:', (err as Error).message); }
}
process.exit(1);
