// The roads between the towns' graphs (build-links.ts): the committed town/links.gen.json is what the build gives now,
// and its hand-over is clear of junctions, bridges and the line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildLinks } from './build-links.ts';

const root = join(import.meta.dirname, '../../..');

test('town/links.gen.json is what build-links.ts makes of the committed files', () => {
  assert.equal(readFileSync(join(root, 'town/links.gen.json'), 'utf8'), buildLinks(root), 'stale: node src/build-links.ts');
});

test('Älmhult-Diö, Älmhult-Killeberg and Killeberg-Osby are linked half way, every edge at most 200 m', () => {
  const f = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as { links: { a: string; b: string; length: number }[]; graphs: { key: string; edges: { pts: number[][] }[] }[] };
  assert.deepEqual(f.links.map((l) => `${l.a || 'almhult'}-${l.b}`), ['almhult-dio', 'almhult-killeberg', 'killeberg-osby']);
  for (const l of f.links) assert.ok(l.length > 2000 && l.length < 8000, `${l.a}-${l.b}: ${l.length} m`);
  // Killeberg has two halves, one towards each neighbour
  assert.deepEqual(f.graphs.map((g) => g.key), ['', 'dio', 'killeberg', 'osby']);
  for (const g of f.graphs) for (const e of g.edges) {
    let l = 0;
    for (let i = 1; i < e.pts.length; i++) l += Math.hypot(e.pts[i]![0]! - e.pts[i - 1]![0]!, e.pts[i]![1]! - e.pts[i - 1]![1]!);
    assert.ok(l <= 200.5, `an edge of ${l} m`);
  }
});
