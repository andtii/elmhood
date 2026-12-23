// Every surface laid by hand is in the data of each tile it reaches into: a tile that wasn't built again cuts it straight at its edge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AREA_FIXES } from './area-fixes.ts';
import { clipPolygon } from './clip.ts';
import { TILES } from './paths.ts';
import { tileBounds, tileId } from '../../../packages/protocol/src/grid.ts';

test('a surface laid by hand is in every tile it reaches into', () => {
  const missing: string[] = [], read = new Map<string, string>();
  const data = (id: string) => { let s = read.get(id); if (s === undefined) { const f = join(TILES, id, 'tile.gen.json'); read.set(id, s = existsSync(f) ? readFileSync(f, 'utf8') : ''); } return s; };
  for (const f of AREA_FIXES) {
    if (f.level === 'median') continue;   // (whole in the tile its first point lies in)
    const xs = f.ring.map((p) => p[0]), zs = f.ring.map((p) => p[1]);
    for (let tx = Math.floor(Math.min(...xs) / 250); tx <= Math.floor(Math.max(...xs) / 250); tx++) for (let ty = Math.floor(-Math.max(...zs) / 250); ty <= Math.floor(-Math.min(...zs) / 250); ty++) {
      const id = tileId(tx, ty), t = data(id);
      if (t && clipPolygon(f.ring, tileBounds(tx, ty)).length > 2 && !t.includes(`"id":"${f.id}"`)) missing.push(`${f.id} in ${id}`);
    }
  }
  assert.deepEqual(missing, []);
});
