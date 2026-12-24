// Stage 2 behaviour: cars stop for people in the road, for props lying in it and at zebra
// crossings, and give way at junctions (docs/design/traffic.md, "Behaviour").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, len2, type RoadsJson, type Graph } from './graph.ts';
import { People } from './people.ts';
import { gridRoads } from './testTown.ts';
import { pick } from './motion.ts';
import { Traffic, STOP_GAP, CREEP, PROP_WAIT, type Spot, type Thing } from './sim.ts';
import { DRIVE_HALF_LEN } from '../../protocol/src/drive.ts';
import { CarView, BRAKE, LEFT, RIGHT, type CarPose } from './view.ts';
import type { CarSeg } from './motion.ts';

const T0 = 1.8e12;
const TICK = 100;

/** A two-way tertiary road from (0, 0) north, `len` m, optionally with a zebra crossing at `cross` m. */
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

/** The lane going north from (0, 0) (the first lane built). */
const NORTH = 0;
const CAR = 20000000;

function northbound(g: Graph): number {
  const p = g.paths[NORTH];
  assert.ok(!p.conn && p.zs[p.zs.length - 1] < p.zs[0], 'lane 0 goes north');
  return NORTH;
}

/** Runs `seconds` of 10 Hz ticks; `each` sees every tick. */
function run(tr: Traffic, people: Spot[], props: Thing[], from: number, seconds: number, each: (now: number) => void): number {
  let now = from;
  for (let i = 0; i < seconds * 1000 / TICK; i++) {
    now += TICK;
    tr.step(now, people, props);
    each(now);
  }
  return now;
}

/** How far along the northbound road (m from z = 0) the car's front bumper is. */
function front(tr: Traffic, id: number): number {
  const c = tr.cars.get(id)!;
  return -c.z + c.len / 2;
}

test('a car stops short of a player standing in its lane, waits, and drives on once they step away', () => {
  const g = buildGraph(road(600));
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(CAR, 16, T0, northbound(g), 20, 13.9);
  const me: Spot = { id: 1, x: 1.6, z: -200, vx: 0, vz: 0 };
  let maxFront = 0;
  let now = run(tr, [me], [], T0, 30, () => { maxFront = Math.max(maxFront, front(tr, CAR)); });
  const c = tr.cars.get(CAR)!;
  assert.equal(c.v, 0, 'it has stopped');
  assert.ok(maxFront <= 200 - STOP_GAP + 0.6, `its front stays ${STOP_GAP} m short of them (front at ${maxFront.toFixed(2)})`);
  assert.ok(maxFront > 200 - STOP_GAP - 3, `close, not miles away (front at ${maxFront.toFixed(2)})`);
  const segs = tr.issued;
  now = run(tr, [me], [], now, 10, () => {});
  assert.equal(tr.issued, segs, 'waiting costs no messages');
  me.x = 8; // onto the verge
  run(tr, [me], [], now, 15, () => {});
  assert.ok(front(tr, CAR) > 260, `it drove on (front at ${front(tr, CAR).toFixed(1)})`);
});

test('people on the pavement or in the other lane don\'t stop a car', () => {
  const g = buildGraph(road(600));
  for (const x of [4.0, -1.6]) {
    const tr = new Traffic(g, 1);
    tr.spawning = false;
    tr.place(CAR, 16, T0, northbound(g), 20, 13.9);
    let minV = Infinity;
    run(tr, [{ id: 1, x, z: -200, vx: 0, vz: 0 }], [], T0, 20, () => {
      const c = tr.cars.get(CAR);
      if (c) minV = Math.min(minV, c.v);
    });
    assert.ok(minV > 13, `someone at x = ${x}: the car keeps its speed (min ${minV.toFixed(2)} m/s)`);
  }
});

test('a car brakes for someone stepping off the kerb before they are in its lane', () => {
  const g = buildGraph(road(600));
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(CAR, 16, T0, northbound(g), 140, 13.9);
  // on the pavement 40 m ahead, walking briskly into the road
  tr.step(T0 + TICK, [{ id: 1, x: 4.0, z: -180, vx: -3, vz: 0 }], []);
  assert.ok(tr.cars.get(CAR)!.seg.a < 0, 'braking at once');
  // the same person standing still at the kerb: no reason to brake
  const calm = new Traffic(g, 1);
  calm.spawning = false;
  calm.place(CAR, 16, T0, northbound(g), 140, 13.9);
  calm.step(T0 + TICK, [{ id: 1, x: 4.0, z: -180, vx: 0, vz: 0 }], []);
  assert.equal(calm.cars.get(CAR)!.seg.a, 0);
});

test('a prop lying in the road: the car stops, waits, then creeps on to nudge it aside', () => {
  const g = buildGraph(road(600));
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(CAR, 16, T0, northbound(g), 20, 13.9);
  const people: Spot[] = [{ id: 1, x: 40, z: -200, vx: 0, vz: 0 }];
  const props: Thing[] = [{ x: 1.6, z: -200, r: 0.4 }];
  let stoppedAt = 0, movedAt = 0, fastNear = 0;
  run(tr, people, props, T0, 40, (now) => {
    const c = tr.cars.get(CAR)!;
    if (c.v == 0 && stoppedAt == 0) stoppedAt = now;
    if (stoppedAt > 0 && movedAt == 0 && c.v > 0) movedAt = now;
    if (movedAt > 0 && -c.z > 194 && -c.z < 200 + c.len / 2 - 0.3 && c.v > CREEP + 0.05) fastNear++; // reaching it and over it
  });
  assert.ok(stoppedAt > 0, 'it stopped');
  assert.ok(movedAt - stoppedAt >= PROP_WAIT - 2 * TICK, `it waited ${(movedAt - stoppedAt) / 1000} s first`);
  assert.equal(fastNear, 0, 'it passes the prop at walking pace');
  assert.ok(front(tr, CAR) > 230, 'and then goes on');
});

test('a zebra crossing: cars stop for someone waiting at it, and go once they have crossed', () => {
  const g = buildGraph(road(600, 200));
  assert.ok(g.nodeCross[1], 'the crossing node is marked');
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(CAR, 16, T0, northbound(g), 20, 13.9);
  const me: Spot = { id: 1, x: -4.2, z: -200, vx: 0, vz: 0 }; // on the far pavement, at the stripes
  let maxFront = 0;
  let now = run(tr, [me], [], T0, 25, () => { maxFront = Math.max(maxFront, front(tr, CAR)); });
  assert.equal(tr.cars.get(CAR)!.v, 0, 'it waits');
  assert.ok(maxFront < 200 - 1.5, `before the stripes (front at ${maxFront.toFixed(2)})`);
  me.x = -30; me.z = -230; // crossed and gone
  run(tr, [me], [], now, 15, () => {});
  assert.ok(front(tr, CAR) > 230, 'it drives on');
});

test('a zebra crossing: a car too close to stop gently goes on over it', () => {
  const g = buildGraph(road(600, 200));
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(CAR, 16, T0, NORTH, 185, 13.9);
  let minV = Infinity;
  run(tr, [{ id: 1, x: -4.2, z: -200, vx: 0, vz: 0 }], [], T0, 3, () => { minV = Math.min(minV, tr.cars.get(CAR)!.v); });
  assert.ok(minV > 13, `no emergency stop for a crossing (min ${minV.toFixed(2)} m/s)`);
});

// ---- junctions

type Arm = 'n' | 's' | 'e' | 'w';
const ARM: Record<Arm, number[]> = { n: [0, -100], s: [0, 100], e: [100, 0], w: [-100, 0] };
const OPPOSITE: Record<Arm, Arm> = { n: 's', s: 'n', e: 'w', w: 'e' };

/** A crossroads at (0, 0) with 100 m arms; `major` arms are tertiary, the others residential. */
function crossroads(major: Arm[] = []): RoadsJson {
  const arms: Arm[] = ['n', 's', 'e', 'w'];
  return {
    nodes: [{ id: 'c', x: 0, z: 0 }, ...arms.map((k) => ({ id: k, x: ARM[k][0], z: ARM[k][1] }))],
    edges: arms.map((k) => ({
      id: k, from: 'c', to: k, kind: major.includes(k) ? 'tertiary' : 'residential', drivable: true,
      lanes: 2, oneway: false, maxspeed: 40, width: 6.5, pts: [[0, 0], ARM[k]],
    })),
  };
}

/** The lane coming in to the junction from arm `k`. */
function laneFrom(g: Graph, roads: RoadsJson, k: Arm): number {
  return g.paths.findIndex((p) => !p.conn && p.node == 0 && roads.edges[p.edge].to == k);
}

/** A car id whose route goes straight over the junction from arm `k`. */
function straightCar(g: Graph, roads: RoadsJson, k: Arm, after: number): number {
  const lane = laneFrom(g, roads, k);
  for (let id = after + 1; ; id++) {
    const c = pick(g, lane, id, 0);
    if (c >= 0 && roads.edges[g.paths[g.paths[c].next[0]].edge].to == OPPOSITE[k]) return id;
  }
}

/** Cars on crossing junction paths at once: a crash. */
function noMeeting(tr: Traffic) {
  const P = tr.g.paths;
  for (const a of tr.cars.values()) {
    for (const b of tr.cars.values()) {
      if (a.id < b.id && P[a.cur.lane].conn && P[a.cur.lane].conflicts.includes(b.cur.lane)) assert.fail(`cars ${a.id} and ${b.id} meet in the junction`);
    }
  }
}

/** Places a car coming from each arm `d` m before its line at `v`; returns who entered the junction in which order. */
function junctionOrder(major: Arm[], cars: { arm: Arm; d: number; v: number }[], seconds: number): Arm[] {
  const roads = crossroads(major);
  const g = buildGraph(roads);
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  const ids: number[] = [];
  let last = CAR;
  for (const c of cars) {
    const id = straightCar(g, roads, c.arm, last);
    last = id;
    ids.push(id);
    const lane = laneFrom(g, roads, c.arm);
    tr.place(id, 16, T0, lane, g.paths[lane].len - c.d - 2.3, c.v);
  }
  const order: Arm[] = [];
  run(tr, [{ id: 1, x: 40, z: 40, vx: 0, vz: 0 }], [], T0, seconds, () => {
    noMeeting(tr);
    for (let i = 0; i < ids.length; i++) {
      const car = tr.cars.get(ids[i]);
      if (car && g.paths[car.cur.lane].conn && !order.includes(cars[i].arm)) order.push(cars[i].arm);
    }
  });
  return order;
}

test('equal roads: give way to the car coming from the right', () => {
  // coming north from the south arm, the east arm is on the right
  assert.deepEqual(junctionOrder([], [{ arm: 's', d: 20, v: 8 }, { arm: 'e', d: 22, v: 8 }], 20), ['e', 's']);
  // and the west arm on the left: the car from the south goes first
  assert.deepEqual(junctionOrder([], [{ arm: 's', d: 22, v: 8 }, { arm: 'w', d: 20, v: 8 }], 20), ['s', 'w']);
});

test('the bigger road goes first, even from the left and even when it arrives later', () => {
  assert.deepEqual(junctionOrder(['e', 'w'], [{ arm: 's', d: 15, v: 8 }, { arm: 'w', d: 30, v: 10 }], 20), ['w', 's']);
});

test('four cars arriving at once from every side all get through: the junction never locks up', () => {
  const order = junctionOrder([], [{ arm: 'n', d: 20, v: 8 }, { arm: 'e', d: 20, v: 8 }, { arm: 's', d: 20, v: 8 }, { arm: 'w', d: 20, v: 8 }], 40);
  assert.equal(order.length, 4, `all four went (${order.join(', ')})`);
});

test('a roundabout: cars on the ring go first, though they come from the left', () => {
  // a one-way ring, anticlockwise seen from above (east, north, west, south), and an arm from the south
  const ring: [string, number, number][] = [['E', 20, 0], ['N', 0, -20], ['W', -20, 0], ['S', 0, 20]];
  const roads: RoadsJson = {
    nodes: [...ring.map(([id, x, z]) => ({ id, x, z })), { id: 'A', x: 0, z: 120 }],
    edges: [
      ...ring.map(([id, x, z], i) => {
        const [nid, nx, nz] = ring[(i + 1) % 4];
        return { id: `${id}${nid}`, from: id, to: nid, kind: 'residential', drivable: true, lanes: 1, oneway: true, maxspeed: 30, width: 6, roundabout: true, pts: [[x, z], [nx, nz]] };
      }),
      { id: 'arm', from: 'A', to: 'S', kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 40, width: 6.5, pts: [[0, 120], [0, 20]] },
    ],
  };
  const g = buildGraph(roads);
  const S = 3;
  const into = (edge: string) => g.paths.findIndex((p) => !p.conn && p.node == S && roads.edges[p.edge].id == edge);
  const onRing = into('WS'), fromArm = into('arm');
  const toEast = (lane: number, after: number) => {
    for (let id = after + 1; ; id++) {
      const c = pick(g, lane, id, 0);
      if (c >= 0 && roads.edges[g.paths[g.paths[c].next[0]].edge].id == 'SE') return id;
    }
  };
  const a = toEast(onRing, CAR), b = toEast(fromArm, a);
  assert.ok(g.paths[onRing].round && !g.paths[fromArm].round);
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(a, 16, T0, onRing, Math.max(0, g.paths[onRing].len - 12), 6);
  tr.place(b, 16, T0, fromArm, g.paths[fromArm].len - 12, 6);
  const order: number[] = [];
  run(tr, [{ id: 1, x: 40, z: 60, vx: 0, vz: 0 }], [], T0, 15, () => {
    noMeeting(tr);
    for (const id of [a, b]) {
      const c = tr.cars.get(id);
      if (c && g.paths[c.cur.lane].conn && !order.includes(id)) order.push(id);
    }
  });
  assert.deepEqual(order, [a, b], 'the ring car first, then the one coming in');
});

test('lights: indicators from 35 m before a turn until it is done, brake lights while slowing or standing', () => {
  const roads = crossroads();
  const g = buildGraph(roads);
  const lane = laneFrom(g, roads, 's');
  const turning = (turn: number) => {
    for (let id = CAR; ; id++) if (g.paths[pick(g, lane, id, 0)].turn == turn) return id;
  };
  const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
  const lights = (id: number, a: number, vt: number, t: number) => {
    const view = new CarView(g);
    const seg: CarSeg = { id, t: T0, lane, step: 0, s: g.paths[lane].len - 60, v: 10, a, vt, kind: 16 };
    view.apply([seg], [], T0);
    view.exact(id, t, pose);
    return view.signals(id, pose.v);
  };
  const left = turning(-1), right = turning(1), straight = turning(0);
  assert.equal(lights(left, 0, 10, T0), 0, '60 m before the junction: nothing yet');
  assert.equal(lights(left, 0, 10, T0 + 3000), LEFT, '30 m before a left turn');
  assert.equal(lights(right, 0, 10, T0 + 3000), RIGHT);
  assert.equal(lights(straight, 0, 10, T0 + 3000), 0, 'straight on: no indicator');
  assert.equal(lights(left, 0, 10, T0 + 6300), LEFT, 'while turning');
  assert.equal(lights(straight, -2, 0, T0 + 1000), BRAKE, 'slowing down');
  assert.equal(lights(straight, -2, 0, T0 + 20000), BRAKE, 'standing');
  assert.equal(lights(straight, -2, 5, T0 + 20000), 0, 'slowed to its new speed: brakes off');
});

test('a player riding a train (rides) is seen but never stopped for', () => {
  const g = buildGraph(road(600));
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(CAR, 16, T0, northbound(g), 20, 13.9);
  let minV = Infinity;
  run(tr, [{ id: 1, x: 1.6, z: -200, vx: 0, vz: 0, rides: true }], [], T0, 20, () => {
    const c = tr.cars.get(CAR);
    if (c) minV = Math.min(minV, c.v);
  });
  assert.ok(minV > 13, `the car keeps its speed (min ${minV.toFixed(2)} m/s)`);
});

test('a car stops behind a player\'s car as behind any other, bumper to bumper', () => {
  const g = buildGraph(road(600));
  const tr = new Traffic(g, 1);
  tr.spawning = false;
  tr.place(CAR, 16, T0, northbound(g), 20, 13.9);
  const taxi: Spot = { id: 1, x: 1.6, z: -200, vx: 0, vz: 0, drives: true };
  let maxFront = 0;
  const now = run(tr, [taxi], [], T0, 30, () => { maxFront = Math.max(maxFront, front(tr, CAR)); });
  assert.equal(tr.cars.get(CAR)!.v, 0, 'it has stopped');
  assert.ok(200 - DRIVE_HALF_LEN - maxFront > 1.3 && 200 - DRIVE_HALF_LEN - maxFront < 5, `room to the taxi's bumper: ${(200 - DRIVE_HALF_LEN - maxFront).toFixed(2)} m`);
  taxi.z = -500;
  run(tr, [taxi], [], now, 15, () => {});
  assert.ok(front(tr, CAR) > 260, 'and drives on when it has gone');
});

test('somebody who drives past a zebra crossing isn\'t about to walk over it', () => {
  const slowest = (drives: boolean) => {
    const g = buildGraph(road(600, 200));
    const tr = new Traffic(g, 1);
    tr.spawning = false;
    tr.place(CAR, 16, T0, northbound(g), 20, 13.9);
    let least = Infinity;
    // in the other lane, beside the crossing
    run(tr, [{ id: 1, x: -2.6, z: -200, vx: 0, vz: 0, drives }], [], T0, 20, () => { const c = tr.cars.get(CAR); if (c) least = Math.min(least, c.v); });
    return least;
  };
  assert.ok(slowest(false) < 0.1, 'it stops for one on foot');
  assert.ok(slowest(true) > 10, 'not for one in a car');
});

test('a car waits behind a bus that stands, however long, and drives on when it has gone', () => {
  const g = buildGraph(road(600));
  /** Where the car's front is after 50 and 170 s behind what stands at 200 m, and 10 s after that has gone. */
  const behind = (id: number): number[] => {
    const tr = new Traffic(g, 1), crowd = new People(), out: number[] = [];
    tr.spawning = false;
    tr.place(CAR, 16, T0, northbound(g), 20, 13.9);
    const it: Spot = { id, x: 1.6, z: -200, vx: 0, vz: 0, drives: true }, me: Spot = { id: 5, x: 60, z: -200, vx: 0, vz: 0, rides: true };
    for (let now = T0 + TICK; now <= T0 + 180000; now += TICK) {
      const there = now <= T0 + 170000, people = there && id >= 0 ? [me, it] : [me];
      crowd.update(now, people, there && id < 0 ? [it] : []);
      tr.step(now, people, [], crowd);
      if (now === T0 + 50000 || now === T0 + 170000 || now === T0 + 180000) out.push(tr.cars.has(CAR) ? front(tr, CAR) : 600);     // (at the road's end it is gone)
    }
    return out;
  };
  const [first, last, gone] = behind(-1);
  assert.ok(first > 180 && last < 198 && Math.abs(last - first) < 0.1, `it stands behind the bus: ${first} and ${last}`);
  assert.ok(gone > 210, `and drives on: ${gone}`);
  // (somebody in a car of their own who stands in the road is waited out, as before)
  assert.ok(behind(1)[1] > 210);
});

test('no car enters a junction a bus is about to drive through, and one in it already drives on out', () => {
  const g = buildGraph(gridRoads(6, 110, -300, 300)), tr = new Traffic(g, 11), crowd = new People();
  tr.fixedBusy = 1;
  const me: Spot[] = [{ id: 1, x: 20, z: 20, vx: 0, vz: 0, rides: true }];
  // the junction nearest the middle, and a bus 40 m from it that means to go straight through
  let node = 0;
  for (let i = 0; i < g.nodeX.length; i++) if (g.nodeDeg[i] > 2 && len2(g.nodeX[i], g.nodeZ[i]) < len2(g.nodeX[node], g.nodeZ[node])) node = i;
  const bus: Spot = { id: -1, x: g.nodeX[node] + 40, z: g.nodeZ[node] + 40, vx: 0, vz: 0, rides: false, drives: true };
  const way: number[] = [], LANE = 1.6;
  for (let d = -16; d <= 16; d += 4) { way.push(g.nodeX[node] + LANE); way.push(g.nodeZ[node] + d); }
  // (a turn round another corner keeps clear of the bus)
  const over = new Set(g.paths.flatMap((p, i) => (p.conn && p.node === node && p.xs.some((x, k) => Math.abs(x - g.nodeX[node] - LANE) < 2 && Math.abs(p.zs[k] - g.nodeZ[node]) < 16) ? [i] : [])));
  const inIt = () => [...tr.cars.values()].filter((c) => over.has(c.cur.lane));
  let now = 1.8e12, came = 0, crossed = 0, waited = 0;
  const seen = new Set<number>();
  for (let i = 0; i < 15 * 900; i++) {
    now += 1000 / 15;
    // half a minute with it on its way, half a minute without
    const on = i % 900 >= 450;
    // (whoever is in it, or so near that it has its way reserved, drives on)
    if (i % 900 === 450) for (const c of tr.cars.values()) if (inIt().includes(c) || c.holds.some((h) => g.paths[h].node === node)) seen.add(c.id);
    crowd.update(Math.floor(now), me, [bus], on ? way : []);
    tr.step(now, me, [], crowd);
    if (i % 900 === 0) seen.clear();
    if (on) came += inIt().filter((c) => !seen.has(c.id)).length;
    if (on && i % 900 === 899) { assert.equal(inIt().length, 0, 'one still stands in it'); waited += [...tr.cars.values()].filter((c) => c.stillAt >= 0 && g.paths[c.cur.lane].node === node).length; }
    if (!on) crossed += inIt().length;
  }
  assert.equal(came, 0);
  assert.ok(crossed > 100 && waited > 3, `${crossed} and ${waited}`);
});
