// The committed tracks of the towns on the line against the line they were built on: a town's rail.gen.json must be
// built anew when line.gen.json is, or when how a town takes its heights from it changes (rail.ts, buildRailNet).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type XYZ = [number, number, number];
const TOWN = join(import.meta.dirname, '../../../town');
const read = (f: string) => JSON.parse(readFileSync(join(TOWN, f), 'utf8')) as { heights?: string; edges: { pts: XYZ[] }[] };
const FILES = ['rail.gen.json', ...['dio', 'eneryda', 'liatorp'].map((k) => `areas/${k}/rail.gen.json`)].filter((f) => existsSync(join(TOWN, f)));

describe('the towns on the line', () => {
  const line = read('line.gen.json').edges.flatMap((e) => e.pts.slice(1).map((b, i) => [e.pts[i]!, b] as const));
  for (const f of FILES) it(`${f} has the line's heights where its tracks are the line's`, () => {
    const data = read(f), pts = data.edges.flatMap((e) => e.pts);
    assert.equal(data.heights, 'line');
    let on = 0, worst = 0;
    const box = [0, 2].map((k) => [Math.min(...pts.map((p) => p[k]!)) - 1, Math.max(...pts.map((p) => p[k]!)) + 1]);
    const near = line.filter((s) => [0, 2].every((k, i) => Math.max(s[0][k]!, s[1][k]!) > box[i]![0]! && Math.min(s[0][k]!, s[1][k]!) < box[i]![1]!));
    for (const [x, y, z] of pts) for (const [a, b] of near) {
      const dx = b[0] - a[0], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(a[0] + dx * t - x, a[2] + dz * t - z) > 0.1) continue;
      on++; worst = Math.max(worst, Math.abs(a[1] + (b[1] - a[1]) * t - y));
      break;
    }
    assert.ok(on > 50, `${on} points on the line`);
    assert.ok(worst < 0.05, `${worst.toFixed(2)} m off the line`);
  });
});
