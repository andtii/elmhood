// Freight trains. Trafikverket's open data has none, so these are made up: how often, when and what
// they carry come from the clock and a seed. The game server settles each before it can be anywhere on
// the line, and only where the line is free of the real trains, with room both ways; from then on it
// stands, so everyone sees the same one and none vanishes. Pure; the Velt server compiles it too.
import type { FreightRun, TrainCall } from './trains.ts';

/** How fast they run (m/s): 90 km/h. */
export const FREIGHT_SPEED = 25;
/** The line is drawn this far from Älmhult either way (m), and a train is half a kilometre long. */
const REACH = 26000;
/** The fastest train on the line (m/s). */
const FASTEST = 55;
/** What the fastest train gains on a freight train over REACH (ms). */
const GAINS = Math.round((REACH / FREIGHT_SPEED - REACH / FASTEST) * 1000);
/** Settled this long before it passes: it is on the line REACH / FREIGHT_SPEED before, some 17 minutes. */
export const FREIGHT_LEAD = 22 * 60000;
/** Gone from the line this long after it has passed. */
export const FREIGHT_GONE = 20 * 60000;
/** No train of its own direction passes or stands in Älmhult this long before or after: what the fastest one
 *  gains on it over REACH, and three minutes for what is late. */
export const FREIGHT_CLEAR = GAINS + 3 * 60000;
/** One that is settled gives way when a real train has come nearer than this after all. */
export const FREIGHT_YIELD = GAINS + 30000;
/** Places between the towns from where no town is seen (m from Älmhult along the line, north positive): a
 *  train whose front is there can go without anyone seeing it. (The client's trains/freight.test.ts holds them against the tiles.) */
export const FREIGHT_HIDDEN: number[] = [-14000, -4700, 6900];
/** A client asks for the trains every 30 s: told this long before it goes, it has heard. */
const TOLD = 45000;
/** Two freight trains of one direction keep this far apart. */
const APART = 5 * 60000;
/** One may run in each half hour and direction; which part of it is tried first goes by the seed. */
const SLOT = 30 * 60000, TRIES = 6;

/** A steady 0..1 per seed (integers only, exact in doubles: the same on the server and the client). */
export function freightChance(seed: number): number {
  let x = (Math.floor(seed) % 2147483646) + 1;
  for (let i = 0; i < 4; i++) x = (x * 48271) % 2147483647;
  return x / 2147483647;
}

/** When Älmhult's track is taken by a train: from its arrival to its departure. `dir` '': either way;
 *  `track`: where it stands ('' not known). */
export type Busy = { dir: string; track: string; from: number; to: number };

/** The main track a direction runs on (Swedish trains keep left). */
const trackOf = (dir: string): string => (dir === 'N' ? '2' : '1');

const timeOf = (xs: (number | undefined)[]): number => {
  for (const x of xs) {
    if (x != null && x > 0) return x;
  }
  return 0;
};

/** What the trains at Älmhult take of its tracks. One that ends there stands until the one that starts
 *  from its track within 90 minutes leaves (the same set), else 8 minutes; one that starts there has stood 8. */
export function busyAt(calls: TrainCall[]): Busy[] {
  const out: Busy[] = [];
  for (const c of calls) {
    if (c.canceled ?? false) continue;
    const arr = timeOf([c.arrGps, c.arrAct, c.arrEst, c.arr]), dep = timeOf([c.depAct, c.depEst, c.dep]);
    let from = arr > 0 ? arr : dep - 8 * 60000, to = dep > 0 ? dep : arr + 8 * 60000;
    if (arr > 0 && dep === 0) {
      for (const o of calls) {
        if ((o.canceled ?? false) || o.arr != null || o.track !== c.track) continue;
        const d = timeOf([o.depAct, o.depEst, o.dep]);
        if (d > arr && d - arr < 90 * 60000 && d > to) to = d;
      }
    }
    // (an early estimate after a late arrival: never the wrong way round)
    if (to < from) {
      const t = from;
      from = to;
      to = t;
    }
    out.push({ dir: c.dir, track: c.track, from, to });
  }
  return out;
}

/** The share of the way from Alvesta to Hässleholm, by time, at which a train passes Älmhult. */
const SHARE = 48 / 98;

/**
 * When a train that doesn't stop in Älmhult passes, from the boards of the stations north and south of it
 * where it does (Alvesta, Hässleholm): `first` and `second` are its times in the order it comes to them, as
 * planned, and `late` how late it is (ms) as far as they know.
 */
export function passesAt(dir: string, first: number, second: number, late: number): number {
  const share = dir === 'N' ? 1 - SHARE : SHARE;
  return first + (second - first) * share + late;
}

/**
 * The trains that pass Älmhult without stopping, kept in `passes` by their ids: those on the boards of both
 * Alvesta (`north`) and Hässleholm (`south`) that aren't on Älmhult's (`home`). Trafikverket doesn't tell of
 * them here until they have passed. They stay a while after, as they leave the first one's board before.
 */
export function keepPasses(passes: Map<string, Busy>, north: TrainCall[], south: TrainCall[], home: TrainCall[], now: number): void {
  const here = new Set<string>();
  for (const c of home) here.add(c.id);
  const lateAt = (c: TrainCall): number => {
    const real = timeOf([c.depAct, c.depEst, c.arrAct, c.arrEst]);
    const told = (c.depAct ?? c.depEst ?? 0) > 0 ? timeOf([c.dep, c.arr]) : timeOf([c.arr, c.dep]);
    return real > 0 && told > 0 ? real - told : 0;
  };
  for (const n of north) {
    for (const s of south) {
      if (s.id !== n.id) continue;
      if (here.has(n.id) || (n.canceled ?? false) || (s.canceled ?? false)) {
        passes.delete(n.id);
        continue;
      }
      const tn = timeOf([n.dep, n.arr]), ts = timeOf([s.dep, s.arr]);
      const dir = tn < ts ? 'S' : 'N';
      const first = dir === 'S' ? n : s, second = dir === 'S' ? s : n;
      const late = lateAt(second) !== 0 ? lateAt(second) : lateAt(first);
      const t = passesAt(dir, Math.min(tn, ts), Math.max(tn, ts), late);
      passes.set(n.id, { dir, track: dir === 'N' ? '2' : '1', from: t, to: t });
    }
  }
  const old: string[] = [];
  for (const [id, b] of passes) {
    if (now - b.to > 60 * 60000) old.push(id);
  }
  for (const id of old) passes.delete(id);
}

/** May a freight train of this direction pass at `t`? */
export function freeFor(dir: string, t: number, busy: Busy[], clear: number = FREIGHT_CLEAR): boolean {
  for (const b of busy) {
    if (b.dir !== dir && b.dir !== '' && b.track !== trackOf(dir)) continue;
    if (t > b.from - clear && t < b.to + clear) return false;
  }
  return true;
}

/**
 * A real train always goes first: a settled freight train that has one in its way after all (late, or a new
 * time) is left out while it isn't on the line yet, and goes at the next place nobody sees it (`off`) when it
 * is. One that has no such place left before the end of the line runs on.
 */
export function yieldFreight(runs: FreightRun[], busy: Busy[], now: number): FreightRun[] {
  const out: FreightRun[] = [];
  for (const r of runs) {
    if (r.off != null || freeFor(r.dir, r.at, busy, FREIGHT_YIELD)) {
      out.push(r);
      continue;
    }
    const told = now + TOLD;
    if (told < r.at - (REACH / FREIGHT_SPEED) * 1000) continue;
    let off = 0;
    for (const s of FREIGHT_HIDDEN) {
      const t = r.at + ((r.dir === 'N' ? s : -s) / FREIGHT_SPEED) * 1000;
      if (t >= told && (off === 0 || t < off)) off = t;
    }
    if (off > 0) r.off = off;
    out.push(r);
  }
  return out;
}

/** How likely one is in a half hour: more at night (from 22 to 5, winter time). */
function likely(t: number): number {
  const h = (Math.floor(t / 3600000) + 1) % 24;
  return h >= 22 || h < 5 ? 0.8 : 0.5;
}

/**
 * The freight trains on the line and those settled to come: `kept` without the ones that are gone, and a new
 * one for each half hour and direction that is now within FREIGHT_LEAD, if the seed wants one and the line
 * is free (`busy`). `after` is the time up to which they were settled before (0: the server has just
 * started, and settles the ones that should be on the line already by the same rule). One that could only
 * come out of nowhere, as nobody settled it in time, doesn't run.
 */
export function settleFreight(kept: FreightRun[], busy: Busy[], after: number, now: number): FreightRun[] {
  const out: FreightRun[] = [];
  for (const r of kept) {
    if (now < r.at + FREIGHT_GONE && now < (r.off ?? now + 1) + 60000) out.push(r);
  }
  const from = after > 0 ? Math.max(after, now + (REACH / FREIGHT_SPEED) * 1000) : now - FREIGHT_GONE, to = now + FREIGHT_LEAD;
  for (let slot = Math.floor(from / SLOT); slot <= Math.floor(to / SLOT); slot++) {
    for (const dir of ['N', 'S']) {
      const id = `gods-${dir}-${slot}`;
      const seed = slot * 2 + (dir === 'N' ? 0 : 1);
      if (freightChance(seed) >= likely(slot * SLOT)) continue;
      let had = false;
      for (const r of out) {
        if (r.id === id) had = true;
      }
      if (had) continue;
      const first = Math.floor(freightChance(seed + 7919) * TRIES);
      for (let i = 0; i < TRIES; i++) {
        // within its part of the half hour, to the second
        const part = (first + i) % TRIES;
        const at = slot * SLOT + Math.round(((part + 0.1 + 0.8 * freightChance(seed * 7 + part)) * SLOT) / TRIES / 1000) * 1000;
        if (at > to) break;                       // not yet: it is asked again when it is due
        if (at <= from) {
          if (after > 0) continue;                // was due, and the line wasn't free
          break;                                  // (a server just started: that one has run)
        }
        if (!freeFor(dir, at, busy)) continue;
        let apart = true;
        for (const r of out) {
          if (r.dir === dir && Math.abs(r.at - at) < APART) apart = false;
        }
        if (!apart) continue;
        const l = freightChance(seed + 104729);
        out.push({ id, dir, at, load: l < 0.4 ? 'coil' : l < 0.75 ? 'box' : 'timber', wagons: 14 + Math.floor(freightChance(seed + 1299709) * 9) });
        break;
      }
    }
  }
  return out;
}
