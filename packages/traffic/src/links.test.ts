import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, type RoadsJson } from './graph.ts';
import { Traffic, GAP, type Spot } from './sim.ts';
import { pointOn } from './motion.ts';
import { linkSummary } from './testTown.ts';
import { afterStep, beforeStep, idFirst, idLast, linkNode, withLinks, type Join, type LinkFile } from './links.ts';

/** linkSummary(): the server's compiled simulation must give exactly these */
const LINK_SUMMARY = [11, 12, 0, 8, 7, 4129116];

/** Two towns' graphs on one straight road west to east: A from x = -L to the hand-over at 0, B from 0 to L. */
function towns(L = 600) {
  const road = (id: string, x0: number, x1: number): RoadsJson => ({
    nodes: [{ id: `${id}0`, x: x0, z: 0 }, { id: `${id}1`, x: (x0 + x1) / 2, z: 0 }],
    edges: [{ id: `${id}e`, from: `${id}0`, to: `${id}1`, kind: 'tertiary', drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts: [[x0, 0], [(x0 + x1) / 2, 0]] }],
  });
  const file: LinkFile = {
    links: [{ a: '', b: 'b', node: 'link', x: 0, z: 0, length: 2 * L }],
    graphs: [
      { key: '', nodes: [{ id: 'link', x: 0, z: 0, control: 'link' }], edges: [{ id: 'link:a', from: 'A1', to: 'link', kind: 'tertiary', drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts: [[-L / 2, 0], [0, 0]] }], cut: [] },
      { key: 'b', nodes: [{ id: 'link', x: 0, z: 0, control: 'link' }], edges: [{ id: 'link:b', from: 'link', to: 'B1', kind: 'tertiary', drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts: [[0, 0], [L / 2, 0]] }], cut: [] },
    ],
  };
  const ga = buildGraph(withLinks(road('A', -L, 0), '', file)), gb = buildGraph(withLinks(road('B', L, 0), 'b', file));
  const a = new Traffic(ga, 1), b = new Traffic(gb, 2);
  a.ids(idFirst(0), idLast(0)); b.ids(idFirst(1), idLast(1));
  const j: Join = { a, b, na: linkNode(ga, 0, 0), nb: linkNode(gb, 0, 0) };
  return { a, b, j, ga, gb };
}
/** The lane of graph `t` running east (towards +x) through x. */
const eastLane = (t: Traffic) => t.g.paths.findIndex((p) => !p.conn && p.xs[p.xs.length - 1]! > p.xs[0]! && t.g.nodeLink[p.node]);
const tick = (j: Join, now: number, players: Spot[]) => { beforeStep([j]); j.a.step(now, players); j.b.step(now, players); afterStep([j], now); };

test('each graph gets its half of the link, and the same link node', () => {
  const { ga, gb, j } = towns();
  assert.ok(j.na >= 0 && j.nb >= 0);
  assert.ok(ga.nodeLink[j.na] && gb.nodeLink[j.nb]);
  assert.ok(Math.abs(ga.nodeX[j.na]! - gb.nodeX[j.nb]!) < 1e-9);
  // a car coming to it from A ends its lane there; B's lane out of it starts there, on the same side of the road
  const into = ga.paths.findIndex((p) => !p.conn && p.node == j.na), out = gb.paths.findIndex((p) => !p.conn && p.start == j.nb && p.xs[p.xs.length - 1]! > 0);
  const pa = ga.paths[into]!, pb = gb.paths[out]!;
  assert.ok(Math.hypot(pa.xs[pa.xs.length - 1]! - pb.xs[0]!, pa.zs[pa.zs.length - 1]! - pb.zs[0]!) < 1e-6, 'the lanes meet');
});

test('a car drives on from one graph into the other: same id and kind, same place, same speed, never in both', () => {
  const { a, b, j } = towns();
  a.spawning = false; b.spawning = false;
  const players: Spot[] = [{ id: 1, x: 0, z: 30, vx: 0, vz: 0 }];
  let now = 1_800_000_000_000;
  const lane = eastLane(a);
  a.place(42, 5 * 16 + 3, now, lane, a.g.paths[lane]!.len - 120, 20);
  let crossed = -1, last = { x: 0, z: 0 };
  for (let i = 0; i < 15 * 20; i++) {
    now += 1000 / 15;
    tick(j, now, players);
    const inA = a.cars.get(42), inB = b.cars.get(42);
    assert.ok(!(inA && inB), 'never in both');
    assert.ok(inA || inB, 'never in neither');
    const c = (inA ?? inB)!;
    const pt = pointOn((inA ? a : b).g, c.cur.lane, c.cur.s, { x: 0, z: 0 });
    if (i > 0) assert.ok(Math.hypot(pt.x - last.x, pt.z - last.z) < 2.5, `no jump: ${pt.x - last.x}`);
    last = pt;
    if (inB && crossed < 0) { crossed = i; assert.equal(inB.kind, 5 * 16 + 3); assert.ok(inB.v > 15, `kept its speed: ${inB.v}`); }
  }
  assert.ok(crossed > 0, 'it crossed');
  assert.equal(b.adopted, 1);
});

test('a car waits short of the hand-over for a car standing just past it, and for a player 5 m past it, then goes on', () => {
  for (const what of ['car', 'player'] as const) {
    const { a, b, j } = towns();
    a.spawning = false; b.spawning = false;
    let now = 1_800_000_000_000;
    const la = eastLane(a), lb = b.g.paths.findIndex((p) => !p.conn && p.start == j.nb && p.xs[p.xs.length - 1]! > 0);
    // a car standing just past it (for a player 9 m on), or a player 5 m past it
    if (what === 'car') b.place(16777216 + 7, 0, now, lb, 3, 0);
    const players: Spot[] = [{ id: 1, x: what === 'car' ? 9 : 5, z: b.g.paths[lb]!.zs[0]!, vx: 0, vz: 0 }];
    a.place(42, 0, now, la, a.g.paths[la]!.len - 150, 18);
    for (let i = 0; i < 15 * 30; i++) {
      now += 1000 / 15;
      tick(j, now, players);
      const c = a.cars.get(42);
      assert.ok(c, `${what}: it waits in A, not handed over into the ${what}`);
    }
    const c = a.cars.get(42)!;
    assert.ok(c.v < 0.3, `${what}: it stands`);
    // its front short of what it waits for past the hand-over, by the gap a car keeps (or the stop gap for a player)
    const front = c.cur.s + c.len / 2 - a.g.paths[la]!.len, o = b.cars.get(16777216 + 7);
    const wall = what === 'car' ? o!.cur.s - o!.len / 2 : players[0]!.x - 2.5;
    assert.ok(wall - front >= GAP * 0.9, `${what}: ${(wall - front).toFixed(2)} m short of it`);
    // the way clears: it goes on into B
    if (what === 'car') b.cars.delete(16777216 + 7);
    players[0] = { id: 1, x: 0, z: 40, vx: 0, vz: 0 };
    for (let i = 0; i < 15 * 30 && a.cars.has(42); i++) { now += 1000 / 15; tick(j, now, players); }
    assert.ok(!a.cars.has(42) && b.cars.has(42), `${what}: it went on`);
  }
});

test('no room past the hand-over: the car is gone as at any dead end (never both, never neither twice)', () => {
  const { a, b, j } = towns();
  a.spawning = false; b.spawning = false;
  const now = 1_800_000_000_000;
  const lb = b.g.paths.findIndex((p) => !p.conn && p.start == j.nb && p.xs[p.xs.length - 1]! > 0);
  b.place(16777216 + 8, 0, now, lb, 2, 0);
  assert.equal(b.adopt(j.nb, { id: 9, kind: 0, v: 10, over: 0.5, t: now, node: -1 }, now), false);
  assert.ok(!b.cars.has(9));
  assert.equal(b.refused, 1);
});

test('rush hour both ways with a player 5 m past the hand-over on either side: no two cars overlap there, none stuck for 180 s', () => {
  for (const side of [1, -1]) {
    const { a, b, j } = towns(900);
    a.fixedBusy = 1; b.fixedBusy = 1;
    const players: Spot[] = [{ id: 1, x: 5 * side, z: 1.625, vx: 0, vz: 0 }, { id: 2, x: -700, z: 40, vx: 0, vz: 0 }, { id: 3, x: 700, z: 40, vx: 0, vz: 0 }];
    let now = 1_800_000_000_000;
    const still = new Map<number, number>();
    for (let i = 0; i < 15 * 600; i++) {
      now += 1000 / 15;
      tick(j, now, players);
      a.batches(players); b.batches(players);
      if (i % 15) continue;
      const near: { x: number; z: number; len: number; id: number }[] = [];
      for (const t of [a, b]) for (const c of t.cars.values()) {
        if (Math.abs(c.x) < 40) near.push({ x: c.x, z: c.z, len: c.len, id: c.id });
        if (c.v < 0.1) { if (!still.has(c.id)) still.set(c.id, now); assert.ok(now - still.get(c.id)! < 180_000, `car ${c.id} stuck at ${c.x.toFixed(1)}`); }
        else still.delete(c.id);
      }
      for (let p = 0; p < near.length; p++) for (let q = p + 1; q < near.length; q++) {
        const A = near[p]!, B = near[q]!;
        if (Math.abs(A.z - B.z) > 1.5) continue;               // the other lane
        // (bumper to bumper: a car creeping up to a standing one may come within 0.3 m, as anywhere in town: sim.ts)
        if (!(Math.abs(A.x - B.x) > (A.len + B.len) / 2 + 0.1)) {
          const dump = [a, b].flatMap((t, k) => [...t.cars.values()].filter((c) => Math.abs(c.x) < 40).map((c) => `${k ? 'B' : 'A'} ${c.id} lane ${c.cur.lane} s ${c.cur.s.toFixed(1)} x ${c.x.toFixed(1)} z ${c.z.toFixed(1)} v ${c.v.toFixed(1)} why ${c.why} len ${c.len.toFixed(1)}`));
          assert.fail(`side ${side} t ${i / 15}s: cars ${A.id} and ${B.id} overlap at x ${A.x.toFixed(1)}\n${dump.join('\n')}`);
        }
      }
    }
    assert.ok(a.adopted + b.adopted > 10, `cars went on between the towns: ${a.adopted + b.adopted}`);
  }
});

test('the fixed run over a link (the Velt server tests compare the same numbers: server/tests/links.test.velt)', () => {
  const sum = linkSummary();
  console.log('linkSummary', JSON.stringify(sum));
  assert.ok(sum[0]! > 3 && sum[1]! > 3, `cars went on both ways: ${sum}`);
  assert.deepEqual(sum, LINK_SUMMARY);
});
