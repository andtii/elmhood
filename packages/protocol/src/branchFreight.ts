// Freight trains on the branch to Olofström: past Älmhult's station, over Skånevägen and Väg 23. Made up,
// as those on the main line are (freight.ts): some 13 on a working day, a few at weekends and in July. The
// game server settles each before it can be anywhere it is seen, when the main line is free of the real
// trains and of the other freight trains, and the branch, a single track, of its own. Pure; the Velt server
// compiles it too.
import { FREIGHT_HIDDEN, FREIGHT_SPEED, freeFor, freightChance, trackOf, type Busy } from './freight.ts';
import { civilOf } from './civil.ts';
import { toSwedish } from './events.ts';
import type { FreightRun } from './trains.ts';

/** How fast they run (m/s): the branch's 70 km/h. */
export const BRANCH_SPEED = 19;
/** How far north of Älmhult one comes onto the line, or leaves it (m): a place no town sees. */
const NORTH = FREIGHT_HIDDEN[FREIGHT_HIDDEN.length - 1]!;
/** How far down the branch one is followed (m): the line we have ends there, past where anybody sees it. */
const SOUTH = 12500;
/** The time it takes over those (ms). */
const UP = Math.round((NORTH / BRANCH_SPEED) * 1000), DOWN = Math.round((SOUTH / BRANCH_SPEED) * 1000);
/** Settled this long before it passes Älmhult: it may be on the branch DOWN before, some 11 minutes. The main line's
 *  freight trains are settled longer before (FREIGHT_LEAD), so those are known then. */
export const BRANCH_LEAD = 14 * 60000;
/** The fastest train on the line (m/s). */
const FASTEST = 55;
/** What the fastest train gains on it from where it comes onto the main line (ms). */
const GAINS = Math.round((NORTH / BRANCH_SPEED - NORTH / FASTEST) * 1000);
/** How far a train is kept from the real ones (ms): `gap` from one that may catch up with it (or it with one that stops),
 *  `near` from one that is past it already, or not there yet. One that is settled (YIELD) goes a little nearer. */
type Room = { gap: number; near: number };
const ROOM: Room = { gap: GAINS + 90000, near: 2 * 60000 }, YIELD: Room = { gap: GAINS + 30000, near: 60000 };
/** One from the branch crosses the southbound track: no southbound freight train this long before or after. */
const ACROSS = 2 * 60000;
/** It keeps this far from the main line's freight trains on its own track (what one gains on it, and a train's length in time). */
const APART = Math.round((NORTH / BRANCH_SPEED - NORTH / FREIGHT_SPEED) * 1000) + 75000;
/** One each way may run in every two hours: the one down the branch in the first, the one up it in the second. */
const SLOT = 60 * 60000, TRIES = 10;
/** How many run on a quiet day, of a working day's: a guess, as the hours are. */
const QUIET = 0.25;

/** One that passes Älmhult at `at`: on the main line only between Älmhult and the place NORTH of it. */
export function branchRun(id: string, dir: string, at: number, load: string, wagons: number): FreightRun {
  const run: FreightRun = { id, dir, at, load, wagons, branch: true };
  if (dir === 'S') run.on = at - UP;
  else run.off = at + UP;
  return run;
}

/** Is the main line free at `t` for one of this direction? Northwards the faster trains come after it, from Älmhult
 *  on; southwards they have had to be past before it came onto the line. */
function free(dir: string, t: number, busy: Busy[], room: Room): boolean {
  for (const b of busy) {
    if (b.dir !== dir && b.dir !== '' && b.track !== trackOf(dir)) continue;
    const before = t < b.from - room.near && (dir === 'S' || t < b.to - room.gap);
    const behind = t > b.to + room.near && (dir === 'N' || t > b.from + room.gap);
    if (!before && !behind) return false;
  }
  // it crosses the southbound track
  return dir !== 'N' || freeFor('S', t, busy, room.near);
}

/** Does one that passes at `t` stay clear of the freight trains settled before it? */
function alone(dir: string, t: number, main: FreightRun[], branch: FreightRun[]): boolean {
  for (const r of main) {
    const d = Math.abs(r.at - t);
    if (r.dir === dir ? d < APART : dir === 'N' && d < ACROSS) return false;
  }
  for (const r of branch) {
    // the branch is one track: the next one down it waits for the one up it, and the other way round
    const first = r.at < t ? r.dir : dir, second = r.at < t ? dir : r.dir, d = Math.abs(r.at - t);
    if (d < (first === 'S' ? (second === 'S' ? DOWN : 2 * DOWN) : second === 'S' ? ACROSS : DOWN)) return false;
  }
  return true;
}

/** Is it a day with few trains, at Swedish time `local` (ms)? They run for a factory: at weekends, and in July when it
 *  has its holiday, only some. */
function quiet(local: number): boolean {
  const day = Math.floor(local / 86400000);          // (day 0 was a Thursday)
  return (day + 3) % 7 >= 5 || civilOf(day).m === 7;
}

/** How likely one is in the hour that begins at `t`: some 13 on a working day, most by day and in the evening, and a few on
 *  a quiet one. By day every other one northwards finds no room among the real trains, so more are wanted, and more of
 *  those that run at night go that way: as many come up the branch as go down it. */
function likely(dir: string, t: number): number {
  const local = toSwedish(t), h = Math.floor(local / 3600000) % 24, night = h >= 22 || h < 5;
  const n = dir === 'N' ? (night ? 0.6 : 0.95) : night ? 0.25 : 0.7;
  return quiet(local) ? n * QUIET : n;
}

/** The trains on the branch and those settled to come: `kept` without the ones that are gone, and new ones as
 *  settleFreight has them. `main`: the main line's freight trains; `after`: settled up to then (0: not yet). */
export function settleBranch(kept: FreightRun[], busy: Busy[], main: FreightRun[], after: number, now: number): FreightRun[] {
  const out: FreightRun[] = [];
  for (const r of kept) {
    // (one that is gone holds its hour until that is over, or another would run in it)
    if (now < Math.max(r.at + DOWN + 60000, (Math.floor(r.at / SLOT) + 1) * SLOT)) out.push(r);
  }
  const from = after > 0 ? Math.max(after, now + DOWN) : now - DOWN, to = now + BRANCH_LEAD;
  for (let slot = Math.floor(from / SLOT); slot <= Math.floor(to / SLOT); slot++) {
    const dir = slot % 2 === 0 ? 'S' : 'N', id = `olof-${dir}-${slot}`, seed = slot + 15485863;
    if (freightChance(seed) >= likely(dir, slot * SLOT)) continue;
    let had = false;
    for (const r of out) {
      if (r.id === id) had = true;
    }
    if (had) continue;
    const first = Math.floor(freightChance(seed + 7919) * TRIES);
    for (let i = 0; i < TRIES; i++) {
      const part = (first + i) % TRIES;
      const at = slot * SLOT + Math.round(((part + 0.1 + 0.8 * freightChance(seed * 7 + part)) * SLOT) / TRIES / 1000) * 1000;
      if (at > to) break;                       // not yet: it is asked again when it is due
      if (at <= from) {
        if (after > 0) continue;                // was due, and the line wasn't free
        break;                                  // (a server just started: that one has run)
      }
      if (!free(dir, at, busy, ROOM) || !alone(dir, at, main, out)) continue;
      out.push(branchRun(id, dir, at, freightChance(seed + 104729) < 0.6 ? 'coil' : 'box', 14 + Math.floor(freightChance(seed + 1299709) * 7)));
      break;
    }
  }
  return out;
}

/** A real train goes first (yieldFreight): one that has got one in its way after all is left out while it isn't on the
 *  line yet; one that is runs on. */
export function yieldBranch(runs: FreightRun[], busy: Busy[], now: number): FreightRun[] {
  const out: FreightRun[] = [];
  for (const r of runs) {
    // (a client asks for the trains every 30 s: told 45 s before it comes, it has heard)
    const away = now + 45000 < r.at - (r.dir === 'S' ? UP : DOWN);
    if (!away || free(r.dir, r.at, busy, YIELD)) out.push(r);
  }
  return out;
}
