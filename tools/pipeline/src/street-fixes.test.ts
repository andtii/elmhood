import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadGraph } from './roads.ts';
import type { OsmData } from './osm.ts';

test('a fix may be of one stretch of a street: Almgårdsvägen is a street but for its lane', () => {
  // five nodes in a line, a path from each of the three in the middle: four stretches
  const at = [0, 1, 2, 3, 4], pos = new Map([...at.map((k): [number, [number, number]] => [k, [k * 30, 0]]), ...[1, 2, 3].map((k): [number, [number, number]] => [k + 10, [k * 30, 40]])]);
  const way = (id: string, highway: string, nodes: number[]) => ({ id, tags: { highway }, nodes, pts: nodes.map((n) => pos.get(n)!) });
  const osm = { nodePos: pos, points: [], areas: [], ways: [way('w552103039', 'residential', at), ...[1, 2, 3].map((k) => way(`w${k}`, 'footway', [k, k + 10]))] } as unknown as OsmData;
  const street = buildRoadGraph(osm).edges.filter((e) => e.way === 'w552103039');
  assert.deepEqual(street.map((e) => [e.id.split(':')[1], e.kind, e.width]), [['0', 'residential', 6.5], ['1', 'residential', 6.5], ['2', 'service', 3], ['3', 'residential', 6.5]]);
});
