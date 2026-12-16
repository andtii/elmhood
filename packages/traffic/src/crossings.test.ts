// Cars at level crossings: they stop at a closed one, never stand on the track, get off it when the
// warning begins whatever is in their way, and the queues don't lock the town.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildGraph, type RoadsJson } from './graph.ts';
import { pick } from './motion.ts';
import { withLinks, type LinkFile } from './links.ts';
import { GAP, STUCK_GONE, Traffic, W_TRAIN, type Gate, type Spot, type Thing } from './sim.ts';
import { crossingRun } from './testTown.ts';

const T0 = 1.8e12, TICK = 1000 / 15, CAR = 20000000;
const VAN = 3 * 16, LONGEST = 5.3;
const TOWN = join(import.meta.dirname, '../../../town');
const read = <T>(f: string) => JSON.parse(readFileSync(join(TOWN, f), 'utf8')) as T;
const all = read<{ crossings: { id: string; x: number; z: number; area: string; line: number }[] }>('crossings.json').crossings;
// (no car drives on those out in the country: `COUNTRY` in packages/protocol/src/crossings.ts)
const file = { crossings: all.filter((c) => c.area !== 'country') };

const traffics = new Map<string, () => Traffic>();
function townOf(area: string, seed = 5): Traffic {
  let make = traffics.get(area);
  if (!make) {
    const g = buildGraph(withLinks(read<RoadsJson>(area ? `areas/${area}/roads.gen.json` : 'roads.gen.json'), area, read<LinkFile>('links.gen.json')));
    traffics.set(area, (make = () => new Traffic(g, seed)));
  }
  const tr = make();
  tr.setGates(file.crossings.filter((c) => c.area === area).map((c) => ({ id: c.id, x: c.x, z: c.z, line: c.line, shut: false })));
  return tr;
}
const gateOf = (tr: Traffic, id: string): Gate => tr.gates.find((g) => g.id === id)!;

/** How far car `c`'s middle is past the crossing's middle along `lane` (m; negative: before), or null off that lane. */
const along = (tr: Traffic, id: number, at: { lane: number; s: number }): number | null => {
  const c = tr.cars.get(id);
  return c && c.cur.lane === at.lane ? c.cur.s - at.s : null;
};
/** Is any of car `id` between the crossing's lines (where the barriers come down)? */
const onTrack = (tr: Traffic, id: number, g: Gate, spare = 0.5): boolean => {
  const c = tr.cars.get(id);
  return !!c && Math.hypot(c.x - g.x, c.z - g.z) < g.line + c.len / 2 - spare;
};
/** The `k`th id of a car that drives from `from` to lane `to` at the junction between them. */
function carFor(tr: Traffic, from: number, to: number, k: number): number {
  if (from === to) return CAR + k;
  let id = CAR;
  while (tr.g.paths[pick(tr.g, from, id, 0)]!.next[0] !== to || k-- > 0) id++;
  return id;
}
function run(tr: Traffic, people: Spot[], props: Thing[], from: number, seconds: number, each: (now: number) => void = () => {}): number {
  let now = from;
  for (let i = 0; i < Math.round((seconds * 1000) / TICK); i++) { now += TICK; tr.step(now, people, props); each(now); }
  return now;
}
/** A player near enough for cars to exist, out of every road. */
const watcher = (g: Gate): Spot => ({ id: 1, x: g.x + 60, z: g.z + 60, vx: 0, vz: 0 });

test('the same run in node and on the server', () => {
  assert.deepEqual(crossingRun(), [36, 8, 1343, 0, 7, 912988]);
});

test('no town has a road over one in the country', () => {
  const there = all.filter((c) => c.area === 'country');
  assert.ok(there.length > 0);
  for (const area of ['', 'liatorp', 'eneryda']) {
    const tr = townOf(area);
    tr.setGates(there.map((c) => ({ id: c.id, x: c.x, z: c.z, line: c.line, shut: false })));
    for (const c of there) assert.equal(tr.lanesOver(c.id).length, 0, `${c.id}: give it the area '${area}'`);
  }
});

test('every crossing has a lane each way over it, and a car waiting at a junction past it is off the track', () => {
  for (const c of file.crossings) {
    const tr = townOf(c.area), P = tr.g.paths, over = tr.lanesOver(c.id);
    assert.equal(over.length, 2, `${c.id}: ${over.length} lanes`);
    const [a, b] = over.map((o) => { const p = P[o.lane]!, n = p.xs.length - 1; return { x: p.xs[n]! - p.xs[0]!, z: p.zs[n]! - p.zs[0]! }; });
    assert.ok(a!.x * b!.x + a!.z * b!.z < 0, `${c.id}: one each way`);
    for (const o of over) {
      const left = P[o.lane]!.len - o.s;
      const waits = P[o.lane]!.next.some((n) => P[n]!.conflicts.length > 0);
      if (waits) assert.ok(left - 0.5 - LONGEST >= c.line, `${c.id}: ${left.toFixed(1)} m to the junction past it`);
    }
  }
});

test('cars stop short of a closed crossing, and go when it opens', () => {
  for (const c of file.crossings) for (const way of [0, 1]) {
    const tr = townOf(c.area), g = gateOf(tr, c.id), at = tr.lanesOver(c.id)[way]!;
    tr.spawning = false;
    g.shut = true;
    // where there is little road before it, from the road that leads there
    const P = tr.g.paths, near = at.s < 40;
    const before = near ? P.findIndex((p) => !p.conn && p.len > 20 && p.next.some((k) => P[k]!.next[0] === at.lane)) : at.lane;
    const s = near ? P[before]!.len - 12 : Math.max(0.5, at.s - 90), n = near ? 1 : 3;
    for (let k = 0; k < n; k++) tr.place(carFor(tr, before, at.lane, k), VAN, T0, before, s + k * 12, near ? 3 : 8);
    const ids = [...tr.cars.keys()], first = ids[n - 1]!;
    let now = run(tr, [watcher(g)], [], T0, 150, () => {
      for (const id of ids) assert.ok(!onTrack(tr, id, g), `${c.id} ${way}: on the track while closed`);
    });
    assert.equal(tr.cars.size, n, `${c.id} ${way}: they wait, however long`);
    const front = tr.cars.get(first)!;
    assert.equal(front.why, W_TRAIN);
    assert.ok(front.cur.step === 0 || front.cur.s >= front.len / 2, `${c.id} ${way}: it doesn't wait in the junction`);
    const short = at.s - g.line - (front.cur.s + front.len / 2);
    if (front.cur.lane === at.lane) assert.ok(short > -0.5 && short < 3, `${c.id} ${way}: ${short.toFixed(2)} m short of the line`);
    g.shut = false;
    now = run(tr, [watcher(g)], [], now, 40);
    for (const id of ids) { const car = tr.cars.get(id), d = along(tr, id, at); assert.ok(!car || (d === null ? car.cur.step > 0 : d > 0), `${c.id} ${way}: car ${id} went over`); }
  }
});

test('one that can\'t stop gently when the light comes on goes on over it; one that can stops', () => {
  const c = file.crossings.find((x) => x.id === 'vag23')!;
  for (const [ahead, goes] of [[20, true], [80, false]] as const) {
    const tr = townOf(''), g = gateOf(tr, c.id), at = tr.lanesOver(c.id)[0]!;
    tr.spawning = false;
    tr.place(CAR, VAN, T0, at.lane, at.s - g.line - ahead, 19);
    g.shut = true;
    let off = -1;
    run(tr, [watcher(g)], [], T0, 20, (now) => { const d = along(tr, CAR, at); if (off < 0 && (d === null || d > c.line + LONGEST / 2)) off = now - T0; });
    assert.equal(off >= 0, goes, `${ahead} m from the line`);
    if (goes) assert.ok(off < 6000, `off the track ${off} ms after the light came on`);
  }
});

test('a car on the track when the warning begins always gets off it, whatever is in its way', () => {
  // the barriers are down 15 s (half) or 20 s (full) after the light, the train 10 s or more after that
  type Case = { name: string; people?: (x: number, z: number) => Spot[]; props?: (x: number, z: number) => Thing[]; queue?: number };
  const cases: Case[] = [
    { name: 'nothing' },
    { name: 'somebody stands in the road past it', people: (x, z) => [{ id: 2, x, z, vx: 0, vz: 0 }] },
    { name: 'a ball lies in the road past it', props: (x, z) => [{ x, z, r: 0.4 }] },
    { name: 'a queue stands past it, held up by somebody in the road', people: (x, z) => [{ id: 2, x, z, vx: 0, vz: 0 }], queue: 2 },
  ];
  for (const c of file.crossings) for (const way of [0, 1]) for (const k of cases) for (const from of [-c.line + 1, 0, 4]) {
    const tr = townOf(c.area), g = gateOf(tr, c.id), at = tr.lanesOver(c.id)[way]!, P = tr.g.paths[at.lane]!;
    tr.spawning = false;
    const s = Math.max(0.2, at.s + from), q = k.queue ?? 0;
    // the thing in the way: on the road, past the car (and the queue in front of it)
    const spot = s + LONGEST / 2 + 1.5 + q * (LONGEST + GAP) + 2.5;
    if (spot >= P.len) continue;
    const pt = { x: 0, z: 0 };
    let i = 0;
    while (i + 2 < P.cum.length && P.cum[i + 1]! < spot) i++;
    const u = (spot - P.cum[i]!) / (P.cum[i + 1]! - P.cum[i]!);
    pt.x = P.xs[i]! + (P.xs[i + 1]! - P.xs[i]!) * u; pt.z = P.zs[i]! + (P.zs[i + 1]! - P.zs[i]!) * u;
    const people = [watcher(g), ...(k.people?.(pt.x, pt.z) ?? [])], props = k.props?.(pt.x, pt.z) ?? [];
    for (let j = 0; j <= q; j++) tr.place(CAR + j, VAN, T0, at.lane, s + j * (LONGEST + GAP), 0);
    // it stands there (open) for a moment first, then the light comes on
    let now = run(tr, people, props, T0, 1);
    g.shut = true;
    let off = -1;
    const t0 = now;
    now = run(tr, people, props, now, 25, (t) => {
      let on = false;
      for (let j = 0; j <= q; j++) on ||= onTrack(tr, CAR + j, g);
      if (!on && off < 0) off = t - t0;
      if (on) off = -1;
    });
    assert.ok(off >= 0 && off < 25000, `${c.id} way ${way}, ${k.name}, ${from} m from the middle: still on the track after 25 s`);
  }
});

test('nobody drives onto a crossing with no room past it', () => {
  const c = file.crossings.find((x) => x.id === 'skanevagen')!;
  const tr = townOf(''), g = gateOf(tr, c.id), at = tr.lanesOver(c.id)[0]!, P = tr.g.paths[at.lane]!;
  tr.spawning = false;
  // somebody stands in the road 14 m past it; three cars come
  const d = at.s + 14;
  let i = 0;
  while (P.cum[i + 1]! < d) i++;
  const u = (d - P.cum[i]!) / (P.cum[i + 1]! - P.cum[i]!);
  const man: Spot = { id: 2, x: P.xs[i]! + (P.xs[i + 1]! - P.xs[i]!) * u, z: P.zs[i]! + (P.zs[i + 1]! - P.zs[i]!) * u, vx: 0, vz: 0 };
  for (let k = 0; k < 3; k++) tr.place(CAR + k, VAN, T0, at.lane, at.s - 70 + k * 16, 9);
  run(tr, [watcher(g), man], [], T0, 40);
  const behind = [0, 1].map((k) => along(tr, CAR + k, at)!);
  for (const b of behind) assert.ok(b < -c.line - LONGEST / 2 + 0.5, `${b.toFixed(1)} m: short of the track`);
});

test('rush hour on the real roads with a train every few minutes: no car on the track under one, none stuck, the town goes on', () => {
  for (const area of ['', 'liatorp', 'eneryda']) {
    const tr = townOf(area, 11);
    tr.fixedBusy = 1;
    const spots: Spot[] = tr.gates.map((g, i) => ({ ...watcher(g), id: i + 1 }));
    const still = new Map<number, number>();
    let passed = 0;
    const prev = new Map<string, number>();
    run(tr, spots, [], T0, 25 * 60, (now) => {
      const t = (now - T0) / 1000;
      tr.gates.forEach((g, i) => {
        const at = (t + i * 70) % 240; // closed 70 s of every 240: the light at 0, the train on the road 35..55 s
        g.shut = at < 70;
        for (const c of tr.cars.values()) {
          if (Math.hypot(c.x - g.x, c.z - g.z) > 30) continue;
          // (3 m within the line: a trip may end at a driveway just past it, and is still clear of the rails)
          const on = onTrack(tr, c.id, g, 3);
          if (on) { if (!prev.has(`${g.id}${c.id}`)) passed++; prev.set(`${g.id}${c.id}`, t); }
          if (at > 25 && at < 70) assert.ok(!on, `${g.id}: car ${c.id} on the track ${at.toFixed(0)} s into the closing`);
        }
      });
      for (const c of tr.cars.values()) {
        if (c.v > 0.05) { still.delete(c.id); continue; }
        if (!still.has(c.id)) still.set(c.id, now);
        assert.ok(now - Math.max(still.get(c.id)!, c.trainAt) < 180000, `car ${c.id} stood ${((now - still.get(c.id)!) / 1000).toFixed(0)} s`);
      }
    });
    assert.ok(passed > 10, `${area || 'Älmhult'}: ${passed} cars went over`);
  }
});

test('waiting for trains is not being stuck: nobody is taken off the road for it', () => {
  const tr = townOf(''), g = gateOf(tr, 'skanevagen'), at = tr.lanesOver('skanevagen')[0]!;
  tr.spawning = false;
  g.shut = true;
  for (let k = 0; k < 4; k++) tr.place(CAR + k, 0, T0, at.lane, at.s - 70 + k * 12, 6);
  const far: Spot = { id: 1, x: g.x + 300, z: g.z, vx: 0, vz: 0 };
  run(tr, [far], [], T0, (2 * STUCK_GONE) / 1000);
  assert.equal(tr.cars.size, 4);
  assert.equal(tr.cleared, 0);
});
