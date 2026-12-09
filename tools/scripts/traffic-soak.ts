// Long runs of the real town's traffic with players about, looking for cars that stop for good
// (docs/design/traffic.md, "Never stuck for good"). No server, no browser: the simulation the
// server runs, stepped at its tick rate.
//
// Players: two stand where players stood during the gridlock of 2026-12-09 (one on the kerb at
// the junction east of the footbridge), one moves to the kerb of another junction corner every two
// minutes, and one walks the streets, now and then standing in a lane for a minute and a half.
//
//   node tools/scripts/traffic-soak.ts [--minutes 180] [--seeds 1,2,3] [--busy 1] [--report 30]
//
// Prints per seed: cars, how many move, the longest any car has stood still, how many locks the
// deadlock breaker undid and how many stuck cars left unseen. Exits 1 when a car stood still
// longer than --bound seconds (default 180: STUCK_GONE and a minute and a half).
import { readFileSync } from 'node:fs';
import { buildGraph, len2, type RoadsJson } from '../../packages/traffic/src/graph.ts';
import { Traffic, type Spot } from '../../packages/traffic/src/sim.ts';

const argv = process.argv.slice(2);
const opt = (name: string, dflt: string) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : dflt; };
const MINUTES = Number(opt('minutes', '180'));
const SEEDS = opt('seeds', '1,2,3').split(',').map(Number);
const BUSY = Number(opt('busy', '1'));
const REPORT = Number(opt('report', '30'));
const BOUND = Number(opt('bound', '180'));
const TICK = 1000 / 15;
const WHY = ['moving', 'behind a car', 'for a junction', 'no room past a junction', 'giving way', 'for a person', 'for a prop'];

const root = new URL('../../', import.meta.url);
const g = buildGraph(JSON.parse(readFileSync(new URL('town/roads.gen.json', root), 'utf8')) as RoadsJson);
const P = g.paths;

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

let worst = 0;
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
  const tr = new Traffic(g, seed);
  tr.fixedBusy = BUSY;
  const live1: Spot = { id: 1, x: 84.84, z: -24.67, vx: 0, vz: 0 };
  const live2: Spot = { id: 2, x: 73.2, z: -60.1, vx: 0, vz: 0 };
  const kerb: Spot = { id: 3, x: 0, z: 0, vx: 0, vz: 0 };
  const walker: Spot = { id: 4, x: 60, z: -40, vx: 0, vz: 0 };
  const players = [live1, live2, kerb, walker];
  let walkUntil = 0, standUntil = 0;
  const told = new Set<number>();
  let now = 1.8e12;
  const t0 = now;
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
    tr.step(now, players);
    let moving = 0;
    for (const c of tr.cars.values()) {
      if (c.stillAt < 0) moving++;
      else if (now - c.stillAt > maxStill) maxStill = now - c.stillAt;
      if (c.stillAt >= 0 && now - c.stillAt > BOUND * 1000 && !told.has(c.id)) {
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
  worst = Math.max(worst, maxStill);
}
if (worst > BOUND * 1000) {
  console.log(`FAIL: a car stood still ${(worst / 1000).toFixed(0)} s (bound ${BOUND} s)`);
  process.exit(1);
}
