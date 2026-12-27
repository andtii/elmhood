// How a car moves between two decisions, and where its route goes: the parts the server and
// every client must compute identically (docs/design/traffic.md "Motion segments", "Routes").
// Plain TypeScript the Velt server compiles too. Only + - * / and integer hashing: no Math.sin
// or friends, whose last bits differ between engines.
import type { Graph } from './graph.ts';
import { isTownCar } from './townCars.ts';

import type { CarSeg } from '../../protocol/src/cars.ts';
export type { CarSeg } from '../../protocol/src/cars.ts';

/** Distance and speed `tau` seconds into a segment. */
export type Travel = { d: number; v: number };

export function travel(v: number, a: number, vt: number, tau: number, out: Travel): Travel {
  if (tau <= 0) { out.d = 0; out.v = v; return out; }
  if (a == 0 || v == vt || (a > 0 && v > vt) || (a < 0 && v < vt)) {
    out.d = v * tau; out.v = v;
    return out;
  }
  const t1 = (vt - v) / a;
  if (tau < t1) {
    out.d = v * tau + 0.5 * a * tau * tau;
    out.v = v + a * tau;
  } else {
    out.d = v * t1 + 0.5 * a * t1 * t1 + vt * (tau - t1);
    out.v = vt;
  }
  return out;
}

/** An integer hash of two small non-negative integers (exact in doubles, the same everywhere). */
export function mix(a: number, b: number): number {
  let h = (a % 1000003) * 7919 + (b % 1000003) * 104729 + 12345;
  h = h % 2147483647;
  h = (h * 48271) % 2147483647;
  h = (h * 48271) % 2147483647;
  return h;
}

/** Which path car `seed` takes after `lane` on its `step`-th path; -1 when the trip ends there. `town`: where the town's own cars drive (townCars.ts townPaths). */
export function pick(g: Graph, lane: number, seed: number, step: number, town: boolean[] = []): number {
  const p = g.paths[lane];
  const n = p.next.length;
  if (n == 0) return -1;
  if (town.length > 0 && isTownCar(seed)) return pickInTown(g, lane, seed, step, town);
  if (n == 1 && p.end == 0) return p.next[0];
  let total = p.end;
  for (const w of p.weight) total += w;
  let r = (mix(seed, step) % 10007) / 10007 * total;
  for (let i = 0; i < n; i++) {
    r -= p.weight[i];
    if (r < 0) return p.next[i];
  }
  return p.end > 0 ? -1 : p.next[n - 1]; // the rest is the weight of turning in at a garage
}

/** The same for one of the town's own cars: only on to paths that stay in the middle of town, and never to a trip's end. */
function pickInTown(g: Graph, lane: number, seed: number, step: number, town: boolean[]): number {
  const p = g.paths[lane];
  let total = 0, last = -1;
  for (let i = 0; i < p.next.length; i++) if (town[p.next[i]]) { total += p.weight[i]; last = p.next[i]; }
  let r = (mix(seed, step) % 10007) / 10007 * total;
  for (let i = 0; i < p.next.length; i++) {
    if (!town[p.next[i]]) continue;
    r -= p.weight[i];
    if (r < 0) return p.next[i];
  }
  return last;
}

/** Where a car is on its route: path, step, metres along it, and the path before (-1 unknown). */
/** `over`: when it `ended`, how far past the end of its lane it would have gone (m). */
export type Cursor = { lane: number; step: number; s: number; prev: number; ended: boolean; over?: number };

export function newCursor(): Cursor { return { lane: 0, step: 0, s: 0, prev: -1, ended: false }; }

/**
 * Moves a cursor `d` metres along car `seed`'s route. At the end of a trip it stops at the end
 * of the last path and sets `ended`. A distance that isn't a number moves nothing (a bad time
 * must not hang the caller), and one call crosses at most MAX_WALK paths.
 */
export const MAX_WALK = 100000;
export function walk(g: Graph, seed: number, c: Cursor, d: number, town: boolean[] = []) {
  if (!(d > -1e9 && d < 1e9)) return;
  let s = c.s + d;
  for (let k = 0; k < MAX_WALK; k++) {
    const len = g.paths[c.lane].len;
    if (s <= len) break;
    const nx = pick(g, c.lane, seed, c.step, town);
    if (nx < 0) { c.over = s - len; s = len; c.ended = true; break; }
    s -= len;
    c.prev = c.lane;
    c.lane = nx;
    c.step++;
  }
  c.s = s;
}

/** A point on a path at arc length `s` (clamped to the path). */
export type XZ = { x: number; z: number };

/** Before the path's start or past its end, the point is on the line of its first or last piece. */
export function pointOn(g: Graph, lane: number, s: number, out: XZ): XZ {
  const p = g.paths[lane];
  const cum = p.cum;
  const n = cum.length;
  let lo = 0, hi = n - 1;
  if (s <= 0) hi = 1;
  else if (s >= p.len) lo = n - 2;
  else while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= s) lo = mid; else hi = mid;
  }
  const u = (s - cum[lo]) / (cum[hi] - cum[lo] || 1);
  out.x = p.xs[lo] + (p.xs[hi] - p.xs[lo]) * u;
  out.z = p.zs[lo] + (p.zs[hi] - p.zs[lo]) * u;
  return out;
}

/**
 * The point `ds` metres ahead (ds > 0) or behind (ds < 0) of a cursor along the car's route.
 * Behind the start of its path it is on the path's first piece extended backwards, not on the
 * path the car came from: that depends on the segment alone, so every client gets the same point.
 */
export function pointAlong(g: Graph, seed: number, c: Cursor, ds: number, out: XZ, town: boolean[] = []): XZ {
  let lane = c.lane, step = c.step, s = c.s + ds;
  for (let k = 0; k < 4 && s > g.paths[lane].len; k++) {
    const nx = pick(g, lane, seed, step, town);
    if (nx < 0) break;
    s -= g.paths[lane].len;
    lane = nx;
    step++;
  }
  return pointOn(g, lane, s, out);
}

/** Car lengths by model (m): hatchback, estate, saloon, van. */
export const MODELS = 4;
export const COLOURS = 8;

export function carLength(kind: number): number {
  const m = Math.floor(kind / 16) % MODELS;
  return m == 0 ? 3.9 : m == 1 ? 4.6 : m == 2 ? 4.7 : 5.3;
}
