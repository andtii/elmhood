// The bridges' verdicts in the committed town/far/r*.json are what far-bridges.ts gives now (run
// `node src/build-far-roads.ts --bridges` after the rules, the far blocks, the line or the lakes change).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decksFile, judgeBridges } from './far-bridges.ts';
import type { FarRoad } from './far-roads.ts';

const root = join(import.meta.dirname, '../../..');

test('the committed bridges are judged as the rules judge them now', async () => {
  const committed = new Map<string, FarRoad[]>(), fresh = new Map<string, FarRoad[]>();
  for (const n of readdirSync(join(root, 'town/far'))) if (/^r-?\d+_-?\d+\.json$/.test(n)) {
    const roads = (JSON.parse(readFileSync(join(root, 'town/far', n), 'utf8')) as { roads: FarRoad[] }).roads;
    committed.set(n, roads);
    fresh.set(n, roads.map((r) => ({ ...r })));
  }
  const count = await judgeBridges(fresh, root);
  const said = (r: FarRoad) => JSON.stringify({ b: r.b, y: r.y, s: r.s, d: r.d });
  for (const [n, roads] of committed) roads.forEach((r, i) => assert.equal(said(r), said(fresh.get(n)![i]!), `${n}: road ${i} (${r.k}) is judged otherwise now: node src/build-far-roads.ts --bridges`));
  // the three over the line, the road Älmhult-Diö's among them, all with ramps
  assert.equal(count.over, 3);
  // the decks for the overhead line under them (apps/client/src/world/rail/decks.ts)
  const fresh2 = new Map([...fresh].map(([n, roads]) => [n.slice(1, -5), roads]));
  assert.equal(readFileSync(join(root, 'town/far/decks.json'), 'utf8'), decksFile(fresh2), 'town/far/decks.json is stale: node src/build-far-roads.ts --bridges');
  assert.equal(count.rail, 0);
  assert.ok(count.ground > 35, JSON.stringify(count));
});
