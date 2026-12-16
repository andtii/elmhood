import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildGraph, tileKey, type RoadsJson, type Graph } from './graph.ts';
import { travel, mix, pick, walk, pointOn, type Travel, type CarSeg } from './motion.ts';
import { People } from './people.ts';
import { Traffic, GAP, INTEREST, SPAWN_HIDDEN, type CarBatch, type Spot } from './sim.ts';
import { CarView, type CarPose } from './view.ts';
import { encodeCars } from '../../protocol/src/cars.ts';
import { gridRoads, gridSummary } from './testTown.ts';

/** One straight two-way road from (0, 0) north for `len` metres. */
function straightRoad(len: number, oneway = false): RoadsJson {
  return {
    nodes: [{ id: 'a', x: 0, z: 0 }, { id: 'b', x: 0, z: -len }],
    edges: [{ id: 'e', from: 'a', to: 'b', kind: 'tertiary', drivable: true, lanes: oneway ? 1 : 2, oneway, maxspeed: 50, width: 6.5, pts: [[0, 0], [0, -len / 2], [0, -len]] }],
  };
}

test('a two-way road gives a lane each way, on the right-hand side', () => {
  const g = buildGraph(straightRoad(200));
  assert.equal(g.paths.length, 2);
  const north = g.paths.find((p) => p.zs[p.zs.length - 1] < p.zs[0])!;
  const south = g.paths.find((p) => p.zs[p.zs.length - 1] > p.zs[0])!;
  assert.ok(Math.abs(north.xs[0] - 1.625) < 1e-9, 'northbound keeps to the east side');
  assert.ok(Math.abs(south.xs[0] + 1.625) < 1e-9, 'southbound keeps to the west side');
  assert.ok(Math.abs(north.len - 200) < 1e-9);
  assert.deepEqual(north.next, [], 'a dead end ends the trip');
  assert.ok(Math.abs(north.speed - 50 / 3.6) < 1e-9);
});

test('a one-way road gives one lane on the centre line', () => {
  const g = buildGraph(straightRoad(100, true));
  assert.equal(g.paths.length, 1);
  assert.equal(g.paths[0].xs[0], 0);
});

test('a crossroads connects every way in to the other three ways out; crossing turns conflict', () => {
  const roads: RoadsJson = {
    nodes: [{ id: 'c', x: 0, z: 0 }, { id: 'n', x: 0, z: -100 }, { id: 's', x: 0, z: 100 }, { id: 'e', x: 100, z: 0 }, { id: 'w', x: -100, z: 0 }],
    edges: ['n', 's', 'e', 'w'].map((k) => {
      const o = roads0[k];
      return { id: k, from: 'c', to: k, kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 40, width: 6.5, pts: [[0, 0], o] };
    }),
  };
  const g = buildGraph(roads);
  const lanes = g.paths.filter((p) => !p.conn), conns = g.paths.filter((p) => p.conn);
  assert.equal(lanes.length, 8);
  assert.equal(conns.length, 12);
  for (const l of lanes) if (l.node == 0) assert.equal(l.next.length, 3);
  // lanes stop short of the junction (half the road plus a margin)
  for (const l of lanes) if (l.node == 0) assert.ok(Math.hypot(l.xs[l.xs.length - 1], l.zs[l.zs.length - 1]) > 5);
  // conflicts are symmetric; going straight north-south crosses going straight east-west
  for (let i = 0; i < g.paths.length; i++) for (const j of g.paths[i].conflicts) assert.ok(g.paths[j].conflicts.includes(i));
  const straightOf = (from: string) => conns.find((c) => {
    const inLane = lanes.find((l) => l.next.includes(g.paths.indexOf(c)))!;
    const out = g.paths[c.next[0]];
    const e0 = roads.edges[inLane.edge].to, e1 = roads.edges[out.edge].to;
    return e0 == from && e1 == ({ n: 's', s: 'n', e: 'w', w: 'e' } as Record<string, string>)[from];
  })!;
  const ns = g.paths.indexOf(straightOf('s')), ew = g.paths.indexOf(straightOf('w'));
  assert.ok(g.paths[ns].conflicts.includes(ew));
  // a right turn and the opposite right turn don't meet
  const curveSpeeds = conns.map((c) => c.speed);
  assert.ok(Math.min(...curveSpeeds) < 7, 'corners are taken slowly');
  assert.ok(Math.max(...curveSpeeds) > 10, 'straight on keeps the limit');
});
const roads0: Record<string, number[]> = { n: [0, -100], s: [0, 100], e: [100, 0], w: [-100, 0] };

test('the graph and its hash are deterministic', () => {
  const a = buildGraph(gridRoads(4, 120, 0, 0)), b = buildGraph(gridRoads(4, 120, 0, 0));
  assert.equal(a.hash, b.hash);
  assert.equal(a.paths.length, b.paths.length);
  assert.notEqual(a.hash, buildGraph(gridRoads(4, 121, 0, 0)).hash);
});

test('travel: accelerate to a speed, then hold it; brake to a stop, then stay', () => {
  const tr: Travel = { d: 0, v: 0 };
  travel(0, 2, 10, 3, tr);
  assert.deepEqual([tr.d, tr.v], [9, 6]);
  travel(0, 2, 10, 7, tr); // 5 s to reach 10 m/s (25 m), then 2 s at 10
  assert.deepEqual([tr.d, tr.v], [45, 10]);
  travel(10, -4, 0, 10, tr);
  assert.deepEqual([tr.d, tr.v], [12.5, 0]);
  travel(8, 0, 8, 1.5, tr);
  assert.deepEqual([tr.d, tr.v], [12, 8]);
  travel(8, 0, 8, -1, tr);
  assert.deepEqual([tr.d, tr.v], [0, 8]);
});

test('route choice is a pure function, the same in every engine (fixed values)', () => {
  // these numbers are checked by the Velt server tests too (server/tests/traffic.test.velt)
  assert.deepEqual([mix(1, 0), mix(17, 3), mix(16777215, 99999)], [209485835, 298682259, 1587743016]);
  const g = buildGraph(gridRoads(3, 100, 0, 0));
  const lane = g.paths.findIndex((p) => !p.conn && p.next.length == 3);
  const picks = new Set<number>();
  for (let seed = 1; seed < 200; seed++) {
    const p = pick(g, lane, seed, 4);
    assert.ok(g.paths[lane].next.includes(p));
    assert.equal(p, pick(g, lane, seed, 4));
    picks.add(p);
  }
  assert.equal(picks.size, 3, 'all three ways get used');
});

test('walking a route crosses paths and stops at the end of the trip', () => {
  const g = buildGraph(gridRoads(3, 100, 0, 0));
  const lane = g.paths.findIndex((p) => !p.conn && p.next.length > 0);
  const c = { lane, step: 0, s: 0, prev: -1, ended: false };
  let total = 0;
  for (let i = 0; i < 400 && !c.ended; i++) { walk(g, 7, c, 5); total += 5; }
  assert.ok(c.ended, 'every route in a small town ends at an arm');
  assert.ok(c.step > 2);
  assert.ok(Math.abs(c.s - g.paths[c.lane].len) < 1e-9);
  assert.deepEqual(g.paths[c.lane].next, []);
});

/** Runs a traffic sim with a client view that hears only the batches, and checks they agree. */
function run(g: Graph, players: Spot[], seconds: number, check: (tr: Traffic, now: number) => void = () => {}, busy = -1) {
  const tr = new Traffic(g, 99);
  tr.fixedBusy = busy;
  const views = players.map(() => new CarView(g));
  const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
  let now = 1.8e12, bytes = 0, worst = 0;
  for (let i = 0; i < seconds * 15; i++) {
    now += 1000 / 15;
    tr.step(now, players);
    for (const b of tr.batches(players)) {
      bytes += JSON.stringify(encodeCars(Math.floor(now), b.list, b.gone)).length;
      views[players.findIndex((p) => p.id == b.client)].apply(b.list, b.gone, now);
    }
    // every car near a player is where the server has it, to the last bit of its route
    for (let k = 0; k < players.length; k++) {
      for (const [id, car] of tr.cars) {
        const near = Math.max(Math.abs(Math.floor(car.x / 250) - Math.floor(players[k].x / 250)), Math.abs(Math.floor(-car.z / 250) - Math.floor(-players[k].z / 250))) <= 1;
        if (!near) continue;
        assert.ok(views[k].exact(id, Math.floor(now), pose), `client ${k} knows car ${id}`);
        const vc = views[k].cars.get(id)!.cur;
        assert.equal(vc.lane, car.cur.lane);
        assert.equal(vc.step, car.cur.step);
        worst = Math.max(worst, Math.abs(vc.s - car.cur.s));
      }
    }
    check(tr, now);
  }
  return { tr, bytesPerSecond: bytes / seconds / players.length, worst };
}

/** Cars on the same path or on conflicting junction paths never overlap. */
function noCrashes(tr: Traffic) {
  const P = tr.g.paths;
  const cars = [...tr.cars.values()];
  for (const a of cars) {
    for (const b of cars) {
      if (a.id >= b.id) continue;
      if (a.cur.lane == b.cur.lane) {
        const gap = Math.abs(a.cur.s - b.cur.s) - (a.len + b.len) / 2;
        assert.ok(gap > -0.01, `cars ${a.id} and ${b.id} overlap on path ${a.cur.lane} (gap ${gap.toFixed(2)})`);
      }
      if (P[a.cur.lane].conn && P[a.cur.lane].conflicts.includes(b.cur.lane)) {
        assert.fail(`cars ${a.id} and ${b.id} are in junction ${P[a.cur.lane].node} on crossing paths`);
      }
    }
  }
}

test('traffic on a grid town: cars appear unseen, follow each other, never meet in a junction, and clients agree', () => {
  const g = buildGraph(gridRoads(8, 110, -400, 400));
  const players: Spot[] = [{ id: 1, x: 0, z: 0, vx: 0, vz: 0 }, { id: 2, x: 150, z: -60, vx: 0, vz: 0 }];
  let spawnedNear = 0;
  const seen = new Set<number>();
  const { tr, bytesPerSecond, worst } = run(g, players, 240, (t) => {
    noCrashes(t);
    for (const c of t.cars.values()) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      for (const p of players) if (Math.hypot(c.x - p.x, c.z - p.z) < SPAWN_HIDDEN - 1 && c.cur.step == 0 && c.seg.s > 3.01) spawnedNear++;
    }
  }, 2); // twice the rush hour: a crowded town tests following and junctions hardest
  assert.ok(tr.cars.size > 40, `the town fills up (${tr.cars.size} cars)`);
  assert.equal(spawnedNear, 0, 'no car appears in plain view');
  assert.ok(worst < 1e-6, `clients follow the server exactly (worst ${worst})`);
  const perCar = tr.issued / seen.size / 240 * (240 / 120);
  assert.ok(tr.issued / 240 / tr.cars.size < 0.5, `few segments (${(tr.issued / 240 / tr.cars.size).toFixed(2)} per car per second)`);
  assert.ok(bytesPerSecond < 2000, `bandwidth ${bytesPerSecond.toFixed(0)} B/s per player`);
  void perCar;
});

test('a car closes up on a slower one and never runs into it', () => {
  // 300 m at 50 km/h, then 400 m at 20 km/h, one way
  const g = buildGraph({
    nodes: [{ id: 'a', x: 0, z: 0 }, { id: 'b', x: 0, z: -300 }, { id: 'c', x: 0, z: -700 }],
    edges: [
      { id: 'fast', from: 'a', to: 'b', kind: 'tertiary', drivable: true, lanes: 1, oneway: true, maxspeed: 50, width: 6.5, pts: [[0, 0], [0, -300]] },
      { id: 'slow', from: 'b', to: 'c', kind: 'living_street', drivable: true, lanes: 1, oneway: true, maxspeed: 20, width: 6.5, pts: [[0, -300], [0, -700]] },
    ],
  });
  const tr = new Traffic(g, 3);
  const players: Spot[] = [{ id: 1, x: 2000, z: 0, vx: 0, vz: 0 }];
  let now = 1.8e12;
  tr.spawning = false;
  tr.place(1, 16, now, 0, 200, 13.9);
  tr.place(2, 16, now, 0, 10, 13.9);
  // the players' tiles must be active for the cars to stay: put the player near them
  players[0].x = 30; players[0].z = -300; // beside the road, not in it
  let minGap = Infinity;
  for (let i = 0; i < 15 * 40; i++) {
    now += 1000 / 15;
    tr.step(now, players);
    noCrashes(tr);
    const a = tr.cars.get(1), b = tr.cars.get(2);
    if (!a || !b) break;
    if (a.cur.lane == b.cur.lane) minGap = Math.min(minGap, a.cur.s - b.cur.s - (a.len + b.len) / 2);
  }
  const a = tr.cars.get(1)!, b = tr.cars.get(2)!;
  assert.equal(a.cur.lane, b.cur.lane, 'both on the slow street');
  const gap = a.cur.s - b.cur.s - (a.len + b.len) / 2;
  assert.ok(Math.abs(b.v - a.v) < 0.5, `the follower matches the leader's speed (${b.v.toFixed(2)} vs ${a.v.toFixed(2)})`);
  assert.ok(minGap >= GAP - 0.01, `never closer than ${GAP} m (${minGap.toFixed(2)})`);
  assert.ok(gap < 100, `it closed up while the leader slowed down (${gap.toFixed(2)} m)`);
});

test('on slippery roads cars slow down, and speed up again when they dry', () => {
  const tr = new Traffic(buildGraph(straightRoad(3000, true)), 3);
  tr.spawning = false;
  let now = 1.8e12;
  tr.place(1, 16, now, 0, 10, 13.5);
  // speed after `s` seconds with a player beside the car
  const after = (s: number) => {
    for (let i = 0; i < s * 15; i++) {
      now += 1000 / 15;
      tr.step(now, [{ id: 1, x: 30, z: tr.cars.get(1)!.z, vx: 0, vz: 0 }]);
    }
    return tr.cars.get(1)!.v;
  };
  assert.ok(Math.abs(after(5) - 13.5) < 0.6, 'the usual speed');
  tr.pace = 0.65;
  assert.ok(Math.abs(after(15) - 13.9 * 0.65) < 0.6, 'on ice');
  tr.pace = 1;
  assert.ok(after(15) > 12, 'dry again');
});

test('no players, no cars', () => {
  const g = buildGraph(gridRoads(4, 100, 0, 0));
  const tr = new Traffic(g, 1);
  tr.step(1.8e12, [{ id: 1, x: 0, z: 0, vx: 0, vz: 0 }]);
  for (let i = 1; i < 60; i++) tr.step(1.8e12 + i * 100, [{ id: 1, x: 0, z: 0, vx: 0, vz: 0 }]);
  assert.ok(tr.cars.size > 0);
  tr.step(1.8e12 + 7000, []);
  assert.equal(tr.cars.size, 0);
});

test('a client hears new cars once, then only changes, and drops cars that left its area', () => {
  const g = buildGraph(gridRoads(8, 110, -400, 400));
  const tr = new Traffic(g, 5);
  const p: Spot[] = [{ id: 1, x: 0, z: 0, vx: 0, vz: 0 }];
  let now = 1.8e12;
  for (let i = 0; i < 15 * 30; i++) { now += 1000 / 15; tr.step(now, p); tr.batches(p); }
  // a second client arriving hears every car in its area at once
  const q: Spot[] = [...p, { id: 2, x: 0, z: 0, vx: 0, vz: 0 }];
  now += 1000 / 15;
  tr.step(now, q);
  const first = tr.batches(q).find((b) => b.client == 2)!;
  const inArea = [...tr.cars.values()].filter((c) => Math.max(Math.abs(Math.floor(c.x / 250)), Math.abs(Math.floor(-c.z / 250))) <= 1);
  assert.equal(first.list.length, inArea.length);
  // then it moves far away: everything it knew is gone
  const r: Spot[] = [p[0], { id: 2, x: 2000, z: 0, vx: 0, vz: 0 }];
  now += 1000 / 15;
  tr.step(now, r);
  const later = tr.batches(r).find((b) => b.client == 2)!;
  assert.equal(later.gone.length, inArea.length);
});

/** What a page knows after `list` and `gone` (CarView.apply's order). */
function hear(knows: Map<number, CarSeg>, b: CarBatch | undefined) {
  for (const id of b?.gone ?? []) assert.ok(knows.delete(id), `told to drop car ${id}, which it never had`);
  for (const s of b?.list ?? []) { assert.notEqual(knows.get(s.id), s, `told car ${s.id} twice`); knows.set(s.id, s); }
}

test('players who walk, jump, leave and come back know exactly the cars round them, each told once', () => {
  const g = buildGraph(gridRoads(12, 110, -700, 700));
  const tr = new Traffic(g, 5);
  let rng = 1, now = 1.8e12, gone = 0, jumps = 0;
  const random = () => { rng = (rng * 48271) % 2147483647; return rng / 2147483647; };
  const all: Spot[] = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, x: random() * 900 - 450, z: random() * 900 - 450, vx: 0, vz: 0 }));
  const knows = new Map(all.map((p) => [p.id, new Map<number, CarSeg>()]));
  const away = new Set<number>();
  const tile = (v: number) => Math.floor(v / 250);
  for (let i = 0; i < 15 * 180; i++) {
    now += 1000 / 15;
    for (const p of all) {
      p.x += Math.cos(p.id + i / 400) * 0.6; p.z += Math.sin(p.id + i / 400) * 0.6;
      if (random() < 0.002) { p.x = random() * 900 - 450; p.z = random() * 900 - 450; jumps++; }
      if (random() < 0.003) {
        if (away.delete(p.id)) continue;
        away.add(p.id);
        tr.forget(p.id);
        knows.get(p.id)!.clear();
      }
    }
    // the order they come in changes too
    const here = all.filter((p) => !away.has(p.id));
    if (i % 100 < 50) here.reverse();
    tr.step(now, here);
    const out = tr.batches(here);
    for (const p of here) {
      const b = out.find((o) => o.client == p.id), mine = knows.get(p.id)!;
      gone += b?.gone.length ?? 0;
      hear(mine, b);
      const round = [...tr.cars.values()].filter((c) => Math.max(Math.abs(tile(c.x) - tile(p.x)), Math.abs(tile(-c.z) - tile(-p.z))) <= INTEREST);
      assert.equal(mine.size, round.length);
      for (const c of round) assert.equal(mine.get(c.id), c.seg);
    }
  }
  assert.ok(gone > 100 && jumps > 10, `${gone} dropped, ${jumps} jumps`);
});

test('the cars go where the players go: round each new place, and none left at the last', () => {
  const tr = new Traffic(buildGraph(gridRoads(20, 110, -1100, 1100)), 7);
  const shared = new People(), another = new People();
  let now = 1800000000000; // 09:00 on a Friday
  // (the last with players worked out elsewhere, as another server's loop would)
  for (const [x, z, crowd] of [[-800, 800, shared], [800, -700, shared], [-700, -800, shared], [800, 800, another]] as const) {
    const players: Spot[] = [{ id: 1, x, z, vx: 0, vz: 0 }];
    for (let i = 0; i < 60 * 15; i++) {
      now += 1000 / 15;
      crowd.update(Math.floor(now), players);
      tr.step(now, players, [], crowd);
    }
    const far = [...tr.cars.values()].map((c) => Math.max(Math.abs(c.x - x), Math.abs(c.z - z)));
    assert.ok(far.filter((d) => d < 500).length >= 15, `${far.length} cars, ${far.filter((d) => d < 500).length} of them round ${x}, ${z}`);
    assert.ok(far.every((d) => d < 800), `one is ${Math.max(...far)} m off`);
  }
});

test('graphs that share one look at the players drive as each with its own', () => {
  const roads = gridRoads(8, 110, -400, 400);
  const own = new Traffic(buildGraph(roads), 5), shared = new Traffic(buildGraph(roads), 5);
  const far = new Traffic(buildGraph(straightRoad(200)), 5); // near nobody until the end
  const crowd = new People();
  const p: Spot[] = [{ id: 1, x: 3000, z: 0, vx: 0, vz: 0 }, { id: 2, x: 3000, z: 80, vx: 0, vz: 0, rides: true }];
  let now = 1.8e12;
  for (let i = 0; i < 15 * 240; i++) {
    now += 1000 / 15;
    // a minute where no road is, then into town, where one stands still on a street
    if (i == 15 * 60) { p[0].x = 1.6; p[0].z = 30; }
    crowd.update(Math.floor(now), p);
    own.step(now, p);
    shared.step(now, p, [], crowd);
    far.step(now, i < 15 * 60 ? p : [], [], i < 15 * 60 ? crowd : null);
    assert.equal(far.cars.size, 0);
    assert.deepEqual([...shared.cars.values()].map((c) => c.seg), [...own.cars.values()].map((c) => c.seg));
    if (i == 15 * 59) assert.equal(own.cars.size, 0);
  }
  assert.ok(own.cars.size > 10, `${own.cars.size} cars`);
});

const ROADS = join(import.meta.dirname, '..', '..', '..', 'town', 'roads.gen.json');
test('the real town: two minutes of traffic around the station', { skip: !existsSync(ROADS) }, () => {
  const g = buildGraph(JSON.parse(readFileSync(ROADS, 'utf8')) as RoadsJson);
  assert.ok(g.paths.length > 5000);
  const players: Spot[] = [{ id: 1, x: 0, z: 0, vx: 0, vz: 0 }, { id: 2, x: 30, z: -200, vx: 0, vz: 0 }];
  const t0 = performance.now();
  const { tr, bytesPerSecond, worst } = run(g, players, 120, noCrashes);
  const ms = (performance.now() - t0) / (120 * 15);
  assert.ok(tr.cars.size > 50, `${tr.cars.size} cars`);
  assert.ok(worst < 1e-6);
  assert.ok(bytesPerSecond < 2000, `bandwidth ${bytesPerSecond.toFixed(0)} B/s per player`);
  console.log(`real town: ${tr.cars.size} cars, ${(tr.issued / 120 / tr.cars.size).toFixed(2)} segments per car per second, ${bytesPerSecond.toFixed(0)} B/s per player, ${ms.toFixed(2)} ms per tick incl. checks`);
  void pointOn;
});

test('a fixed run gives fixed numbers (the Velt server tests expect the same)', () => {
  // server/tests/traffic.test.velt asserts these too: the compiled simulation is this one
  assert.deepEqual(gridSummary(), [1973406570, 32, 1031, 7401, 1643485]);
});

test('a bad time or distance never hangs: nothing moves', () => {
  const g = buildGraph(gridRoads(3, 100, 0, 0));
  const lane = g.paths.findIndex((p) => !p.conn && p.next.length > 0);
  const c = { lane, step: 0, s: 1, prev: -1, ended: false };
  walk(g, 7, c, NaN);
  walk(g, 7, c, Infinity);
  assert.deepEqual([c.lane, c.s], [lane, 1]);
  const view = new CarView(g);
  view.apply([{ id: 3, t: 1000, lane, step: 0, s: 1, v: 10, a: 0, vt: 10, kind: 0 }], [], 1000);
  const p: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
  assert.equal(view.exact(3, NaN, p), false);
  assert.equal(view.exact(3, 2000, p), true);
});

test('a car\'s pose depends on its segment alone, not on what the client saw before', () => {
  const g = buildGraph(gridRoads(3, 100, 0, 0));
  const lane = g.paths.findIndex((p) => !p.conn && p.next.length > 0);
  const conn = g.paths[lane].next[0];
  const before: CarSeg = { id: 9, t: 0, lane, step: 0, s: g.paths[lane].len - 20, v: 10, a: 0, vt: 10, kind: 0 };
  const after: CarSeg = { id: 9, t: 2100, lane: conn, step: 1, s: 0.3, v: 6, a: 2, vt: 10, kind: 0 };
  const a = new CarView(g), b = new CarView(g);
  a.apply([before], [], 0);
  const pa: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 }, pb = { ...pa };
  for (let t = 0; t <= 2000; t += 100) a.exact(9, t, pa); // a has followed the car onto the connector
  a.apply([after], [], 2100);
  b.apply([after], [], 2100); // b only ever heard the new segment
  for (const t of [2000, 2100, 2150, 2400]) {
    a.exact(9, t, pa); b.exact(9, t, pb);
    assert.deepEqual([pa.x, pa.z, pa.yaw], [pb.x, pb.z, pb.yaw], `at ${t}`);
  }
});
