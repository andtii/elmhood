// The committed streets.gen.json files are the ones the pipeline would write now (streets-made.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadGrid } from './proj.ts';
import { loadRegion, resolveArea } from './area.ts';
import { ROOT } from './paths.ts';
import { codeOf, made, madeFile, type Made } from './streets-made.ts';

const WHAT: Record<keyof Made, string> = {
  code: 'the pipeline\'s code for the streets', tiles: 'a tile.gen.json', town: 'the places, the bus timetable or the region',
  written: 'a streets.gen.json itself (by hand, or only some of them committed)',
};
const region = loadRegion();
for (const t of region.towns) {
  const area = resolveArea(t.name, loadGrid(), region);
  test(`${t.name}: the streets' data is what the pipeline writes`, () => {
    const was = JSON.parse(readFileSync(madeFile(area), 'utf8')) as Made, now = made(area, region);
    const changed = (Object.keys(WHAT) as (keyof Made)[]).filter((k) => was[k] !== now[k]).map((k) => WHAT[k]);
    assert.deepEqual(changed, [], `changed since: ${changed.join('; ')}. Run pnpm build-streets${area.key ? ` --area ${t.name}` : ''} (all areas: --all) and commit everything it writes`);
  });
}

test('the code it looks at is all the rules', () => {
  const files = codeOf(join(ROOT, 'tools/pipeline/src/build-streets.ts')).map((f) => f.slice(ROOT.length));
  for (const f of ['tools/pipeline/src/streets.ts', 'tools/pipeline/src/signs.ts', 'tools/pipeline/src/street-things.ts', 'tools/pipeline/src/hand-placed.ts', 'tools/pipeline/src/parking-fixes.ts',
    'tools/pipeline/src/roads.ts', 'tools/pipeline/src/line-fixes.ts', 'packages/traffic/src/graph.ts', 'apps/client/src/physics/props/spawn.ts']) assert.ok(files.includes(f), f);
});
