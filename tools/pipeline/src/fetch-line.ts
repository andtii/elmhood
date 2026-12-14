// Takes the railway of the line through the region (line.ts) out of the extract (osm-extract.ts) into data/raw/line/osm.json
// (gitignored): its tracks, platforms and the switches and ends of tracks, nothing else.
//   node src/fetch-line.ts   (pnpm fetch-line)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { degrees, loadExtract } from './osm-extract.ts';
import { loadRegion } from './area.ts';
import { lineRect } from './line.ts';

const PAD = 800;
const r = lineRect(loadRegion()), box = degrees({ minX: r.minX - PAD, maxX: r.maxX + PAD, minZ: r.minZ - PAD, maxZ: r.maxZ + PAD });
const text = loadExtract().pick(box, (type, t) => (type === 'way' && t.railway === 'rail') || (type !== 'node' && t.railway === 'platform')
  || (type === 'node' && /switch|buffer_stop|railway_crossing|station|halt|stop/.test(t.railway ?? '')));
const dir = join(RAW, 'line');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'osm.json'), text);
console.log(`line: ${JSON.parse(text).elements.length} elements -> data/raw/line/osm.json`);
