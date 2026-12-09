// Stage 3: how many cars there are by time of day and road class, and garages where cars come
// out and turn in (docs/design/traffic.md, "Where cars live").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, densityOf, GARAGE_END, type RoadsJson } from './graph.ts';
import { pick } from './motion.ts';
import { swedishTime, summerTime, trafficFactor, daysFromCivil, type LocalTime } from './clock.ts';
import { Traffic, type Spot } from './sim.ts';
import { gridRoads } from './testTown.ts';

const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

test('Swedish local time without a time zone database agrees with Intl, summer time included', () => {
  const out: LocalTime = { h: 0, weekend: false };
  let s = 7;
  const check = (ms: number) => {
    swedishTime(ms, out);
    const parts = Object.fromEntries(fmt.formatToParts(ms).map((p) => [p.type, p.value]));
    const h = Number(parts.hour) + Number(parts.minute) / 60 + Number(parts.second) / 3600;
    assert.ok(Math.abs(out.h - h) < 1e-6, `${new Date(ms).toISOString()}: ${out.h} vs ${h}`);
    assert.equal(out.weekend, parts.weekday == 'Sat' || parts.weekday == 'Sun', new Date(ms).toISOString());
  };
  for (let i = 0; i < 5000; i++) { // 2000..2060
    s = (s * 48271) % 2147483647;
    check(Math.floor(946684800 + (s / 2147483647) * 60 * 365.25 * 86400) * 1000); // whole seconds, as Intl shows them
  }
  // around every change of clocks from 2024 to 2035, to the second
  for (let y = 2024; y <= 2035; y++) {
    for (const m of [3, 10]) {
      const last = daysFromCivil(y, m, 31);
      const sunday = last - ((last + 4) % 7);
      const change = sunday * 86400000 + 3600000;
      for (const d of [-3600000, -1000, 0, 1000, 3600000]) check(change + d);
      assert.equal(summerTime(change), m == 3);
      assert.equal(summerTime(change - 1), m == 10);
    }
  }
});

test('roads are busiest in the weekday rush hours, quiet at night, and the factor never jumps', () => {
  assert.equal(trafficFactor(8, false), 0.9333333333333333);
  assert.equal(trafficFactor(7.5, false), 1);
  assert.equal(trafficFactor(16.5, false), 1);
  assert.ok(trafficFactor(3, false) < 0.15 && trafficFactor(3, true) < 0.15);
  assert.ok(trafficFactor(12, true) < trafficFactor(12, false) + 0.01);
  for (const weekend of [false, true]) {
    let last = trafficFactor(0, weekend);
    for (let h = 0.01; h <= 24; h += 0.01) {
      const f = trafficFactor(h, weekend);
      assert.ok(f >= 0 && f <= 1 && Math.abs(f - last) < 0.01, `at ${h.toFixed(2)}: ${f}`);
      last = f;
    }
    assert.ok(Math.abs(trafficFactor(24, weekend) - trafficFactor(0, weekend)) < 1e-9, 'midnight joins up');
  }
  assert.ok(densityOf(5) > densityOf(3) && densityOf(3) > densityOf(1) && densityOf(1) > densityOf(0));
});

/** Cars on a grid town after 3 minutes, starting at Swedish local time `iso` (a UTC instant). */
function carsAt(iso: string): number {
  const g = buildGraph(gridRoads(8, 110, -400, 400));
  const tr = new Traffic(g, 5);
  const players: Spot[] = [{ id: 1, x: 0, z: 0, vx: 0, vz: 0 }];
  let now = Date.parse(iso);
  for (let i = 0; i < 1800; i++) { now += 100; tr.step(now, players); }
  return tr.cars.size;
}

test('fewer cars at night than in the rush hour, and fewer at weekends', () => {
  const rush = carsAt('2027-01-13T06:45:00Z'); // Wednesday 07:45
  const night = carsAt('2027-01-13T02:00:00Z'); // Wednesday 03:00
  const sunday = carsAt('2027-01-17T06:45:00Z');
  assert.ok(rush > 20, `rush hour: ${rush} cars`);
  assert.ok(night < rush * 0.25, `night: ${night} cars, rush: ${rush}`);
  assert.ok(sunday < rush * 0.4, `Sunday morning: ${sunday} cars, weekday: ${rush}`);
});

/** A street with a driveway halfway along it. */
function withDriveway(): RoadsJson {
  return {
    nodes: [{ id: 'a', x: 0, z: 0 }, { id: 'm', x: 0, z: -150 }, { id: 'b', x: 0, z: -300 }, { id: 'd', x: 20, z: -150 }],
    edges: [
      { id: 'e1', from: 'a', to: 'm', kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts: [[0, 0], [0, -150]] },
      { id: 'e2', from: 'm', to: 'b', kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts: [[0, -150], [0, -300]] },
      { id: 'drive', from: 'm', to: 'd', kind: 'service', drivable: true, lanes: 1, oneway: false, maxspeed: 20, width: 4, pts: [[0, -150], [20, -150]] },
    ],
  };
}

test('a driveway is a garage: some trips end there, the others drive on', () => {
  const g = buildGraph(withDriveway());
  assert.deepEqual(g.nodeGarage, [false, true, false, false]);
  const into = g.paths.filter((p) => !p.conn && p.node == 1);
  assert.equal(into.length, 2);
  for (const p of into) assert.equal(p.end, GARAGE_END);
  for (const p of g.paths) if (!(!p.conn && p.node == 1)) assert.equal(p.end, 0);
  // the driveway itself is not driven
  assert.ok(g.paths.every((p) => p.conn || p.edge < 2));
  const lane = g.paths.indexOf(into[0]);
  let ended = 0;
  for (let id = 1; id <= 1000; id++) if (pick(g, lane, id, 0) < 0) ended++;
  // weights: straight on 6 × (1 + 1) = 12 against 2 for turning in
  assert.ok(ended > 1000 * 2 / 14 - 40 && ended < 1000 * 2 / 14 + 40, `${ended} of 1000 turn in`);
});

test('cars come out of garages, away from players and not in front of other cars', () => {
  const g = buildGraph(withDriveway());
  const tr = new Traffic(g, 3);
  tr.fixedBusy = 1;
  const players: Spot[] = [{ id: 1, x: 200, z: -150, vx: 0, vz: 0 }];
  const out = new Set<number>();
  let now = 1.8e12;
  for (let i = 0; i < 6000; i++) {
    now += 100;
    tr.step(now, players);
    for (const c of tr.cars.values()) {
      if (c.seg.step == 0 && g.paths[c.seg.lane].start == 1 && c.seg.s == 3 && !out.has(c.id)) {
        out.add(c.id);
        for (const o of tr.cars.values()) if (o !== c) assert.ok(Math.hypot(o.x - c.x, o.z - c.z) >= 40, 'room to pull out');
      }
    }
  }
  assert.ok(out.size > 0, 'some cars came out of the driveway');
});

test('when the rush hour is over, cars far from everyone leave until the count fits', () => {
  const g = buildGraph(gridRoads(8, 110, -400, 400));
  const tr = new Traffic(g, 5);
  const me: Spot = { id: 1, x: 0, z: 0, vx: 0, vz: 0 };
  tr.fixedBusy = 1;
  let now = 1.8e12;
  for (let i = 0; i < 1800; i++) { now += 100; tr.step(now, [me]); }
  const rush = tr.cars.size;
  tr.fixedBusy = 0.2;
  let nearLeft = 0;
  for (let i = 0; i < 1800; i++) {
    const before = new Map([...tr.cars.values()].map((c) => [c.id, Math.hypot(c.x - me.x, c.z - me.z)]));
    now += 100;
    tr.step(now, [me]);
    for (const [id, d] of before) if (!tr.cars.has(id) && d < 190) nearLeft++;
  }
  assert.ok(tr.cars.size < rush * 0.35, `${rush} cars in the rush hour, ${tr.cars.size} three minutes after`);
  assert.equal(nearLeft, 0, 'no car vanishes near the player');
});
