import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { streetEdges } from './frontage.ts';
import { GUESSED, NARROW, pavementsOf, pavementsOn, sidewalkOf, type SeenPavement } from './pavements.ts';
import { PAVEMENTS_SEEN } from './pavementsSeen.ts';
import { STREETS_NARROW } from './streetsNarrow.ts';
import type { XZ } from './street.ts';

const DRIVES = new Set(['residential']);
const road = (pts: XZ[], more = {}) => ({ edge: 'w1:0', kind: 'residential', name: 'Provgatan', width: 6, pts, ...more });
const east: XZ[] = [[0, 0], [100, 0]], line = (more: Partial<SeenPavement>): SeenPavement[] => [{ town: 'almhult', street: 'Provgatan', seen: '2026-05', ...more }];

describe('sides by the compass', () => {
  it('are the same whichever way the map draws the street', () => {
    assert.equal(sidewalkOf(east, ['S']), 'right');
    assert.equal(sidewalkOf([...east].reverse(), ['S']), 'left');
    assert.equal(sidewalkOf(east, ['N']), 'left');
    assert.equal(sidewalkOf([[0, 0], [0, -50]], ['E']), 'right');
  });
  it('are both or none', () => {
    assert.equal(sidewalkOf(east, ['N', 'S']), 'both');
    assert.equal(sidewalkOf([[0, 0], [3, 80]], ['N', 'S']), 'both');
    assert.equal(sidewalkOf(east, []), 'no');
  });
});

describe('what has been seen', () => {
  it('leaves every other street as it is', () => {
    const r = [road(east, { name: 'Annangatan' }), road(east, { kind: 'path' })];
    assert.deepEqual(pavementsOn('', r, DRIVES, line({ sides: [] })), r);
    assert.deepEqual(pavementsOn('dio', [road(east)], DRIVES, line({ sides: [] }))[0], road(east));
  });
  it('takes the pavement and the kerb away', () => {
    const [r] = pavementsOn('', [road(east)], DRIVES, line({ sides: [], kerb: false }));
    assert.deepEqual(streetEdges(r!, true), { kerb: false, pave: null });
    assert.deepEqual(streetEdges(pavementsOn('', [road(east)], DRIVES, line({ sides: [] }))[0]!, true), { kerb: true, pave: null });
  });
  it('has a kerb on the pavement\'s side alone', () => {
    assert.deepEqual(streetEdges(pavementsOn('', [road(east)], DRIVES, line({ sides: ['S'], kerb: false }))[0]!, true), { kerb: false, pave: 'right' });
  });
  it('draws a street as wide as it was seen, and those of a guessed width narrower where doors stand by them, as wide as two cars need', () => {
    const width = (r: ReturnType<typeof road>, seen: SeenPavement[] = []) => pavementsOn('', [r], DRIVES, seen)[0]!.width, by = [...STREETS_NARROW].find((s) => /^almhult [^w]/.test(s))!.slice('almhult '.length);
    assert.equal(width(road(east), line({ width: 4.5 })), 4.5);
    assert.equal(width(road(east, { name: by, width: GUESSED.width })), NARROW);
    assert.equal(width(road(east, { name: by, width: 7.25 })), 7.25);          // (the map says so)
    assert.equal(width(road(east, { width: GUESSED.width })), GUESSED.width);
    assert.ok(NARROW / 2 >= GUESSED.width / 4 + 0.9);                         // (a lane's middle, and half a car: packages/traffic)
  });
  it('goes by the nearest line before the street\'s own', () => {
    const seen = [...line({ sides: ['N'] }), ...line({ sides: ['S'], near: [50, 0, 5] })];
    assert.deepEqual(pavementsOn('', [road(east), road([[100, 0], [300, 0]])], DRIVES, seen).map((r) => (r as { sidewalk?: string }).sidewalk), ['right', 'left']);
  });
});

describe('a tile', () => {
  const strip = (id: string, z: number) => ({ id, kind: 'paved', road: 'w1:0', ring: [[10, z], [20, z], [20, z + 1], [10, z + 1]] as XZ[] });
  const tile = { roads: [road(east)], areas: [strip('n', -7), strip('s', 6)], props: [{ id: 'b', kind: 'bus_stop', p: [40, -4] as XZ }] };
  it('loses the strip to the houses with its pavement, but keeps a place to wait for the bus', () => {
    const t = pavementsOf('', tile, DRIVES, line({ sides: ['S'] }));
    assert.deepEqual(t.areas.map((a) => a.id), ['s', 'b:wait']);
    const wait = t.areas[1]!.ring;
    assert.ok(Math.abs(Math.max(...wait.map((p) => p[1])) - -3.15) < 1e-6);
    assert.equal(Math.min(...wait.map((p) => p[0])), 35);
  });
  it('is the same when nothing is seen of its streets', () => { assert.deepEqual(pavementsOf('', tile, DRIVES, []), tile); });
});

it('every line is of a street there is, in a town there is', () => {
  const town = join(import.meta.dirname, '../../../town'), areas = readdirSync(join(town, 'areas'));
  const edges = new Map<string, { id: string; name?: string }[]>();
  const of = (key: string) => {
    if (!edges.has(key)) edges.set(key, JSON.parse(readFileSync(key === 'almhult' ? join(town, 'roads.gen.json') : join(town, 'areas', key, 'roads.gen.json'), 'utf8')).edges);
    return edges.get(key)!;
  };
  const lost = PAVEMENTS_SEEN.filter((s) => (s.town !== 'almhult' && !areas.includes(s.town)) || !of(s.town).some((e) => (s.way ? e.id.startsWith(`${s.way}:`) : e.name === s.street)));
  assert.deepEqual(lost, []);
});
