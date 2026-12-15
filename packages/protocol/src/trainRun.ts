// How a train runs along a way: its speeds, and its run as plain stretches of steady acceleration
// (legs). The client's plans (apps/client/src/trains/plan.ts, line.ts) draw by them and the level
// crossings close by them (crossings.ts), on the server and on every client: one arithmetic.
// Only + - * / and sqrt. The Velt server compiles it too.

export type Profile = { V: number; acc: number; dec: number; vPass: number };

const REGIONAL: Profile = { V: 39, acc: 0.8, dec: 0.7, vPass: 39 };

/** Line speed (m/s), and how hard each kind of train speeds up and brakes (m/s²). `freight`: freight.ts. */
export function profileOf(kind: string): Profile {
  if (kind === 'oresund') return { V: 44, acc: 0.8, dec: 0.7, vPass: 44 };
  if (kind === 'pagatag') return { V: 39, acc: 0.9, dec: 0.7, vPass: 39 };
  if (kind === 'krosatag') return { V: 39, acc: 0.9, dec: 0.7, vPass: 39 };
  if (kind === 'sj') return { V: 50, acc: 0.45, dec: 0.7, vPass: 55 };
  if (kind === 'freight') return { V: 25, acc: 0.15, dec: 0.4, vPass: 25 };
  return REGIONAL;
}

/** The head is at s + v τ + a τ² / 2 metres along the way, τ seconds after `from` (ms), until `to`.
 *  `at`: the station it stands at ('' when it runs). */
export type Leg = { from: number; to: number; s: number; v: number; a: number; at: string };

export function legHead(l: Leg, t: number): number {
  const tau = (t - l.from) / 1000;
  return l.s + l.v * tau + 0.5 * l.a * tau * tau;
}
export function legSpeed(l: Leg, t: number): number {
  return Math.max(0, l.v + (l.a * (t - l.from)) / 1000);
}

/** Seconds to cover S metres ending at a standstill, from line speed. */
export function approachTime(S: number, p: Profile): number {
  const D = (p.V * p.V) / (2 * p.dec);
  return S <= D ? Math.sqrt((2 * S) / p.dec) : p.V / p.dec + (S - D) / p.V;
}
/** Seconds to cover S metres from a standstill. */
export function leaveTime(S: number, p: Profile): number {
  const D = (p.V * p.V) / (2 * p.acc);
  return S <= D ? Math.sqrt((2 * S) / p.acc) : p.V / p.acc + (S - D) / p.V;
}

/** The ends of a train keep this far from the platform's, when there is room. */
const EDGE = 12;

/**
 * Where the head of a train `len` long stops at a platform from `p0` to `p1`, so that its middle is
 * as near as the platform lets it to `by`: where people come onto the platform. (It used to stop at
 * the far end, so a train from the north ran past Älmhult's station to a stand 170 m south of it.)
 * One longer than the platform stands with as much of it beyond either end.
 */
export function headAt(p0: number, p1: number, len: number, by: number): number {
  const room = p1 - p0 - len;
  if (room <= 0) return (p0 + p1 + len) / 2;
  const edge = Math.min(EDGE, room / 2);
  return Math.max(p0 + edge + len, Math.min(p1 - edge, by + len / 2));
}

/** A stop on the line lasts this long (ms). */
export const DWELL = 60000;

/** One stop on the way: where the head stands (m along the way), and at which station. */
export type LineHalt = { s: number; station: string };

function steady(s: number, t: number, d: number, V: number): Leg {
  return { from: t, to: t + (d / V) * 1000, s, v: V, a: 0, at: '' };
}

/** Speeding up from v0 to V over d metres and then keeping to V: one leg or two, appended to `out`. Returns when it is there. */
function speedUp(out: Leg[], s: number, t: number, v0: number, V: number, a: number, d: number): number {
  const T = Math.max(0, (V - v0) / a), D = v0 * T + 0.5 * a * T * T;
  if (d <= D) {
    const end = t + ((-v0 + Math.sqrt(v0 * v0 + 2 * a * d)) / a) * 1000;
    out.push({ from: t, to: end, s, v: v0, a, at: '' });
    return end;
  }
  if (T > 0) out.push({ from: t, to: t + T * 1000, s, v: v0, a, at: '' });
  const run = steady(s + D, t + T * 1000, d - D, V);
  out.push(run);
  return run.to;
}

/** Forwards from `s0` at time `t0` (ms) and speed `v0`, stopping at `halts` (in order, after s0), to `end` metres along the way. */
export function runOn(end: number, s0: number, t0: number, v0: number, halts: LineHalt[], pr: Profile): Leg[] {
  const out: Leg[] = [];
  let s = s0, t = t0, v = Math.min(v0, pr.V);
  for (const st of halts) {
    const d = st.s - s;
    if (d <= 0) continue;
    const up = (pr.V * pr.V - v * v) / (2 * pr.acc), down = (pr.V * pr.V) / (2 * pr.dec);
    let arr = 0;
    if (d < up + down) {
      // no room to speed up and slow down
      const leg = steady(s, t, d, Math.max(5, (v + pr.V) / 4));
      out.push(leg);
      arr = leg.to;
    } else {
      const brake = speedUp(out, s, t, v, pr.V, pr.acc, d - down);
      arr = brake + (pr.V / pr.dec) * 1000;
      out.push({ from: brake, to: arr, s: st.s - down, v: pr.V, a: -pr.dec, at: '' });
    }
    out.push({ from: arr, to: arr + DWELL, s: st.s, v: 0, a: 0, at: st.station });
    s = st.s; t = arr + DWELL; v = 0;
  }
  if (end - s > 0) speedUp(out, s, t, v, pr.V, pr.acc, end - s);
  return out;
}

/** The run that ends at `s1` at time `t1` at speed `v1`, from 200 m before the start of the way, stopping at `halts`
 *  (in order, before s1): worked out backwards from t1. */
export function runUpTo(s1: number, t1: number, v1: number, halts: LineHalt[], pr: Profile): Leg[] {
  const rev: Leg[] = [];
  const V = Math.max(5, v1);
  let s = s1, t = t1;
  for (let i = halts.length - 1; i >= 0; i--) {
    const st = halts[i], d = s - st.s;
    if (d <= 0) continue;
    const up = (V * V) / (2 * pr.acc);
    let dep = 0;
    if (d < up) {
      dep = t - (d / (V / 2)) * 1000;
      rev.push(steady(st.s, dep, d, V / 2));
    } else {
      const top = t - ((d - up) / V) * 1000;
      rev.push({ from: top, to: t, s: st.s + up, v: V, a: 0, at: '' });
      dep = top - (V / pr.acc) * 1000;
      rev.push({ from: dep, to: top, s: st.s, v: 0, a: pr.acc, at: '' });
    }
    const arr = dep - DWELL;
    rev.push({ from: arr, to: dep, s: st.s, v: 0, a: 0, at: st.station });
    // and before that it came in braking to the stop, from V
    const down = (V * V) / (2 * pr.dec), b0 = arr - (V / pr.dec) * 1000;
    rev.push({ from: b0, to: arr, s: st.s - down, v: V, a: -pr.dec, at: '' });
    s = st.s - down; t = b0;
  }
  if (s > -200) rev.push(steady(-200, t - ((s + 200) / V) * 1000, s + 200, V));
  const out: Leg[] = [];
  for (let i = rev.length - 1; i >= 0; i--) out.push(rev[i]);
  return out;
}

/** When the head of a train with these legs is at `s` (its legs in order, forwards); -1: never. */
export function whenAt(legs: Leg[], s: number): number {
  for (const l of legs) {
    const a = legHead(l, l.from), b = legHead(l, l.to);
    if (s < a - 1e-6 || s > b + 1e-6) continue;
    const d = Math.max(0, s - a);
    if (l.a === 0) return l.v > 0 ? l.from + (d / l.v) * 1000 : l.from;
    const root = Math.sqrt(Math.max(0, l.v * l.v + 2 * l.a * d));
    return Math.min(l.to, l.from + ((root - l.v) / l.a) * 1000);
  }
  return -1;
}

/** A take-up run from (t0, s0) to (t1, s1), where nothing is drawn: straight, at whatever speed it takes. */
function takeUp(t0: number, s0: number, t1: number, s1: number): Leg {
  const T = Math.max(1, t1 - t0);
  return { from: t0, to: t0 + T, s: s0, v: ((s1 - s0) * 1000) / T, a: 0, at: '' };
}

/** `l` from `t` on: the same run, begun later. */
function since(l: Leg, t: number): Leg {
  return { from: t, to: l.to, s: legHead(l, t), v: l.v + (l.a * (t - l.from)) / 1000, a: l.a, at: l.at };
}

/**
 * The run in on the line, up to where Älmhult's tracks take over: there (`end` m along the way) at `t0` with speed
 * `v`. It is planned from the settled time instead (`at`, at speed `V`: settleLine), and the difference is taken up
 * from `g0` on, where nothing is drawn. None when there is no room for that: Älmhult wins, and before it the train
 * is nowhere rather than somewhere it would have to jump from.
 */
export function runIn(end: number, t0: number, at: number, V: number, halts: LineHalt[], pr: Profile, g0: number): Leg[] {
  let legs = runUpTo(end, at, V, halts, pr);
  if (at !== t0) {
    const g = Math.min(g0, end), Tg = whenAt(legs, g);
    if (Tg < 0 || Tg > t0 - 1000) return [];
    const kept: Leg[] = [];
    for (const l of legs) {
      if (l.from < Tg) kept.push({ from: l.from, to: Math.min(l.to, Tg), s: l.s, v: l.v, a: l.a, at: l.at });
    }
    kept.push(takeUp(Tg, g, t0, end));
    legs = kept;
  }
  // (Älmhult's own phases have their moments)
  const out: Leg[] = [];
  for (const l of legs) {
    if (l.from < t0) out.push({ from: l.from, to: l.to >= t0 ? t0 - 0.001 : l.to, s: l.s, v: l.v, a: l.a, at: l.at });
  }
  return out;
}

/**
 * The run out on the line from where Älmhult's tracks end: at `s0` at `t1` with speed `v`, to `end`. Planned from the
 * settled time (`at`, speed `V`) as runIn is, the difference taken up before `free`, the first place where something is
 * drawn (`end` or more: nowhere). With no room for it, it goes as it left.
 */
export function runOut(end: number, s0: number, t1: number, v: number, at: number, V: number, halts: LineHalt[], pr: Profile, free: number): Leg[] {
  const legs = runOn(end, s0, at, V, halts, pr);
  if (at === t1) return legs;
  const g = Math.max(free, s0), Tg = free < end - 200 ? whenAt(legs, g) : -1;
  if (Tg < 0 || Tg < t1 + 1000) return runOn(end, s0, t1, v, halts, pr);
  const out: Leg[] = [takeUp(t1, s0, Tg, g)];
  for (const l of legs) {
    if (l.to > Tg) out.push(l.from < Tg ? since(l, Tg) : l);
  }
  return out;
}
