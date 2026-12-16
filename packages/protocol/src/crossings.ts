// Level crossings: when each is closed for a train. Worked out from the trains as they are told of
// (GET /trains) by the server, whose cars stop, and by every client, which draws the barriers: one
// rule, so nothing about it is sent. What each crossing has, and how far along a train's way it lies,
// is town/crossings.json. Only + - * / and sqrt. Plain TypeScript that the Velt server compiles too.
import { approachTime, headAt, leaveTime, legHead, profileOf, runIn, runOut, whenAt, type Leg, type LineHalt, type Profile } from './trainRun.ts';
import { BRANCH_SPEED } from './branchFreight.ts';
import { arrives, BRANCH, leaves, lineArrAt, lineDepAt, runs, type FreightRun, type StationBoard, type TrainCall } from './trains.ts';

/** `half`: barriers across the way in only; `full`: across the whole road; `none`: a light and a bell alone. */
export type Barriers = 'half' | 'full' | 'none';

/** The `area` of a crossing out in the country, between the towns: on no town's roads, so no car drives there. */
export const COUNTRY = 'country';

export type Crossing = {
  id: string;
  name: string;
  /** the middle of the road between the outermost tracks */
  x: number; z: number;
  /** which town's roads it is on ('': Älmhult's; town/areas/<area>; COUNTRY: none's) */
  area: string;
  barriers: string;
  /** a train within this far of the middle, along the track, is on the road (m) */
  reach: number;
  /** cars stop this far from the middle, along the road (m) */
  line: number;
  /** along the road (a unit vector), half the road's width (m) */
  dir: number[];
  half: number;
  /** how many tracks it crosses */
  tracks: number;
  /** a path beside the road with barriers of its own: its middle that far to the right of `dir`, half its
   *  width, how far along `dir` it crosses the track, and how far from there its barriers are (m) */
  path?: { side: number; half: number; at: number; line: number };
  /** on which sides a frame stands over the road against what is too high (1: along `dir`, -1: the other) */
  gantries?: number[];
};

/** A platform along a way: its ends and where the middle of a train stands, if it can (m along the way). */
export type WayStop = { station: string; p0: number; p1: number; by: number };
export type WayCrossing = { id: string; s: number };

/** The way between Älmhult's tracks and the end of the line, for trains going `dir` by Älmhult's `track` ('': passing). */
export type LineWay = {
  dir: string; track: string;
  /** does it come in along it, before Älmhult (else it leaves along it) */
  into: boolean;
  /** along Älmhult's own tracks (m): their length, the point of passing, and the platform */
  len: number; ref: number; p0: number; p1: number; by: number;
  /** the line's way (m), in the direction of travel: its length, and how much of it, next to Älmhult, has nothing drawn */
  line: number; bare: number;
  stops: WayStop[];
  crossings: WayCrossing[];
  /** the branch to Olofström: the crossings on Älmhult's own tracks (m along them) */
  own?: WayCrossing[];
};

export type CrossingFile = { crossings: Crossing[]; ways: LineWay[] };

/** A crossing's closing (epoch ms): lights and bell from `warn`, barriers going down from `down` (NEVER: it has none), a
 *  train on the road between `from` and `to`, open again (barriers rising) from `up`. */
export type Closing = { id: string; warn: number; down: number; from: number; to: number; up: number };

/** The red light shows this long before a barrier moves (ms; Trafikverket's TRVINFRA-00304 v18, a draft). */
export const WARN_HALF = 5000;
export const WARN_FULL = 10000;
/** A barrier takes this long down, and up (ms; a guess). */
export const BARRIER_DOWN = 10000;
export const BARRIER_UP = 8000;
/** Down this long before the train is there (ms; a guess). */
export const CLEAR_HALF = 10000;
export const CLEAR_FULL = 15000;
/** It opens this long after the last car (ms; a guess). */
export const AFTER = 3000;
/** One that would close again sooner than this after it began to open stays closed (ms). */
export const STAYS = 10000;
/** A train's length isn't known here to the metre, and that moves where it stops: this much either way (ms). */
const SLACK = 4000;

/** When the barriers of a crossing that has none go down (ms): after every train. */
export const NEVER = 8e15;

/** How long before the train the lights come on (ms); without barriers as long as with half ones (a guess). */
export function leadOf(barriers: string): number {
  return barriers !== 'full' ? WARN_HALF + BARRIER_DOWN + CLEAR_HALF : WARN_FULL + BARRIER_DOWN + CLEAR_FULL;
}

/** At least as long as any train of its kind (m): the cars are drawn by the client (trains/consist.ts; crossings.test.ts
 *  there holds these against them). */
export function longestOf(c: TrainCall): number {
  if (c.kind === 'oresund') return 160;
  if (c.kind === 'pagatag' || c.kind === 'krosatag' || c.kind === 'regional') return 150;
  if (c.kind === 'freight') return 30 + 21 * Math.max(4, Math.min(24, c.cars ?? 16));
  return 480;
}

/** When a train that stops in Älmhult comes and goes in the game (0: it doesn't). A stop lasts a minute at least. */
export type Stay = { came: number; go: number };
export function stayOf(c: TrainCall): Stay {
  return lasting(arrives(c), leaves(c), (c.go ?? 0) > 0);
}
/** A stop from `came` to `go` made to last a minute: when it leaves stands if that is `settled` (trainGo.ts), else it waits for a train that comes late. */
export function lasting(came: number, go: number, settled: boolean): Stay {
  if (came > 0 && go > 0 && go < came + 60000) return settled ? { came: go - 60000, go } : { came, go: came + 60000 };
  return { came, go };
}

function wayOf(file: CrossingFile, dir: string, track: string): LineWay | null {
  let plain: LineWay | null = null;
  for (const w of file.ways) {
    if (w.dir !== dir) continue;
    if (w.track === track) return w;
    if (w.track === '') plain = w;
  }
  return plain;
}

/** The train's run along way `w`, stopping at `stations`. (One of the branch's keeps to the branch's speed.) */
export function legsOn(w: LineWay, c: TrainCall, stations: string[]): Leg[] {
  const kind = profileOf(c.kind), pr: Profile = { V: c.track === BRANCH ? BRANCH_SPEED : kind.V, acc: kind.acc, dec: kind.dec, vPass: kind.vPass }, len = longestOf(c), pass = (c.pass ?? false) || c.kind === 'freight';
  const halts: LineHalt[] = [];
  for (const st of w.stops) {
    if (stations.indexOf(st.station) >= 0) halts.push({ station: st.station, s: headAt(st.p0, st.p1, len, st.by) });
  }
  if (pass) {
    const tp = lineArrAt(c);
    if (tp <= 0) return [];
    const own = c.speed ?? 0, v = own > 0 ? Math.max(15, Math.min(56, own)) : pr.vPass;
    const told = c.lineSpeed ?? 0, V = (c.pass ?? false) && told > 0 ? told : v;
    if (w.into) {
      const t0 = tp - ((w.ref + 100) / v) * 1000, at = (c.lineArr ?? 0) > 0 ? (c.lineArr ?? 0) - ((w.ref + 100) / V) * 1000 : t0;
      return runIn(w.line - 100, t0, at, V, halts, pr, w.line - w.bare);
    }
    const more = w.len - w.ref + len + 100;
    const t1 = tp + (more / v) * 1000, at = (c.lineDep ?? 0) > 0 ? (c.lineDep ?? 0) + (more / V) * 1000 : t1;
    return runOut(w.line + 200, len + 100, t1, v, at, V, halts, pr, w.bare);
  }
  const stay = stayOf(c), S = w.p1 > w.p0 ? headAt(w.p0, w.p1, len, w.by) : w.ref + len / 2;
  if (w.into) {
    if (stay.came <= 0) return [];
    const t0 = stay.came - approachTime(S, pr) * 1000, at = (c.lineArr ?? 0) > 0 ? (c.lineArr ?? 0) - (lineArrAt(c) - t0) : t0;
    return runIn(w.line, t0, at, pr.V, halts, pr, w.line - w.bare);
  }
  if (stay.go <= 0) return [];
  const t1 = stay.go + leaveTime(w.len - S + len, pr) * 1000, at = (c.lineDep ?? 0) > 0 ? (c.lineDep ?? 0) + (t1 - lineDepAt(c)) : t1;
  return runOut(w.line + 200, len, t1, pr.V, at, pr.V, halts, pr, w.bare);
}

/** The stations of the line where train `id` stops. */
function haltsOf(id: string, others: StationBoard[]): string[] {
  const out: string[] = [];
  for (const b of others) {
    for (const c of b.trains) {
      if (c.id === id && !(c.canceled ?? false) && !(c.pass ?? false)) out.push(b.station);
    }
  }
  return out;
}

/** A freight train as a call that passes: for where it is alone, in no list of trains. */
export function freightCall(r: FreightRun): TrainCall {
  return { id: r.id, ident: r.id, kind: 'freight', product: r.load, operator: 'Green Cargo', from: '', to: '', dir: r.dir, track: (r.branch ?? false) ? BRANCH : '', arr: r.at, dep: r.at, pass: true, speed: (r.branch ?? false) ? BRANCH_SPEED : profileOf('freight').V, cars: r.wagons };
}

function dirOf(c: TrainCall): string {
  if (c.dir === 'N' || c.dir === 'S') return c.dir;
  return Number(c.ident) % 2 === 0 ? 'N' : 'S';
}

/** Every crossing's closings for these trains, in order of time for each; those over before `after` are left out. */
export function closingsOf(file: CrossingFile, trains: TrainCall[], others: StationBoard[], freight: FreightRun[], after: number): Closing[] {
  const all: Closing[] = [];
  const add = (c: TrainCall, off: number) => {
    const dir = dirOf(c), pass = (c.pass ?? false) || c.kind === 'freight';
    const w = wayOf(file, dir, c.track === BRANCH ? BRANCH : pass ? '' : c.track !== '' ? c.track : dir === 'N' ? '2' : '1');
    if (w == null) return;
    const len = longestOf(c);
    // a train has its road from `from` to `to`
    const close = (x: Crossing, from: number, to: number) => {
      if (to + AFTER + SLACK + BARRIER_UP < after || (off > 0 && from >= off)) return;
      const warn = from - SLACK - leadOf(x.barriers);
      all.push({ id: x.id, warn, down: x.barriers === 'none' ? NEVER : warn + (x.barriers === 'half' ? WARN_HALF : WARN_FULL), from, to, up: to + SLACK + AFTER });
    };
    const tp = lineArrAt(c), v = (c.speed ?? 0) > 0 ? (c.speed ?? 0) : profileOf(c.kind).vPass;
    for (const at of w.own ?? []) {
      const x = crossingOf(file, at.id);
      if (x != null && tp > 0) close(x, tp + ((at.s - x.reach - w.ref) / v) * 1000, tp + ((at.s + x.reach + len - w.ref) / v) * 1000);
    }
    const legs = legsOn(w, c, haltsOf(c.id, others));
    if (legs.length === 0) return;
    const last = legs[legs.length - 1];
    for (const at of w.crossings) {
      const x = crossingOf(file, at.id);
      if (x == null) continue;
      const from = whenAt(legs, at.s - x.reach);
      if (from < 0) continue;
      const gone = whenAt(legs, Math.min(at.s + x.reach + len, legHead(last, last.to)));
      close(x, from, gone < 0 ? last.to : gone);
    }
  };
  for (const c of trains) {
    if (runs(c)) add(c, 0);
  }
  for (const r of freight) add(freightCall(r), r.off ?? 0);
  all.sort((a, b) => a.warn - b.warn);
  const out: Closing[] = [];
  for (const c of all) {
    // a second train before it is open again: one closing
    let held: Closing | null = null;
    for (const o of out) {
      if (o.id === c.id && c.warn < o.up + STAYS) held = o;
    }
    if (held == null) out.push(c);
    else {
      held.to = Math.max(held.to, c.to);
      held.up = Math.max(held.up, c.up);
    }
  }
  return out;
}

export function crossingOf(file: CrossingFile, id: string): Crossing | null {
  for (const x of file.crossings) {
    if (x.id === id) return x;
  }
  return null;
}

/** Is crossing `id` closed to the road at `t`: from the first red light until the barriers are on their way up? */
export function closedAt(closings: readonly Closing[], id: string, t: number): boolean {
  for (const c of closings) {
    if (c.id === id && t >= c.warn && t < c.up) return true;
  }
  return false;
}

/** How far down the barriers of crossing `id` are at `t`: 0 up (always, where there are none), 1 down. */
export function barrierAt(closings: readonly Closing[], id: string, t: number): number {
  let down = 0;
  for (const c of closings) {
    if (c.id !== id || t < c.down) continue;
    const u = t < c.up ? (t - c.down) / BARRIER_DOWN : 1 - (t - c.up) / BARRIER_UP;
    down = Math.max(down, Math.min(1, u));
  }
  return down;
}
