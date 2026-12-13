// Puts the landforms (landforms.ts) on the tiles already built, without the raw data:
// adds each one's lift to the terrain heights of every tile it reaches and names it in the
// tile's head, so running this again changes nothing. A full `pnpm build-tile` makes the same.
//   node src/apply-landforms.ts            every tile
//   node src/apply-landforms.ts -7_+3 ...  only these
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeLines } from './lines.ts';
import { LANDFORMS, lift, landformsIn, type Landform } from '@elmhood/protocol';

type Grid = { step: number; n: number; origin: [number, number]; heights: number[] };

const r2 = (v: number) => Math.round(v * 100) / 100;

/** The tile file's text with the landforms it lacks put on; the same text when it has them all. */
export function applyLandforms(text: string, forms: Landform[] = LANDFORMS): string {
  const tile = JSON.parse(text) as Record<string, unknown>;
  const b = tile.bounds as { minX: number; maxX: number; minZ: number; maxZ: number };
  const had = (tile.landforms as string[] | undefined) ?? [];
  const add = landformsIn(b, forms).filter((f) => !had.includes(f.name));
  if (!add.length) return text;
  for (const g of tile.terrain as Grid[])
    g.heights = g.heights.map((y, k) => {
      const x = g.origin[0] + (k % g.n) * g.step, z = g.origin[1] + Math.floor(k / g.n) * g.step;
      let s = 0;
      for (const f of add) s += lift(f, x, z);
      return s ? r2(y + s) : y;
    });
  const head: Record<string, unknown> = {}, lists: Record<string, unknown[]> = {};
  for (const [k, v] of Object.entries(tile)) {
    if (k === 'landforms') continue;
    if (Array.isArray(v)) lists[k] = v; else head[k] = v;
    if (k === 'dem') head.landforms = [...had, ...add.map((f) => f.name)];
  }
  return writeLines(head, lists);
}

if (import.meta.main) {
  const tiles = join(import.meta.dirname, '../../../town/tiles');
  const only = process.argv.slice(2);
  for (const id of readdirSync(tiles)) {
    if (only.length && !only.includes(id)) continue;
    const f = join(tiles, id, 'tile.gen.json');
    if (!existsSync(f)) continue;
    const before = readFileSync(f, 'utf8'), after = applyLandforms(before);
    if (after === before) continue;
    writeFileSync(f, after);
    console.log(`tile ${id}: ${(JSON.parse(after).landforms as string[]).join(', ')}`);
  }
}
