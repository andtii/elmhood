// Long runs of the real town's traffic with players about, looking for cars that stop for good
// (docs/design/traffic.md, "Never stuck for good"). No server, no browser: the simulation the
// server runs, stepped at its tick rate.
//
// Players: two stand where players stood during the gridlock of 2026-12-09 (one on the kerb at
// the junction east of the footbridge), one moves to the kerb of another junction corner every two
// minutes, and one walks the streets, now and then standing in a lane for a minute and a half.
//
// The level crossings (town/crossings.json) are closed 70 s of every four minutes, each in its turn, with a
// player beside each one: far oftener than the trains do it (--trains off: never).
//
// Drivers (--drivers 2): players in taxis (apps/client/src/taxi/), who follow the lanes at their speed, stop for
// the cars and people ahead as the taxi does by itself, and every two minutes or so stop in the lane, or in the
// middle of a junction, for up to a minute and a half. One who gets nowhere for 40 s is driving somewhere else by
// then (a real one steers round, backs, or gets out, and the taxi goes home).
//
// Buses (--buses on): the kommun's, those that drive through the town, by the timetable of a Wednesday from 06 on, as the server has the
// cars keep clear of them (packages/buses road.ts, lay.ts); --buses late: every other one up to ten minutes late. In a town (--area)
// somebody who is in no car's way looks on from its middle.
//
// The refuse truck (--truck 3: Thursday's, 0 Monday's): on its way from when it sets off, with a player always near it, so there are
// cars where it is, and one who stands in the lane of the blind street it backs into next. --minutes 345 is the longest round.
//
//   node tools/scripts/traffic-soak.ts [--drivers 2] [--buses on] [--truck 3] [--area liatorp] [--trains off] [--minutes 180] [--seeds 1,2,3] [--busy 1] [--report 30]
//
// Prints per seed: cars, how many move, the longest any car has stood still, how many locks the
// deadlock breaker undid and how many stuck cars left unseen. Exits 1 when a car stood still
// (not counting the wait for a train) or on a closed crossing's track longer than --bound seconds (default 180: STUCK_GONE and a minute and a half).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { buildGraph, len2, type RoadsJson } from '../../packages/traffic/src/graph.ts';
import { withLinks, type LinkFile } from '../../packages/traffic/src/links.ts';
import { sharesOf, type TrafficFile } from '../../packages/traffic/src/share.ts';
import type { CrossingFile } from '../../packages/protocol/src/crossings.ts';
import { Traffic, type Spot } from '../../packages/traffic/src/sim.ts';
import { pick, pointOn } from '../../packages/traffic/src/motion.ts';
import { People, goesInto } from '../../packages/traffic/src/people.ts';
import { BusPlaces, BusWaits, BUS_STEP, LONGEST, askedAt, pointAt, poseOf, prepare, runsAt, schedOf, serviceBase, settleRoom, wholeTimetable, type Live } from '../../packages/buses/src/index.ts';
import type { BusTimetable, QueueRoom } from '../../packages/protocol/src/buses.ts';
import type { Closing } from '../../packages/protocol/src/crossings.ts';
import { TRUCK, TRUCK_WIDTH, refuseTimetable, type RefuseWay } from '../../packages/protocol/src/refuse.ts';
import { opt } from './args.ts';

const MINUTES = Number(opt('minutes') ?? 180);
const SEEDS = (opt('seeds') ?? '1,2,3').split(',').map(Number);
const BUSY = Number(opt('busy') ?? 1);
const REPORT = Number(opt('report') ?? 30);
const BOUND = Number(opt('bound') ?? 180);
const DRIVERS = Number(opt('drivers') ?? 0);
const TICK = 1000 / 15;
const WHY = ['moving', 'behind a car', 'for a junction', 'no room past a junction', 'giving way', 'for a person', 'for a prop', 'for a train', 'no room past a level crossing'];

const root = new URL('../../', import.meta.url);
const read = <T>(f: string) => JSON.parse(readFileSync(new URL(`town/${f}`, root), 'utf8')) as T;
const AREA = opt('area') ?? '';
const TRAINS = (opt('trains') ?? 'on') !== 'off';
const g = buildGraph(withLinks(read<RoadsJson>(AREA ? `areas/${AREA}/roads.gen.json` : 'roads.gen.json'), AREA, read<LinkFile>('links.gen.json'))), shares = sharesOf(read<TrafficFile>('traffic.json'), AREA);
const crossings = read<CrossingFile>('crossings.json').crossings.filter((c) => c.area === AREA);
const P = g.paths;

// the buses: a day in the timetable, with the crossings closed as the cars have them
const BUSES = opt('buses') ?? 'off', BUS_DAY = '20270113';
const towns = ['buses.json', ...readdirSync(new URL('town/areas', root)).sort().map((k) => `areas/${k}/buses.json`)].filter((f) => existsSync(new URL(`town/${f}`, root)));
const plan = BUSES === 'off' ? null : prepare(wholeTimetable(readdirSync(new URL('town/bus-lines', root)).sort().map((f) => read<BusTimetable>(`bus-lines/${f}`)), towns.map((f) => read<BusTimetable>(f)))!);
const busFrom = serviceBase(BUS_DAY) + 6 * 3600000;
/** The crossings' closings round epoch ms `t`: 70 s of every four minutes, each in its turn. */
const closingsAt = (t: number): Closing[] => !TRAINS ? [] : crossings.flatMap((c, k) => {
  const n = Math.floor(((t - busFrom) / 1000 + k * 100) / 240);
  return [n - 3, n - 2, n - 1, n].map((q) => { const warn = busFrom + (q * 240 - k * 100) * 1000; return { id: c.id, warn, down: warn + 10000, from: warn + 25000, to: warn + 60000, up: warn + 70000 }; });
});

// the refuse truck, its clock ahead of the buses' by `ahead`
const TRUCK_DAY = opt('truck');
const way = TRUCK_DAY === undefined ? null : read<RefuseWay>(`refuse/${AREA || 'almhult'}-${TRUCK_DAY}.json`);
const truck = way && prepare(refuseTimetable(way, AREA || 'almhult', BUS_DAY)), ahead = way ? way.from * 1000 - 6 * 3600000 : 0;

/** Distance from (x, z) to the nearest car path, and that path's half width. */
function nearestPath(x: number, z: number): { d: number; half: number; path: number } {
  let best = 1e9, half = 0, path = -1;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    if (Math.abs(p.xs[0] - x) > p.len + 20 || Math.abs(p.zs[0] - z) > p.len + 20) continue;
    for (let j = 0; j + 1 < p.xs.length; j++) {
      const ax = p.xs[j], az = p.zs[j], ex = p.xs[j + 1] - ax, ez = p.zs[j + 1] - az, l2 = ex * ex + ez * ez;
      const u = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)) : 0;
      const d = len2(ax + ex * u - x, az + ez * u - z);
      if (d < best) { best = d; half = p.half; path = i; }
    }
  }
  return { d: best, half, path };
}

// junctions near the station (three or more roads), where the kerb-standing player goes
const junctions: number[] = [];
for (let n = 0; n < g.nodeX.length; n++) if (g.nodeDeg[n] >= 3 && Math.abs(g.nodeX[n]) < 500 && Math.abs(g.nodeZ[n]) < 500) junctions.push(n);

let worst = 0, underTrain = false;
for (const seed of SEEDS) {
  let rng = seed * 7919 + 1;
  const random = () => { rng = (rng * 48271) % 2147483647; return rng / 2147483647; };
  /** A spot on the pavement or kerb near junction `n`: off every lane, within 1 m of the nearest one's edge. */
  const kerbNear = (n: number): { x: number; z: number } | null => {
    for (let k = 0; k < 200; k++) {
      const a = random() * 2 * Math.PI, r = 4 + random() * 8;
      const x = g.nodeX[n] + Math.cos(a) * r, z = g.nodeZ[n] + Math.sin(a) * r;
      const near = nearestPath(x, z);
      if (near.d > near.half + 0.05 && near.d < near.half + 1) return { x, z };
    }
    return null;
  };
  const tr = new Traffic(g, seed, shares);
  tr.fixedBusy = BUSY;
  const live1: Spot = { id: 1, x: 84.84, z: -24.67, vx: 0, vz: 0 };
  const live2: Spot = { id: 2, x: 73.2, z: -60.1, vx: 0, vz: 0 };
  const kerb: Spot = { id: 3, x: 0, z: 0, vx: 0, vz: 0 };
  const walker: Spot = { id: 4, x: 60, z: -40, vx: 0, vz: 0 };
  tr.setGates(crossings.map((c) => ({ id: c.id, x: c.x, z: c.z, line: c.line, shut: false })));
  const players: Spot[] = [...(AREA ? [] : [live1, live2, kerb, walker]), ...crossings.map((c, i) => ({ id: 10 + i, x: c.x + 60, z: c.z + 60, vx: 0, vz: 0 }))];
  const here = read<{ towns: { name: string; x: number; z: number }[] }>('region.json').towns.find((t) => t.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() === AREA);
  if (here) players.push({ id: 9, x: here.x, z: here.z, vx: 0, vz: 0, rides: true });
  // the taxis: each on a lane at `s`, standing until `rest`, next to stand at `stop`
  const town = P.map((_, i) => i).filter((i) => !P[i].conn && P[i].len > 40 && len2(P[i].xs[0], P[i].zs[0]) < 900);
  const taxis = Array.from({ length: DRIVERS }, (_, i) => ({ spot: { id: 100 + i, x: 0, z: 0, vx: 0, vz: 0, drives: true } as Spot, lane: town[Math.floor(random() * town.length)], s: 5, step: 0, v: 0, rest: 0, stop: 0, since: 0 }));
  for (const t of taxis) players.push(t.spot);
  /** One tick of a taxi: on along its lanes, braking as taxi/car.ts does for whoever is in its way within its stopping distance. */
  const drive = (t: (typeof taxis)[number], dt: number) => {
    const here = { x: 0, z: 0 }, on = { x: 0, z: 0 };
    pointOn(g, t.lane, t.s, here);
    pointOn(g, t.lane, t.s + 0.5, on);
    if (t.s + 0.5 > P[t.lane].len) pointOn(g, t.lane, t.s - 0.5, here);
    const l = len2(on.x - here.x, on.z - here.z) || 1, fx = (on.x - here.x) / l, fz = (on.z - here.z) / l;
    pointOn(g, t.lane, t.s, here);
    if (t.stop === 0) t.stop = now + 60000 + random() * 120000;
    if (now >= t.stop) { t.rest = now + 10000 + random() * 80000; t.stop = 0; }
    let most = now < t.rest ? 0 : Math.min(P[t.lane].speed, 13.9);
    const held = (x: number, z: number, r: number) => {
      const dx = x - here.x, dz = z - here.z, along = dx * fx + dz * fz;
      if (along <= 0 || along > 40 || Math.abs(dx * fz - dz * fx) > 1.4 + (r > 1 ? 0.6 : r)) return;
      most = Math.min(most, Math.sqrt(2 * 6.5 * Math.max(0, along - 2.35 - r - 2.5)));
    };
    for (const c of tr.cars.values()) held(c.x, c.z, c.len / 2);
    for (const p of players) if (p !== t.spot) held(p.x, p.z, p.drives ? 2.35 : 0.35);
    for (const c of tr.gates) if (c.shut && len2(c.x - here.x, c.z - here.z) < 40) held(c.x, c.z, c.line);
    t.v = most < t.v ? Math.max(most, t.v - 7 * dt) : Math.min(most, t.v + 2.8 * dt);
    if (t.v > 0.3 || now < t.rest) t.since = now;
    if (now - t.since > 40000) { t.lane = town[Math.floor(random() * town.length)]; t.s = 5; t.v = 0; t.since = now; }
    t.s += t.v * dt;
    while (t.s > P[t.lane].len) {
      const next = pick(g, t.lane, t.spot.id, t.step++), over = t.s - P[t.lane].len;
      // where a road ends somebody drives elsewhere
      if (next < 0) { t.lane = town[Math.floor(random() * town.length)]; t.s = 5; t.v = 0; break; }
      t.lane = next; t.s = over;
    }
    pointOn(g, t.lane, t.s, here);
    t.spot.x = here.x; t.spot.z = here.z; t.spot.vx = fx * t.v; t.spot.vz = fz * t.v;
  };
  const crowd = new People(), places = new BusPlaces();
  let rooms: QueueRoom[] = [], looked = -1;
  const live: Live = { delay: new Map(), canceled: new Set(), waits: new BusWaits(crossings, closingsAt, () => rooms), only: plan?.tt.trips.map((t) => goesInto(tr.box, plan.tt.shapes[t.sh].pts)) };
  if (BUSES === 'late') plan?.tt.trips.forEach((_, i) => { if (i % 2) live.delay.set(`${i}|${BUS_DAY}`, 60 + (i * 97) % 540); });
  const sides = new Map<string, boolean>();
  let over = 0, onTrack = 0;
  let walkUntil = 0, standUntil = 0;
  const told = new Set<number>();
  let now = 1.8e12;
  const t0 = now;
  // (one who rides is in no car's way, and has cars round them)
  const by: Spot = { id: 77, x: 0, z: 0, vx: 0, vz: 0, rides: true };
  const inTheWay: Spot = { id: 78, x: 0, z: 0, vx: 0, vz: 0, rides: false }, dead = { x: 0, z: 0, dx: 0, dz: 0 }, pose = { s: 0, v: 0, stop: -1, standing: false };
  if (truck) players.push(by, inTheWay);
  const into = new Set<number>(), spot = { x: 0, z: 0 };
  let nosed = 0, tailed = 0, waited = 0;
  const truckPlaces = new BusPlaces(1e6), truckLive: Live = { delay: new Map(), canceled: new Set(), waits: new BusWaits(crossings, (t) => closingsAt(t - ahead).map((c) => ({ ...c, warn: c.warn + ahead, down: c.down + ahead, from: c.from + ahead, to: c.to + ahead, up: c.up + ahead }))) };
  const steps = Math.round((MINUTES * 60000) / TICK);
  let maxStill = 0, sumMoving = 0, samples = 0, lastIssued = 0;
  const wall = performance.now();
  for (let i = 1; i <= steps; i++) {
    now += TICK;
    // the kerb player: another junction corner every two minutes
    if ((i - 1) % Math.round(120000 / TICK) == 0) {
      const spot = kerbNear(junctions[Math.floor(random() * junctions.length)]);
      if (spot) { kerb.x = spot.x; kerb.z = spot.z; }
    }
    // the walker: a straight walk at 1.4 m/s for 10-40 s, or standing in a lane for 90 s
    if (now >= walkUntil && now >= standUntil) {
      if (random() < 0.2) {
        const lanes = g.tileLanes.get(g.paths[nearestPath(walker.x, walker.z).path]?.tile ?? 0) ?? [];
        if (lanes.length > 0) {
          const p = P[lanes[Math.floor(random() * lanes.length)]];
          const j = Math.floor(p.xs.length / 2);
          walker.x = p.xs[j]; walker.z = p.zs[j];
        }
        walker.vx = 0; walker.vz = 0;
        standUntil = now + 90000;
      } else {
        const a = random() * 2 * Math.PI;
        walker.vx = Math.cos(a) * 1.4; walker.vz = Math.sin(a) * 1.4;
        walkUntil = now + 10000 + random() * 30000;
      }
    }
    if (now < walkUntil) {
      walker.x += (walker.vx * TICK) / 1000; walker.z += (walker.vz * TICK) / 1000;
      // turn back towards the middle at 400 m
      if (len2(walker.x - 60, walker.z + 40) > 400 && (walker.x - 60) * walker.vx + (walker.z + 40) * walker.vz > 0) { walker.vx = -walker.vx; walker.vz = -walker.vz; }
    } else { walker.vx = 0; walker.vz = 0; }
    const closed = tr.gates.map((c, k) => { const at = ((now - t0) / 1000 + k * 100) % 240; c.shut = TRAINS && at < 70; return TRAINS ? at : -1; });
    for (const t of taxis) drive(t, TICK / 1000);
    // where the buses stand behind the cars, as the server settles it
    const at = busFrom + (now - t0), half = Math.floor(at / BUS_STEP);
    if (plan && half !== looked) {
      looked = half;
      const near = askedAt(plan, live.waits!, at);
      if (near.length) rooms = [...rooms.filter((r) => r.warn > at - 600000), ...settleRoom(plan, live.waits!, at, tr.carsRound(near, LONGEST))];
    }
    const wide = plan ? places.at(plan, busFrom + (now - t0), live) : [];
    if (truck) {
      const at = truckPlaces.at(truck, busFrom + ahead + (now - t0), truckLive);
      wide.push(...at);
      if (at.length > 1) {
        by.x = at[0].x; by.z = at[0].z;
        // somebody stands in the blind street it backs into next, or is in, near the end of its way there
        const run = runsAt(truck, busFrom + ahead + (now - t0), truckLive)[0], line = truck.lines[0];
        if (run && poseOf(schedOf(truck, 0), run.tau, pose)) {
          const k = line.back.findIndex((b, i) => i % 2 === 1 && b > pose.s - 20);
          if (k > 0) { pointAt(line, line.back[k] - 8, dead); inTheWay.x = dead.x; inTheWay.z = dead.z; }
        }
        // is it in a car? (a car as a line along its middle, the truck as wide as both)
        const [a, b] = at as [Spot, Spot], l = len2(a.x - b.x, a.z - b.z) || 1, ux = (a.x - b.x) / l, uz = (a.z - b.z) / l, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, tail = a.vx * ux + a.vz * uz < 0;
        for (const c of tr.cars.values()) {
          if (c.stillAt >= 0 && len2(c.x - mx, c.z - mz) < 60) waited = Math.max(waited, now - Math.max(c.stillAt, c.trainAt));
          if (Math.abs(c.x - mx) > 12 || Math.abs(c.z - mz) > 12) continue;
          const hit = [-0.45, 0, 0.45].some((k) => { pointOn(g, c.cur.lane, c.cur.s + c.len * k, spot); const x = spot.x - mx, z = spot.z - mz; return Math.abs(x * ux + z * uz) < TRUCK / 2 && Math.abs(x * uz - z * ux) < TRUCK_WIDTH / 2 + 0.7; });
          if (!hit) { into.delete(c.id); continue; }
          if (into.has(c.id)) continue;
          into.add(c.id); if (tail) tailed++; else nosed++;
          if (nosed + tailed <= 12) console.log(`  through a car at ${mx.toFixed(0)},${mz.toFixed(0)}, ${tail ? 'tail' : 'nose'} first at ${len2(a.vx, a.vz).toFixed(1)} m/s, it ${c.stillAt >= 0 ? 'stands' : `drives ${c.v.toFixed(1)}`}`);
        }
      }
    }
    crowd.update(Math.floor(now), players, wide, truck ? [...places.ahead, ...truckPlaces.ahead] : places.ahead);
    tr.step(now, players, [], crowd);
    tr.gates.forEach((c, k) => {
      for (const car of tr.cars.values()) {
        const d = len2(car.x - c.x, car.z - c.z);
        if (d > 40) continue;
        // 25 s after the light: no car between the lines (3 m within: a trip may end just past one)
        if (closed[k] > 25 && closed[k] < 70 && d < c.line + car.len / 2 - 3) onTrack++;
        const key = `${c.id} ${car.id}`, east = car.x > c.x, was = sides.get(key);
        if (was !== undefined && was !== east) over++;
        sides.set(key, east);
      }
    });
    let moving = 0;
    for (const c of tr.cars.values()) {
      if (c.stillAt < 0) moving++;
      else if (now - Math.max(c.stillAt, c.trainAt) > maxStill) maxStill = now - Math.max(c.stillAt, c.trainAt);
      if (c.stillAt >= 0 && now - Math.max(c.stillAt, c.trainAt) > BOUND * 1000 && !told.has(c.id)) {
        told.add(c.id);
        const chain: string[] = [];
        let k: typeof c | undefined = c;
        for (let n = 0; n < 12 && k !== undefined; n++) {
          const pl = players.map((p) => len2(p.x - k!.x, p.z - k!.z).toFixed(0)).join('/');
          chain.push(`${k.id} ${WHY[k.why]} ${P[k.cur.lane].conn ? 'in a junction' : 'on a lane'} at ${k.x.toFixed(1)},${k.z.toFixed(1)}, still ${k.stillAt < 0 ? '-' : ((now - k.stillAt) / 1000).toFixed(0)} s, players ${pl} m`);
          k = k.by >= 0 ? tr.cars.get(k.by) : undefined;
        }
        console.log(`  stuck over ${BOUND} s: ${chain.join(' -> ')}`);
      }
    }
    if (tr.cars.size > 0) { sumMoving += moving / tr.cars.size; samples++; }
    if (i % Math.round((REPORT * 60000) / TICK) == 0) {
      let still = 0;
      for (const c of tr.cars.values()) if (c.stillAt >= 0 && now - c.stillAt > 60000) still++;
      console.log(`seed ${seed} t=${((now - t0) / 60000).toFixed(0)} min: ${tr.cars.size} cars, ${moving} moving, ${still} still over 60 s, longest still ${(maxStill / 1000).toFixed(0)} s, ` +
        `${((tr.issued - lastIssued) / REPORT).toFixed(0)} segments/min, breaker ${tr.broken}, stuck cars taken off ${tr.cleared}`);
      lastIssued = tr.issued;
    }
  }
  const ms = (performance.now() - wall) / steps;
  console.log(`seed ${seed}: ${MINUTES} min, moving on average ${((100 * sumMoving) / Math.max(1, samples)).toFixed(1)}% of cars, longest still ${(maxStill / 1000).toFixed(0)} s, breaker ${tr.broken}, stuck cars taken off ${tr.cleared}, ${ms.toFixed(2)} ms per tick`);
  if (truck) console.log(`seed ${seed}: the truck went through ${nosed} cars nose first and ${tailed} tail first; the longest one stood within 60 m of it: ${(waited / 1000).toFixed(0)} s`);
  console.log(`seed ${seed}: ${over} cars over the level crossings, ${onTrack} ticks with one on a closed one's track`);
  if (onTrack > 0) underTrain = true;
  worst = Math.max(worst, maxStill);
}
if (underTrain) {
  console.log('FAIL: a car stood on the track of a closed level crossing');
  process.exit(1);
}
if (worst > BOUND * 1000) {
  console.log(`FAIL: a car stood still ${(worst / 1000).toFixed(0)} s (bound ${BOUND} s)`);
  process.exit(1);
}
