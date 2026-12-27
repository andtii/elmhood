import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGraph, type RoadsJson } from './graph.ts';
import { withLinks, idFirst, idLast, type LinkFile } from './links.ts';
import { pick } from './motion.ts';
import { Traffic, type Spot } from './sim.ts';
import { CarView, type CarPose } from './view.ts';
import { gridRoads } from './testTown.ts';
import { isTownCar, townPaths, TOWN_CARS, TOWN_FIRST, TOWN_KIND, TOWN_X0, TOWN_X1, TOWN_Z0, TOWN_Z1 } from './townCars.ts';

const read = <T>(f: string) => JSON.parse(readFileSync(new URL(`../../../town/${f}`, import.meta.url), 'utf8')) as T;
const roads = read<RoadsJson>('roads.gen.json');
const g = buildGraph(withLinks(roads, '', read<LinkFile>('links.gen.json')));
const town = townPaths(g.paths);
const IDS = Array.from({ length: TOWN_CARS }, (_, i) => TOWN_FIRST + i);
const inside = (x: number, z: number) => x >= TOWN_X0 && x <= TOWN_X1 && z >= TOWN_Z0 && z <= TOWN_Z1;

test('their ids are nobody else\'s', () => {
  assert.equal(idLast(0), TOWN_FIRST - 1);
  assert.ok(idFirst(1) > IDS[TOWN_CARS - 1]);
  assert.ok(IDS.every(isTownCar) && !isTownCar(TOWN_FIRST - 1) && !isTownCar(TOWN_FIRST + TOWN_CARS));
});

test('the middle of town is the streets it is said to be, and one can drive round and round in it', () => {
  const name = new Map(roads.edges.map((e) => [e.id, (e as { name?: string }).name ?? '']));
  const streets = new Set<string>();
  town.forEach((is, i) => { if (is && !g.paths[i].conn) streets.add(name.get(g.edgeIds[g.paths[i].edge]) ?? ''); });
  streets.delete('');
  assert.deepEqual([...streets].sort(), ['Drottninggatan', 'Eriksgatan', 'Handverksgatan', 'Köpmangatan', 'Norra Esplanaden', 'Norra Parkgatan', 'Norra Torggatan', 'Prinsgatan', 'Stationsplan', 'Stortorget', 'Södra Parkgatan', 'Södra Torggatan', 'Örtengrensgränd'].sort());
  g.paths.forEach((p, i) => { if (town[i]) assert.ok(p.next.some((n) => town[n]), `path ${i} leads on`); });
});

test('a route of theirs never leaves it and never ends', () => {
  for (const id of IDS) {
    let at = town.findIndex((is, i) => is && !g.paths[i].conn);
    const seen = new Set<number>();
    for (let step = 0; step < 20000; step++) {
      at = pick(g, at, id, step, town);
      assert.ok(at >= 0 && town[at], `car ${id}, step ${step}`);
      seen.add(at);
    }
    assert.ok(seen.size > 100, `it gets about: ${seen.size}`);
  }
});

test('there is one of each for everybody in the middle of town, and none leaves it', () => {
  const tr = new Traffic(g, 5);
  tr.ids(idFirst(0), idLast(0));
  tr.townCars = true;
  tr.fixedBusy = 1;
  const players: Spot[] = [{ id: 1, x: 90, z: -60, vx: 0, vz: 0 }, { id: 2, x: 300, z: -100, vx: 0, vz: 0 }];
  const views = [new CarView(g), new CarView(g)], pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
  const far = IDS.map(() => 0), was = IDS.map(() => [0, 0]);
  let now = 1800000000000, all = 0, came = 0;
  for (let i = 0; i < 600 * 15; i++) {
    now += 1000 / 15;
    tr.step(now, players);
    for (const b of tr.batches(players)) views[b.client - 1].apply(b.list, b.gone, now);
    const own = [...tr.cars.values()].filter((c) => isTownCar(c.id));
    assert.equal(new Set(own.map((c) => c.id)).size, own.length);
    if (own.length === TOWN_CARS) { all++; came ||= i; }
    for (const c of own) {
      assert.ok(inside(c.x, c.z), `car ${c.id} at ${c.x}, ${c.z}`);
      assert.equal(c.kind, TOWN_KIND);
      const k = c.id - TOWN_FIRST, w = was[k];
      if (w[0] !== 0) far[k] += Math.hypot(c.x - w[0], c.z - w[1]);
      was[k] = [c.x, c.z];
      // each player has it in the same place as the server
      for (const v of views) if (i % 15 === 0 && v.pose(c.id, now, pose)) assert.ok(Math.hypot(pose.x - c.x, pose.z - c.z) < 0.6, `car ${c.id}`);
    }
  }
  assert.ok(came < 60 * 15, `all are there within a minute (${came / 15} s)`);
  assert.ok(all > 600 * 15 * 0.85, `and stay (${all / 90} %)`);
  for (const d of far) assert.ok(d > 800, `each drives: ${Math.round(d)} m in ten minutes`);
});

test('nobody near the middle of town, or no town of theirs: none of them', () => {
  const tr = new Traffic(g, 5);
  tr.townCars = true;
  const away: Spot[] = [{ id: 1, x: -2500, z: 1500, vx: 0, vz: 0 }];
  let now = 1800000000000;
  for (let i = 0; i < 300; i++) tr.step(now += 1000 / 15, away);
  assert.equal([...tr.cars.keys()].filter(isTownCar).length, 0);
  const plain = new Traffic(buildGraph(gridRoads(6, 100, 40, 100)), 5);
  for (let i = 0; i < 300; i++) plain.step(now += 1000 / 15, [{ id: 1, x: 300, z: -100, vx: 0, vz: 0 }]);
  assert.equal([...plain.cars.keys()].filter(isTownCar).length, 0);
});
