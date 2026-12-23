// town/power.gen.json: the power lines the map has in the kommun, with their masts and poles (power.ts), from OpenStreetMap's extract; the ground under
// each from the far blocks. Deterministic: the same extract gives the same bytes.
//   node src/build-power.ts      (pnpm build-power; needs the extract: pnpm run fetch extract)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodeMid, type MidBlock } from '../../../apps/client/src/world/mid/format.ts';
import { blockHeight } from '../../../apps/client/src/world/light/lightWork.ts';
import { loadBorder, within } from './border.ts';
import { writeLines } from './lines.ts';
import { loadExtract } from './osm-extract.ts';
import { TOWN } from './paths.ts';
import { powerLines } from './power.ts';
import { frame, loadGrid } from './proj.ts';

const { lonLatToWorld } = frame(loadGrid()), border = loadBorder(), blocks = new Map<string, MidBlock>();
const ground = (x: number, z: number) => {
  const id = `${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}`;
  if (!blocks.has(id)) blocks.set(id, decodeMid(new Uint8Array(readFileSync(join(TOWN, 'far', `f${id}.bin`)))));
  return blockHeight(blocks.get(id)!, x, z);
};
const { cut } = loadExtract(), nodes = new Map(cut.nodes.map((n) => [n.id, n]));
const ways = cut.ways.filter((w) => w.tags?.power).map((w) => ({ id: w.id, tags: w.tags, nodes: w.nodes.flatMap((n) => { const p = nodes.get(n); if (!p) return []; const [x, z] = lonLatToWorld(p.lon, p.lat); return [{ x, z, tags: p.tags }]; }) }));
const lines = powerLines(ways, (x, z) => within(border, x, z), ground), all = lines.flatMap((l) => l.at), count = (s: string) => new Set(all.filter((a) => a[3] === s).map((a) => `${a[0]},${a[1]}`)).size;
writeFileSync(join(TOWN, 'power.gen.json'), writeLines({ note: 'The power lines the map has, with their masts and poles (tools/pipeline/src/build-power.ts): x, z, the ground, and what stands there. Never edit by hand.', sources: ['© OpenStreetMap contributors (ODbL)'] }, { lines }));
console.log(`power: ${lines.length} lines on ${count('mast')} masts, ${count('frame')} pairs of poles and ${count('pole')} poles, of ${ways.length} mapped power ways -> town/power.gen.json`);
