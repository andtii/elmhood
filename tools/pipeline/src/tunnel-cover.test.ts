import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { covers, tunnelCover, type CoverIn } from './tunnel-cover.ts';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { sampleGrid } from '../../../packages/protocol/src/gridHeight.ts';
import { tileId } from '../../../packages/protocol/src/grid.ts';
import type { RoadEdge } from './roads.ts';
import type { XZ } from './osm.ts';

const edge = (id: string, from: string, to: string, pts: XZ[], more: Partial<RoadEdge> = {}): RoadEdge =>
  ({ id: `${id}:0`, way: id, from, to, kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 40, width: 6, pts, name: 'Gatan', ...more });
const path = (id: string, pts: XZ[], tunnel = false): RoadEdge => edge(id, `${id}a`, `${id}b`, pts, { kind: 'path', drivable: false, width: 2, name: undefined, ...(tunnel ? { tunnel: true } : {}) });
/** A street along x at z = 0, rising 2 %, over a tunnel along z at x = 0 from z = -8 to 8, whose trench, 3 m deep and 5 m to a side, runs the whole way. */
const STREET = edge('s', 'p', 'q', [[-200, 0], [200, 0]]), TUNNEL = path('t', [[0, -8], [0, 8]], true);
const slope = (x: number) => 100 + 0.02 * x, ground = (x: number) => slope(x) - 3 * Math.max(0, Math.min(1, (7 - Math.abs(x)) / 4));
const cover = (more: Partial<CoverIn> = {}) => { const f = tunnelCover({ edges: [STREET, TUNNEL], height: ground, graded: new Set(), ...more }); return (x: number, z: number) => f(x, z, ground(x)); };

describe('the ground over a tunnel', () => {
  it('carries the street straight over, with its kerbs', () => {
    const y = cover();
    for (let x = -60; x <= 60; x++) for (const z of [-6, -3, 0, 3, 6]) assert.ok(Math.abs(y(x, z) - slope(x)) < 0.05, `${x},${z}: ${y(x, z) - slope(x)}`);
  });
  it('leaves the trench open outside the tunnel\'s mouths, and all else as measured', () => {
    const y = cover();
    for (const z of [-40, -20, -13, 13, 20, 40]) for (let x = -10; x <= 10; x++) assert.equal(y(x, z), ground(x), `${x},${z}`);
    for (let x = 16; x < 60; x += 4) for (const z of [-9, 0, 9]) assert.equal(y(x, z), ground(x));
  });
  it('is only ever lifted, and gives the same again on ground it has lifted', () => {
    const once = cover(), twice = tunnelCover({ edges: [STREET, TUNNEL], height: once, graded: new Set() });
    for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) {
      assert.ok(once(x, z) >= ground(x));
      assert.ok(Math.abs(twice(x, z, once(x, z)) - once(x, z)) < 0.05);
    }
  });
  it('never comes over a house\'s floor', () => {
    const y = cover({ houses: [{ footprint: [[-3, 5], [3, 5], [3, 12], [-3, 12]], base: 98 }] });
    for (let x = -3; x <= 3; x++) for (const z of [5, 6, 7]) assert.ok(y(x, z) <= Math.max(98, ground(x)) + 1e-9, `${x},${z}: ${y(x, z)}`);
  });
  it('follows the street through a junction by the tunnel, and where it parts in two', () => {
    const near = [edge('a', 'p', 'm', [[-200, 0], [3, 0]]), edge('b', 'm', 'q', [[3, 0], [200, 4]]), edge('c', 'm', 'r', [[3, 0], [200, -40]]), edge('side', 'm', 'z', [[3, 0], [3, 90]], { name: 'Annan' })];
    const y = cover({ edges: [...near, TUNNEL] });
    assert.ok(Math.abs(y(0, 0) - slope(0)) < 0.1, `${y(0, 0)}`);
  });
  it('is not touched for a bridge, a ramp, a path, or a street that doesn\'t dip', () => {
    const none = (edges: RoadEdge[], more: Partial<CoverIn> = {}) => assert.deepEqual(covers({ edges, height: ground, graded: new Set(), ...more }), []);
    none([{ ...STREET, bridge: true }, TUNNEL]);
    none([STREET, TUNNEL], { graded: new Set(['s:0']) });
    none([path('w', [[-50, 0], [50, 0]]), TUNNEL]);
    none([STREET, TUNNEL], { height: slope });
    none([STREET, path('t', [[0, 20], [0, 40]], true)]);
  });
});

describe('the tiles as they are built', () => {
  const TOWN = join(import.meta.dirname, '../../../town'), json = (f: string) => (existsSync(join(TOWN, f)) ? JSON.parse(readFileSync(join(TOWN, f), 'utf8')) : null);
  const tiles = new Map<string, { terrain: Parameters<typeof sampleGrid>[0][]; roads: { edge: string; h?: number[] }[] } | null>();
  const at = (x: number, z: number) => { const id = tileId(Math.floor(x / 250), Math.floor(-z / 250)); if (!tiles.has(id)) tiles.set(id, json(`tiles/${id}/tile.gen.json`)); return tiles.get(id)!; };
  const height = (x: number, z: number) => { const t = at(x, z); return t ? sampleGrid(t.terrain[0]!, x, z) : NaN; };
  for (const f of ['roads.gen.json', ...readdirSync(join(TOWN, 'areas')).map((a) => `areas/${a}/roads.gen.json`)]) it(`${f}: no street dips into the trench of a tunnel under it`, () => {
    const edges = (json(f)?.edges ?? []) as RoadEdge[], graded = new Set<string>();
    if (!edges.some((e) => e.tunnel)) return;
    for (const e of edges) for (const p of e.pts) for (const r of at(p[0], p[1])?.roads ?? []) if (r.h) graded.add(r.edge);
    assert.deepEqual(covers({ edges, height, graded }).map((c) => `${c.at.map(Math.round)}: ${c.deep.toFixed(1)} m`), []);
  });
});
