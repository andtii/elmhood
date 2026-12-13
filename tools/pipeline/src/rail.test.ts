// What makes a stop, and which way a portal leads (rail.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numberedPlatforms, type RailEdge } from './rail.ts';
import type { XZ } from './osm.ts';

const sq = (x: number, z: number): XZ[] => [[x - 2, z - 60], [x + 2, z - 60], [x + 2, z + 60], [x - 2, z + 60]];
const track = (x: number) => ({ id: `t${x}`, way: 'w', from: 'a', to: 'b', kind: 'main', electrified: true, len: 200, pts: [[x, 140, -100], [x, 140, 100]] }) as unknown as RailEdge;
const edges = [track(-3.5), track(13.5)];

test('platforms with OSM refs make stops as they always did, and only they', () => {
  const all = [{ outer: sq(10, 0), tags: { railway: 'platform', ref: '2' } }, { outer: sq(0, 0), tags: { railway: 'platform', ref: '1' } }, { outer: sq(30, 0), tags: { railway: 'platform' } }];
  assert.deepEqual(numberedPlatforms(all, edges).map((p) => p.ref), ['1', '2']);
});

test('a station where no platform has a ref numbers those along a track 1, 2 … from the east', () => {
  const all = [{ outer: sq(0, 0), tags: { railway: 'platform' } }, { outer: sq(10, 0), tags: { railway: 'platform' } }, { outer: sq(300, 0), tags: { railway: 'platform' } }];
  const at = [{ name: 'Diö', p: [5, 0] as XZ }];
  assert.deepEqual(numberedPlatforms(all, edges, at).map((p) => [p.ref, p.pl.outer[0]![0], p.station]), [['1', 8, 'Diö'], ['2', -2, 'Diö']]);
  assert.deepEqual(numberedPlatforms(all, edges, [{ name: 'Osby', p: [9000, 0] }]), [], 'near no station: OSM refs only');
  assert.deepEqual(numberedPlatforms(all, edges).map((p) => p.ref), ['1', '2'], 'no station known at all: they are one');
});

test('on one graph with several stations each numbers its own platforms', () => {
  const far = 9000, t2 = [track(-3.5), track(13.5), track(far - 3.5), track(far + 13.5)];
  const all = [
    { outer: sq(0, 0), tags: { railway: 'platform', ref: '1' } }, { outer: sq(10, 0), tags: { railway: 'platform', ref: '2' } },
    { outer: sq(far, 0), tags: { railway: 'platform' } }, { outer: sq(far + 10, 0), tags: { railway: 'platform' } },
  ];
  const at = [{ name: 'Älmhult', p: [0, 0] as XZ }, { name: 'Killeberg', p: [far, 0] as XZ }];
  assert.deepEqual(numberedPlatforms(all, t2, at).map((p) => [p.station, p.ref]), [['Killeberg', '1'], ['Killeberg', '2'], ['Älmhult', '1'], ['Älmhult', '2']]);
});

test('the towns\' committed tracks: Diö stops on two numbered platforms, and each portal leads the way it lies', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { TOWN } = await import('./paths.ts');
  const region = JSON.parse(readFileSync(join(TOWN, 'region.json'), 'utf8')) as { towns: { name: string; z: number }[] };
  for (const [key, name] of [['dio', 'Diö'], ['liatorp', 'Liatorp']]) {
    const r = JSON.parse(readFileSync(join(TOWN, 'areas', key!, 'rail.gen.json'), 'utf8'));
    const cz = region.towns.find((t) => t.name === name)!.z;
    for (const p of r.portals) {
      const n = r.nodes.find((x: { id: string }) => x.id === p.node);
      assert.equal(p.side, n.z < cz ? 'N' : 'S', `${key} ${p.node}`);
    }
    assert.ok(r.portals.some((p: { side: string }) => p.side === 'N') && r.portals.some((p: { side: string }) => p.side === 'S'), key);
  }
  const dio = JSON.parse(readFileSync(join(TOWN, 'areas', 'dio', 'rail.gen.json'), 'utf8'));
  assert.deepEqual(dio.stops.map((s: { platform: string; tracks: string[] }) => [s.platform, s.tracks]), [['1', ['1']], ['2', ['2']]]);
});

test('Älmhult\'s committed tracks agree with the rules as they now are (built with centre 0 and its platforms\' refs)', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { TOWN } = await import('./paths.ts');
  const r = JSON.parse(readFileSync(join(TOWN, 'rail.gen.json'), 'utf8'));
  for (const p of r.portals) assert.equal(p.side, r.nodes.find((x: { id: string }) => x.id === p.node).z < 0 ? 'N' : 'S', p.node);
  assert.deepEqual(r.stops.map((s: { platform: string; tracks: string[] }) => [s.platform, s.tracks]), [['1', ['1', '20']], ['2', ['2', '3']]]);
});
