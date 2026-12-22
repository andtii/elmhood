// Never stuck for good (docs/design/traffic.md): on 2026-12-09 every car in town stopped and
// never moved again. These tests hold the simulation to the rules that keep it moving: only the
// first car in a queue reserves a junction, a car standing short of a junction doesn't hold it,
// people stop cars only in the lane itself and not for ever, the deadlock breaker opens every
// waiting cycle, and stuck cars nobody can see leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildGraph, smallLoops, type RoadsJson, type Graph } from './graph.ts';
import { pick } from './motion.ts';
import { Traffic, CREEP, PERSON_AGAIN, PERSON_WAIT, STUCK_GONE, TURN_WAIT, type Spot, type Thing } from './sim.ts';
import { gridRoads } from './testTown.ts';

const T0 = 1.8e12;
const TICK = 1000 / 15; // the server's tick
const CAR = 20000000;   // ids for placed cars (spawned cars stay below 16777216)
const ROADS = join(import.meta.dirname, '../../../town/roads.gen.json');

/** Runs `seconds` of server ticks; `each` sees every tick. */
function run(tr: Traffic, people: Spot[], props: Thing[], from: number, seconds: number, each: (now: number) => void = () => {}): number {
  let now = from;
  const n = Math.round((seconds * 1000) / TICK);
  for (let i = 0; i < n; i++) {
    now += TICK;
    tr.step(now, people, props);
    each(now);
  }
  return now;
}

/** Since when each car has stood still (v under 0.05 m/s), kept up to date by `update`. */
class StillWatch {
  since = new Map<number, number>();
  longest = 0;
  update(tr: Traffic, now: number) {
    for (const c of tr.cars.values()) {
      if (c.v >= 0.05) { this.since.delete(c.id); continue; }
      const s = this.since.get(c.id);
      if (s === undefined) this.since.set(c.id, now);
      else this.longest = Math.max(this.longest, now - s);
    }
    for (const id of [...this.since.keys()]) if (!tr.cars.has(id)) this.since.delete(id);
  }
}

test('the gridlock of 2026-12-09: rush hour on the real town, players where they stood, nothing stops for good', { skip: !existsSync(ROADS) }, () => {
  const g = buildGraph(JSON.parse(readFileSync(ROADS, 'utf8')) as RoadsJson);
  const tr = new Traffic(g, 99); // before the fix, this town locked up after 5 minutes with this seed
  tr.fixedBusy = 1;
  // "Andii" on the kerb at the junction east of the footbridge, "r" by the station
  const players: Spot[] = [{ id: 1, x: 84.84, z: -24.67, vx: 0, vz: 0 }, { id: 2, x: 73.2, z: -60.1, vx: 0, vz: 0 }];
  const watch = new StillWatch();
  let moving = 1;
  run(tr, players, [], T0, 20 * 60, (now) => {
    watch.update(tr, now);
    let m = 0;
    for (const c of tr.cars.values()) if (c.v >= 0.05) m++;
    moving = m / Math.max(1, tr.cars.size);
  });
  assert.ok(tr.cars.size > 50, `${tr.cars.size} cars`);
  assert.ok(watch.longest <= STUCK_GONE + 90000, `a car stood still ${(watch.longest / 1000).toFixed(0)} s`);
  assert.ok(moving > 0.8, `only ${(moving * 100).toFixed(0)}% of the cars move after 20 minutes`);
});

test('only the first car in a queue reserves a junction', () => {
  const g = buildGraph(gridRoads(6, 70, -200, 200));
  const tr = new Traffic(g, 4);
  tr.fixedBusy = 1;
  const me: Spot = { id: 1, x: 0, z: 0, vx: 0, vz: 0 };
  let checked = 0;
  run(tr, [me], [], T0, 300, () => {
    for (const c of tr.cars.values()) {
      for (let i = 0; i < c.holds.length; i++) {
        if (c.holdSteps[i] <= c.cur.step) continue; // already in it
        for (const o of tr.cars.values()) {
          if (o !== c && o.cur.lane == c.cur.lane && o.cur.s > c.cur.s) assert.fail(`car ${c.id} holds a junction while car ${o.id} is in front of it`);
        }
        checked++;
      }
    }
  });
  assert.ok(checked > 1000, `${checked} reservations checked`);
});

// ---- a crossroads of equal streets at (0, 0), 100 m arms

type Arm = 'n' | 's' | 'e' | 'w';
const ARM: Record<Arm, number[]> = { n: [0, -100], s: [0, 100], e: [100, 0], w: [-100, 0] };
const OPPOSITE: Record<Arm, Arm> = { n: 's', s: 'n', e: 'w', w: 'e' };

function crossroads(): RoadsJson {
  const arms: Arm[] = ['n', 's', 'e', 'w'];
  return {
    nodes: [{ id: 'c', x: 0, z: 0 }, ...arms.map((k) => ({ id: k, x: ARM[k][0], z: ARM[k][1] }))],
    edges: arms.map((k) => ({ id: k, from: 'c', to: k, kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 40, width: 6.5, pts: [[0, 0], ARM[k]] })),
  };
}

function laneFrom(g: Graph, roads: RoadsJson, k: Arm): number {
  return g.paths.findIndex((p) => !p.conn && p.node == 0 && roads.edges[p.edge].to == k);
}

/** A car id whose route goes over the junction from arm `k` to arm `to` (straight on). */
function straightCar(g: Graph, roads: RoadsJson, k: Arm, after: number, to: Arm = OPPOSITE[k]): number {
  const lane = laneFrom(g, roads, k);
  for (let id = after + 1; ; id++) {
    const c = pick(g, lane, id, 0);
    if (c >= 0 && roads.edges[g.paths[g.paths[c].next[0]].edge].to == to) return id;
  }
}

test('a car standing for someone short of a junction doesn\'t hold it: traffic across goes on', () => {
  const roads = crossroads();
  const g = buildGraph(roads);
  // a car from the south reserves the junction on its way in, then stops for someone standing in
  // its lane 3 m short of the line; a car comes later from its right (which has right of way) or
  // from its left (which gives way to cars waiting at their line, but not to one waiting for a person)
  for (const from of ['e', 'w'] as Arm[]) {
    const tr = new Traffic(g, 1);
    tr.spawning = false;
    const a = straightCar(g, roads, 's', CAR), b = straightCar(g, roads, from, a);
    const la = laneFrom(g, roads, 's'), lb = laneFrom(g, roads, from);
    tr.place(a, 16, T0, la, g.paths[la].len - 30, 8);
    tr.place(b, 16, T0, lb, g.paths[lb].len - 70, 8);
    const end = g.paths[la];
    const person: Spot = { id: 1, x: end.xs[end.xs.length - 1], z: end.zs[end.zs.length - 1] + 3, vx: 0, vz: 0 };
    let crossedAt = 0, aMoved = false;
    run(tr, [person], [], T0, 30, (now) => {
      const cb = tr.cars.get(b);
      if (crossedAt == 0 && cb && g.paths[cb.cur.lane].conn) crossedAt = now;
      const ca = tr.cars.get(a)!;
      if (g.paths[ca.cur.lane].conn) aMoved = true;
    });
    assert.ok(!aMoved, 'the car from the south waits for the person');
    assert.ok(crossedAt > 0, `the car from ${from} crossed`);
    assert.ok(crossedAt - T0 < 15000, `the car from ${from} crossed in ${((crossedAt - T0) / 1000).toFixed(1)} s`);
  }
});

test('no room past the junction where the car ahead will stop: wait at the line, not in the junction', () => {
  const roads = crossroads();
  const g = buildGraph(roads);
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  // the car ahead has just come through and is still rolling at 4 m/s, but someone stands in the
  // street 9 m on: it will stop right past the junction
  const ahead = straightCar(g, roads, 'n', CAR), x = straightCar(g, roads, 's', ahead);
  const la = laneFrom(g, roads, 's');
  const north = g.paths[g.paths[pick(g, la, x, 0)].next[0]];
  tr.place(ahead, 16, T0, g.paths.indexOf(north), 2.5, 4);
  tr.place(x, 16, T0, la, g.paths[la].len - 15, 8);
  const person: Spot = { id: 1, x: north.xs[0], z: north.zs[0] - 9, vx: 0, vz: 0 };
  let inJunction = false;
  run(tr, [person], [], T0, 20, () => {
    const c = tr.cars.get(x)!;
    if (c.v < 0.05 && g.paths[c.cur.lane].conn) inJunction = true;
  });
  assert.ok(!inJunction, 'it never stands inside the junction');
});

test('who has stood long for the room past a junction goes there before others who came later', () => {
  const roads = crossroads(), g = buildGraph(roads);
  // (with nobody's turn it is the one longest in town, the car from the east here)
  for (const [wait, first] of [[TURN_WAIT + 15000, 's'], [20000, 'e']] as [number, Arm][]) {
    const tr = new Traffic(g, 1);
    tr.spawning = false;
    // a car stands for someone just past the junction, on the way north; one from the south waits for the
    // room there, and one from its right, which has farther to come, wants the same place
    const ahead = straightCar(g, roads, 'n', CAR), s = straightCar(g, roads, 's', ahead), e = straightCar(g, roads, 'e', s, 'n');
    const ls = laneFrom(g, roads, 's'), le = laneFrom(g, roads, 'e'), north = g.paths[g.paths[pick(g, ls, s, 0)].next[0]];
    tr.place(e, 16, T0, le, 5, 0);
    tr.place(ahead, 16, T0, g.paths.indexOf(north), 2.5, 0);
    tr.place(s, 16, T0, ls, g.paths[ls].len - 15, 8);
    const person: Spot = { id: 1, x: north.xs[0], z: north.zs[0] - 9, vx: 0, vz: 0 };
    const now = run(tr, [person], [], T0, wait / 1000);
    const since = (id: number) => { const c = tr.cars.get(id)!; assert.ok(!g.paths[c.cur.lane].conn && c.stillAt > 0, 'it stands at its line'); return c.stillAt; };
    assert.ok(since(s) < since(e) - 2000, 'the one from the south has stood longer');
    // the person goes
    const into: number[] = [];
    run(tr, [{ ...person, x: 60, z: -60 }], [], now, 40, () => { for (const id of [s, e]) if (!into.includes(id) && g.paths[tr.cars.get(id)?.cur.lane ?? ls].conn) into.push(id); });
    assert.deepEqual(into, first == 's' ? [s, e] : [e, s], `after ${wait / 1000} s`);
  }
});

// ---- people

/** A two-way road from (0, 0) north, `len` m, optionally with a zebra crossing at `cross` m. */
function road(len: number, cross = 0): RoadsJson {
  if (cross == 0) {
    return {
      nodes: [{ id: 'a', x: 0, z: 0 }, { id: 'b', x: 0, z: -len }],
      edges: [{ id: 'e', from: 'a', to: 'b', kind: 'tertiary', drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts: [[0, 0], [0, -len]] }],
    };
  }
  return {
    nodes: [{ id: 'a', x: 0, z: 0 }, { id: 'x', x: 0, z: -cross, control: 'crossing' }, { id: 'b', x: 0, z: -len }],
    edges: [
      { id: 'e1', from: 'a', to: 'x', kind: 'tertiary', drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts: [[0, 0], [0, -cross]] },
      { id: 'e2', from: 'x', to: 'b', kind: 'tertiary', drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts: [[0, -cross], [0, -len]] },
    ],
  };
}
const NORTH = 0; // the first lane built goes north, on the east side (x = 1.625; the kerb is at x = 3.25)

test('someone on the kerb, at the edge of the road, doesn\'t stop a car', () => {
  const g = buildGraph(road(600));
  for (const x of [3.3, 3.4]) {
    const tr = new Traffic(g, 1);
    tr.spawning = false;
    tr.place(CAR, 16, T0, NORTH, 20, 13.9);
    let minV = Infinity;
    run(tr, [{ id: 1, x, z: -200, vx: 0, vz: 0 }], [], T0, 20, () => { const c = tr.cars.get(CAR); if (c) minV = Math.min(minV, c.v); });
    assert.ok(minV > 13, `someone at x = ${x}: the car keeps its speed (min ${minV.toFixed(2)} m/s)`);
  }
  // still in the lane, at its edge: it stops
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(CAR, 16, T0, NORTH, 20, 13.9);
  run(tr, [{ id: 1, x: 3.1, z: -200, vx: 0, vz: 0 }], [], T0, 25);
  assert.equal(tr.cars.get(CAR)!.v, 0, 'someone at x = 3.1 is in the lane');
});

test('someone who stands in the lane for good: after a minute the car creeps on past them', () => {
  const g = buildGraph(road(600));
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(CAR, 16, T0, NORTH, 20, 13.9);
  const me: Spot = { id: 1, x: 1.6, z: -200, vx: 0, vz: 0 };
  let stoppedAt = 0, movedAt = 0, fastNear = 0, far = 0, gone = false;
  run(tr, [me], [], T0, 120, (now) => {
    const c = tr.cars.get(CAR);
    if (c === undefined) { gone = true; return; }
    far = Math.max(far, -c.z);
    if (c.v == 0 && stoppedAt == 0) stoppedAt = now;
    if (stoppedAt > 0 && movedAt == 0 && c.v > 0) movedAt = now;
    if (movedAt > 0 && -c.z > 190 && -c.z < 200 + c.len / 2 && c.v > CREEP + 0.05) fastNear++;
  });
  assert.ok(stoppedAt > 0, 'it stopped');
  assert.ok(movedAt - stoppedAt >= PERSON_WAIT - 2 * TICK, `it waited ${((movedAt - stoppedAt) / 1000).toFixed(1)} s first`);
  assert.equal(fastNear, 0, 'it passes them at walking pace');
  assert.ok(gone || far > 230, "and then goes on");
});

test('someone who waits at a zebra crossing and never crosses: after a minute the car goes', () => {
  const g = buildGraph(road(600, 200));
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(CAR, 16, T0, NORTH, 20, 13.9);
  const me: Spot = { id: 1, x: -4.2, z: -200, vx: 0, vz: 0 };
  let stoppedAt = 0, movedAt = 0, far = 0, gone = false;
  run(tr, [me], [], T0, 120, (now) => {
    const c = tr.cars.get(CAR);
    if (c === undefined) { gone = true; return; }
    far = Math.max(far, -c.z);
    if (c.v == 0 && stoppedAt == 0) stoppedAt = now;
    if (stoppedAt > 0 && movedAt == 0 && c.v > 0) movedAt = now;
  });
  assert.ok(stoppedAt > 0 && movedAt - stoppedAt >= PERSON_WAIT - 2 * TICK, `it waited ${((movedAt - stoppedAt) / 1000).toFixed(1)} s`);
  assert.ok(gone || far > 260, "and went on");
});

/** Three cars, each coming once the one before has gone past z = -215 (in a queue they wait their time together), on
 *  a road with a zebra crossing at `cross` m, and `me` who may do something each tick: how long each stood before it
 *  went (ms; -1: it never stood and went), and the fastest any was with `me` against it. */
function threeCars(cross: number, me: Spot, seconds: number, each: (now: number, tr: Traffic) => void): { waits: number[]; hit: number } {
  const g = buildGraph(road(600, cross)), tr = new Traffic(g, 1), stood = [0, 0, 0], waits = [-1, -1, -1];
  tr.spawning = false;
  let hit = 0, n = 0;
  run(tr, [me], [], T0, seconds, (now) => {
    if (n < 3 && (n == 0 || (tr.cars.get(CAR + n - 1)?.z ?? -999) < -215)) { tr.place(CAR + n, 16, now, NORTH, 100, 10); n++; }
    each(now, tr);
    for (let i = 0; i < n; i++) {
      const c = tr.cars.get(CAR + i);
      if (c === undefined) continue;
      if (c.v == 0 && stood[i] == 0) stood[i] = now;
      if (stood[i] > 0 && waits[i] < 0 && c.v > 0.3) waits[i] = now - stood[i];
      if (Math.abs(c.x - me.x) < 0.9 + 0.35 && Math.abs(c.z - me.z) < c.len / 2) hit = Math.max(hit, c.v);
    }
  });
  return { waits, hit };
}

test('the cars after one that has waited a minute for someone who stands still wait ten seconds', () => {
  for (const [cross, x] of [[200, -4.2], [0, 1.6]]) {
    const { waits, hit } = threeCars(cross, { id: 1, x, z: -200, vx: 0, vz: 0 }, 150, () => {});
    assert.ok(waits[0] >= PERSON_WAIT - 2 * TICK, `the first: ${(waits[0] / 1000).toFixed(1)} s`);
    for (const w of waits.slice(1)) assert.ok(w >= PERSON_AGAIN - 2 * TICK && w < PERSON_AGAIN + 5000, `one after it: ${(w / 1000).toFixed(1)} s`);
    assert.ok(hit <= CREEP + 0.05, `past them at walking pace (${hit.toFixed(2)} m/s)`);
  }
});

test('someone who has stood a minute and then moves is waited for as anybody, and nobody is driven into', () => {
  // at the kerb by the crossing: once the first car has gone they walk a step along it, and stand again
  const kerb: Spot = { id: 1, x: -4.2, z: -200, vx: 0, vz: 0 };
  let moved = false;
  const a = threeCars(200, kerb, 200, (_, tr) => { if (!moved && (tr.cars.get(CAR)?.z ?? -999) < -215) { moved = true; kerb.z -= 1; } });
  assert.ok(moved && a.waits[1] >= PERSON_WAIT - 2 * TICK, `the second waits its minute: ${(a.waits[1] / 1000).toFixed(1)} s`);
  // or they cross, in front of the second car, after it has stood for them a while
  for (const after of [1000, 5000, 9000, 9900]) {
    const me: Spot = { id: 1, x: -4.2, z: -200, vx: 0, vz: 0 };
    let from = 0;
    const b = threeCars(200, me, 200, (now, tr) => {
      const c = tr.cars.get(CAR + 1), first = tr.cars.get(CAR);
      if (from == 0 && c && c.v == 0 && (first === undefined || first.z < -215)) from = now + after;
      me.vx = from > 0 && now >= from && me.x < 6 ? 1.4 : 0;
      me.x += (me.vx * TICK) / 1000;
      if (me.vx > 0 && me.x > -1.5 && me.x < 3) assert.ok(!c || c.v < 0.3, `it stands while they cross (${c?.v.toFixed(2)} m/s, ${after} ms)`);
    });
    assert.ok(me.x > 5.9, 'they are over');
    assert.equal(b.hit, 0, `nobody is touched (${after} ms)`);
  }
});

// ---- a full ring: every car waits for room behind the next

/** A one-way square of 30 m sides around (0, 0)..(30, -30), with a one-way street in to each corner. */
function ring(): RoadsJson {
  const c: number[][] = [[0, 0], [30, 0], [30, -30], [0, -30]];
  const out: number[][] = [[-40, 40], [70, 40], [70, -70], [-40, -70]];
  return {
    nodes: [...c.map(([x, z], i) => ({ id: `c${i}`, x, z })), ...out.map(([x, z], i) => ({ id: `o${i}`, x, z }))],
    edges: [
      ...c.map(([x, z], i) => {
        const [nx, nz] = c[(i + 1) % 4];
        return { id: `r${i}`, from: `c${i}`, to: `c${(i + 1) % 4}`, kind: 'residential', drivable: true, lanes: 1, oneway: true, maxspeed: 30, width: 4, pts: [[x, z], [nx, nz]] };
      }),
      ...c.map(([x, z], i) => ({ id: `in${i}`, from: `o${i}`, to: `c${i}`, kind: 'residential', drivable: true, lanes: 1, oneway: true, maxspeed: 30, width: 4, pts: [out[i], [x, z]] })),
    ],
  };
}

/** The ring filled bumper to bumper: four cars on each side, none of them able to move. */
function fullRing(g: Graph, tr: Traffic): number[] {
  const ids: number[] = [];
  for (let i = 0; i < g.paths.length; i++) {
    const p = g.paths[i];
    if (p.conn || p.edge > 3) continue;
    for (const s of [2, 7, 12, 17]) {
      const id = CAR + ids.length;
      tr.place(id, 0, T0, i, Math.min(s, p.len - 2), 0); // 3.9 m hatchbacks
      ids.push(id);
    }
  }
  return ids;
}

function ringMoved(tr: Traffic, ids: number[], start: Map<number, number>): number {
  let most = 0;
  for (const id of ids) {
    const c = tr.cars.get(id);
    if (c) most = Math.max(most, Math.abs(c.cur.s - (start.get(id) ?? c.cur.s)) + (c.cur.step > 0 ? 10 : 0));
  }
  return most;
}

test('a full ring in sight of a player: the breaker takes one car off and the ring moves again', () => {
  const g = buildGraph(ring());
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  const ids = fullRing(g, tr);
  const start = new Map(ids.map((id) => [id, tr.cars.get(id)!.cur.s]));
  const me: Spot = { id: 1, x: 15, z: 25, vx: 0, vz: 0 }; // 25 m away: in plain sight
  let at = 0;
  run(tr, [me], [], T0, STUCK_GONE / 1000 + 60, (now) => {
    if (at == 0 && ringMoved(tr, ids, start) > 8) at = now;
  });
  assert.ok(ids.filter((id) => tr.cars.has(id)).length >= ids.length - 2, 'at most a car or two left');
  assert.ok(at > 0, 'the ring moves again');
  assert.ok(at - T0 >= STUCK_GONE - 1000, `not before it had stood for ${STUCK_GONE / 1000} s (moved after ${((at - T0) / 1000).toFixed(0)} s)`);
});

test('stuck where nobody sees it: the cars leave', () => {
  const g = buildGraph(ring());
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  const ids = fullRing(g, tr);
  const me: Spot = { id: 1, x: 15, z: 200, vx: 0, vz: 0 }; // 200 m away, on an active tile
  const before = tr.cleared;
  run(tr, [me], [], T0, STUCK_GONE / 1000 + 5);
  assert.ok(tr.cleared > before, 'stuck cars out of sight left');
  const left = ids.filter((id) => !tr.cars.has(id)).length;
  assert.ok(left > 4, `${left} of the ${ids.length} left, not just the one the breaker takes off`);
});

/**
 * A tiny one-way ring (16 m sides, room for one waiting car on each) with a street in to each
 * corner and a street out of each corner.
 */
function smallRing(): RoadsJson {
  const c: number[][] = [[0, 0], [16, 0], [16, -16], [0, -16]];
  const dir: number[][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const nodes = c.map(([x, z], i) => ({ id: `c${i}`, x, z }));
  const edges = c.map(([x, z], i) => {
    const [nx, nz] = c[(i + 1) % 4];
    return { id: `r${i}`, from: `c${i}`, to: `c${(i + 1) % 4}`, kind: 'residential', drivable: true, lanes: 1, oneway: true, maxspeed: 30, width: 4, pts: [[x, z], [nx, nz]] };
  });
  c.forEach(([x, z], i) => {
    const [dx, dz] = dir[i];
    nodes.push({ id: `in${i}`, x: x + dx * 80, z: z + dz * 40 }, { id: `out${i}`, x: x + dx * 40, z: z + dz * 80 });
    edges.push(
      { id: `in${i}`, from: `in${i}`, to: `c${i}`, kind: 'residential', drivable: true, lanes: 1, oneway: true, maxspeed: 30, width: 4, pts: [[x + dx * 80, z + dz * 40], [x, z]] },
      { id: `out${i}`, from: `c${i}`, to: `out${i}`, kind: 'residential', drivable: true, lanes: 1, oneway: true, maxspeed: 30, width: 4, pts: [[x, z], [x + dx * 40, z + dz * 80]] },
    );
  });
  return { nodes, edges };
}

test('a small ring: cars come in only while a car\'s room on it stays free, and everyone gets through', () => {
  const roads = smallRing();
  const g = buildGraph(roads);
  const loops = smallLoops(g);
  assert.equal(loops.len.length, 1, 'the ring is one small loop');
  const ringLanes = g.paths.map((p, i) => i).filter((i) => !g.paths[i].conn && loops.of[i] == 0);
  assert.equal(ringLanes.length, 4);
  const slots = ringLanes.reduce((n, i) => n + Math.floor((g.paths[i].len + 2) / 6.6), 0);
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  const ids: number[] = [];
  for (let i = 0; i < 4; i++) {
    const lane = g.paths.findIndex((p) => !p.conn && roads.edges[p.edge].id == `in${i}`);
    for (const s of [60, 50, 40, 30]) { const id = CAR + ids.length; tr.place(id, 0, T0, lane, s, 0); ids.push(id); }
  }
  const me: Spot = { id: 1, x: 8, z: 60, vx: 0, vz: 0 };
  let most = 0;
  run(tr, [me], [], T0, 240, () => {
    let on = 0;
    for (const c of tr.cars.values()) if (loops.of[c.cur.lane] == 0) on++;
    most = Math.max(most, on);
  });
  assert.ok(most <= Math.max(slots - 1, 1), `${most} cars on a ring with room for ${slots}`);
  assert.equal(ids.filter((id) => tr.cars.has(id)).length, 0, 'every car got through and left');
});

// ---- junctions too close together to wait between

/**
 * A street west to east with two junctions 8 m apart: A at (0, 0) with a street north, B at
 * (8, 0) with a street south. The lane between them is shorter than a car.
 */
function twoJunctions(): RoadsJson {
  const pts: [string, number, number][] = [['W', -100, 0], ['A', 0, 0], ['N', 0, -100], ['B', 8, 0], ['S', 8, 100], ['E', 108, 0]];
  const edge = (id: string, a: string, b: string) => {
    const p = pts.find((q) => q[0] == a)!, q = pts.find((r) => r[0] == b)!;
    return { id, from: a, to: b, kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 40, width: 6.5, pts: [[p[1], p[2]], [q[1], q[2]]] };
  };
  return { nodes: pts.map(([id, x, z]) => ({ id, x, z })), edges: [edge('w', 'W', 'A'), edge('n', 'A', 'N'), edge('link', 'A', 'B'), edge('s', 'B', 'S'), edge('e', 'B', 'E')] };
}

test('junctions closer together than a car: a car enters the first only when it can go on through the second', () => {
  const roads = twoJunctions();
  const g = buildGraph(roads);
  const P = g.paths;
  const laneOf = (edge: string, toNode: string) => P.findIndex((p) => !p.conn && roads.edges[p.edge].id == edge && roads.nodes[p.node].id == toNode);
  const west = laneOf('w', 'A'), link = laneOf('link', 'B'), east = laneOf('e', 'E'), south = laneOf('s', 'B');
  assert.ok(P[link].len < 3, `the lane between them is ${P[link].len.toFixed(1)} m`);
  // a car going straight through both
  let x = CAR;
  for (; ; x++) {
    const a = pick(g, west, x, 0);
    if (a < 0 || P[a].next[0] != link) continue;
    const b = pick(g, link, x, 2);
    if (b >= 0 && P[b].next[0] == east) break;
  }
  // a car in junction B, turning right out of the south street into the east one, held there by
  // someone standing in the east street just past the junction
  const turn = P.findIndex((p) => p.conn && p.from == south && p.next[0] == east);
  assert.ok(turn >= 0 && P[turn].conflicts.length > 0);
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(x, 16, T0, west, P[west].len - 60, 10);
  tr.place(CAR - 1, 16, T0, turn, P[turn].len - 2.5, 0);
  const out = P[east];
  const person: Spot = { id: 1, x: out.xs[0] + 3, z: out.zs[0], vx: 0, vz: 0 };
  let stoppedOn = -1;
  run(tr, [person], [], T0, 20, () => {
    const c = tr.cars.get(x)!;
    if (c.v < 0.05 && stoppedOn < 0) stoppedOn = c.cur.lane;
  });
  assert.equal(stoppedOn, west, `it waits before junction A, not in it (stopped on ${P[stoppedOn]?.conn ? 'a junction path' : 'lane ' + stoppedOn})`);
});
