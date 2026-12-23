// town/lineside.gen.json: the middle of every track with contact wires over it, all through the region, straightened to a metre and a half: what the woods are kept
// back from (apps/client/src/world/rail/lineside.ts). The client has it from the start; the line itself (town/line.gen.json) is a hundred times as large.
//   node src/build-lineside.ts      (pnpm build-lineside; after pnpm build-line)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { simplify } from './far-roads.ts';
import { writeLines } from './lines.ts';
import { TOWN } from './paths.ts';

type Edge = { electrified: boolean; pts: [x: number, y: number, z: number][] };
/** (as steps it is half as large in the first download) */
function steps(pts: [number, number][]): number[] {
  let [a, b] = [0, 0];
  return pts.flatMap(([x, z]) => { const [p, q] = [Math.round(x), Math.round(z)], step = [p - a, q - b]; [a, b] = [p, q]; return step; });
}
export function linesideFile(line: { edges: Edge[] }): string {
  const lines = line.edges.filter((e) => e.electrified).map((e) => steps(simplify(e.pts.map(([x, , z]) => [x, z]), 1.5)));
  return writeLines({ note: 'The middle of the tracks with contact wires (tools/pipeline/src/build-lineside.ts), whole metres: x and z of the first point, then the steps to the next. Never edit by hand.', sources: ['© OpenStreetMap contributors (ODbL)'] }, { lines });
}
if (process.argv[1]?.endsWith('build-lineside.ts')) {
  const text = linesideFile(JSON.parse(readFileSync(join(TOWN, 'line.gen.json'), 'utf8')));
  writeFileSync(join(TOWN, 'lineside.gen.json'), text);
  console.log(`lineside: ${(JSON.parse(text) as { lines: number[][] }).lines.length} tracks, ${(text.length / 1024).toFixed(1)} kB -> town/lineside.gen.json`);
}
