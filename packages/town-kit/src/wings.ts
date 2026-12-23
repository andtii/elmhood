// Where a generated building's pitched roof goes. A rectangular house has one ridge over its
// oriented box; an L, T or U shaped one is cut into rectangles, each with a gable roof of the same
// slope, whose ridges run into the roof they stand against. Pure, tested.
import type { FlatEnd, GenBuilding, XZ } from './types.ts';
import { towards } from './front-frame.ts';
import { inRing } from '../../protocol/src/ring.ts';

/** One gable roof: ridge along u (angle), walls at v = ±W, from u0 to u1 about (cx, cz). */
export type RoofPart = {
  cx: number; cz: number; angle: number;
  u0: number; u1: number; W: number;
  /** ridge height above the walls */
  h: number;
  /** whether the end at u0 / u1 is a gable out in the open (the others run into another roof) */
  open: [boolean, boolean];
  /** ends against another roof whose ridge runs the same way, where some of this one stands outside it: they need a gable too */
  bare?: [boolean, boolean];
};

/** Points this close in one direction are on one line. */
const SNAP = 0.4;

type Rect = { u0: number; u1: number; v0: number; v1: number };
const areaOf = (r: Rect) => (r.u1 - r.u0) * (r.v1 - r.v0);

function lines(vals: number[]): number[] {
  const s = [...vals].sort((a, b) => a - b), out: number[][] = [];
  for (const v of s) {
    const g = out[out.length - 1];
    if (g && v - g[g.length - 1] < SNAP) g.push(v); else out.push([v]);
  }
  return out.map((g) => g.reduce((a, b) => a + b, 0) / g.length);
}

/** The longest wall (m) across a corner that is taken for the corner itself: a slanted porch, a bay's side. */
const SLANT = 3;

/** An outline with its slanted corners made square, for the roof's rectangles alone: the walls beside a short slanting one meet. The house's
 *  own walls stay, and the flat ceiling covers what is left between them. */
function squared(ring: XZ[]): XZ[] {
  const n = ring.length, way = (i: number): 'u' | 'v' | null => {
    const a = ring[(i + n) % n], b = ring[(i + 1) % n], du = Math.abs(b[0] - a[0]), dv = Math.abs(b[1] - a[1]);
    return Math.min(du, dv) > Math.max(SNAP, 0.05 * Math.max(du, dv)) ? null : du > dv ? 'u' : 'v';
  };
  const out = ring.slice();
  for (let i = 0; i < n; i++) {
    const a = ring[i], j = (i + 1) % n, b = ring[j];
    if (way(i) || Math.hypot(b[0] - a[0], b[1] - a[1]) > SLANT) continue;
    const before = way(i - 1), after = way(j);
    if (before && after && before !== after) out[i] = out[j] = before === 'u' ? [b[0], a[1]] : [a[0], b[1]];
  }
  return out.filter((p, i) => p !== out[(i + 1) % n]);
}

/** An outline too odd for that, made square all the same where its walls are only a little off (at most some 8°), or slant for a short way from one wall to
 *  another beside it: each wall lies along its own middle. Null where one goes any other way. */
const ASKEW = 0.15, STEP = 4;
/** No more of its roofs than this share may stand out past its walls: a shed with slanting sides stays flat. */
const PAST = 0.08;
function within(ring: XZ[], rects: Rect[]): boolean {
  const n = 12;
  let out = 0, all = 0;
  for (const r of rects) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = areaOf(r); all += a; if (!inRing(ring, r.u0 + ((r.u1 - r.u0) * (i + 0.5)) / n, r.v0 + ((r.v1 - r.v0) * (j + 0.5)) / n)) out += a; }
  return out <= PAST * all;
}
function straightened(ring: XZ[]): XZ[] | null {
  const n = ring.length, walls: { u: boolean; at: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], du = Math.abs(b[0] - a[0]), dv = Math.abs(b[1] - a[1]), u = du > dv;
    if (Math.min(du, dv) > Math.max(SNAP, ASKEW * Math.max(du, dv))) { if (Math.hypot(du, dv) > STEP) return null; continue; }
    walls.push({ u, at: u ? (a[1] + b[1]) / 2 : (a[0] + b[0]) / 2 });
    // (a slanting piece, or none, between two that run the same way: a step half way along it)
    let j = (i + 1) % n;
    for (let k = 0; k < n; k++, j = (j + 1) % n) { const p = ring[j], q = ring[(j + 1) % n], eu = Math.abs(q[0] - p[0]), ev = Math.abs(q[1] - p[1]); if (Math.min(eu, ev) <= Math.max(SNAP, ASKEW * Math.max(eu, ev))) { if (eu > ev === u) { const c = ring[(i + 1) % n]; walls.push({ u: !u, at: u ? (c[0] + p[0]) / 2 : (c[1] + p[1]) / 2 }); } break; } }
  }
  if (walls.length < 4) return null;
  return walls.map((w, i): XZ => { const next = walls[(i + 1) % walls.length]; return w.u ? [next.at, w.at] : [w.at, next.at]; });
}

/** A right-angled outline as a grid: its lines, and which fields between them are inside; null if it isn't right-angled. `odd`: one that is not quite. */
function gridOf(outline: XZ[], odd = false): { us: number[]; vs: number[]; free: boolean[][] } | null {
  const ring = odd ? straightened(outline) : squared(outline);
  if (!ring) return null;
  const us = lines(ring.map((p) => p[0])), vs = lines(ring.map((p) => p[1]));
  if (us.length < 2 || vs.length < 2 || us.length > (odd ? 24 : 9) || vs.length > (odd ? 24 : 9)) return null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const du = Math.abs(b[0] - a[0]), dv = Math.abs(b[1] - a[1]);
    if (Math.min(du, dv) > Math.max(SNAP, 0.05 * Math.max(du, dv))) return null;
  }
  const nu = us.length - 1, nv = vs.length - 1;
  const free = Array.from({ length: nu }, (_, i) =>
    Array.from({ length: nv }, (_, j) => inRing(ring, (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)));
  return { us, vs, free };
}

/** The rectangles of free fields: from every corner on, for every width, the deepest there; each with its fields [i0, i1, j0, j1]. */
function* rectsIn({ us, vs, free }: { us: number[]; vs: number[]; free: boolean[][] }): Generator<{ r: Rect; at: [number, number, number, number] }> {
  const nu = us.length - 1, nv = vs.length - 1;
  for (let i0 = 0; i0 < nu; i0++) for (let j0 = 0; j0 < nv; j0++) {
    let jEnd = nv;
    for (let i1 = i0; i1 < nu; i1++) {
      let j = j0;
      while (j < jEnd && free[i1][j]) j++;
      jEnd = j;
      if (jEnd === j0) break;
      yield { r: { u0: us[i0], u1: us[i1 + 1], v0: vs[j0], v1: vs[jEnd] }, at: [i0, i1, j0, jEnd - 1] };
    }
  }
}

/** The rectangles in a right-angled outline that lie in no larger one, the largest first: each a way to choose its main part. */
export function mainRects(ring: XZ[]): Rect[] {
  const g = gridOf(ring), all = g ? [...rectsIn(g)].map((q) => q.r) : [];
  return all.filter((r) => !all.some((q) => q !== r && areaOf(q) > areaOf(r) + 1e-6 && q.u0 <= r.u0 && q.u1 >= r.u1 && q.v0 <= r.v0 && q.v1 >= r.v1)).sort((a, b) => areaOf(b) - areaOf(a));
}

/** Cuts a right-angled outline into rectangles, the largest first (or `body`, from end to end, where there is one, or the one whose
 *  middle is nearest `main`, where the laser saw the main roof); null if it isn't right-angled. */
export function cutRects(ring: XZ[], body?: { v0: number; v1: number }, main?: XZ, odd = false): Rect[] | null {
  const g = gridOf(ring, odd);
  if (!g) return null;
  const { us, vs, free } = g, nu = us.length - 1;
  const out: Rect[] = [];
  if (body) {
    const js = free[0].flatMap((_, j) => { const v = (vs[j] + vs[j + 1]) / 2; return v > body.v0 && v < body.v1 ? [j] : []; });
    if (!js.length) return null;
    for (const f of free) for (const j of js) f[j] = false;
    out.push({ u0: us[0], u1: us[nu], v0: vs[js[0]], v1: vs[js[js.length - 1] + 1] });
  }
  const off = (r: Rect) => Math.hypot((r.u0 + r.u1) / 2 - main![0], (r.v0 + r.v1) / 2 - main![1]);
  let first = main && !body ? mainRects(ring).reduce<Rect | null>((a, r) => (a && off(a) <= off(r) ? a : r), null) : null;
  for (;;) {
    let best: Rect | null = null, at = [0, 0, 0, 0];
    for (const q of rectsIn(g)) {
      if (first ? q.r.u0 === first.u0 && q.r.u1 === first.u1 && q.r.v0 === first.v0 && q.r.v1 === first.v1 : !best || areaOf(q.r) > areaOf(best) + 1e-6) { best = q.r; at = q.at; }
    }
    first = null;
    if (!best) return out;
    for (let i = at[0]; i <= at[1]; i++) for (let j = at[2]; j <= at[3]; j++) free[i][j] = false;
    out.push(best);
  }
}

/** The way out of a house at that end of it, as seen from the street: along the outline's own walls, which the front's bearing, read by eye,
 *  is a degree or two off (the gable over a low end stands along them). */
export function endWay(b: Pick<GenBuilding, 'front' | 'obb'>, side: FlatEnd['side']): XZ {
  const { nx, nz } = towards(b.front ?? 0, { nx: Math.cos(b.obb.angle), nz: Math.sin(b.obb.angle) });
  return side === 'right' ? [nz, -nx] : side === 'left' ? [-nz, nx] : side === 'front' ? [nx, nz] : [-nx, -nz];
}
/** Its flat-roofed ends. */
export const flatEnds = ({ flatEnd: e }: Pick<GenBuilding, 'flatEnd'>): readonly FlatEnd[] => (!e ? [] : 'side' in e ? [e] : e);

/** The house without its flat-roofed end (looks.ts): the outline cut off there, and the box round what is left. */
function withoutEnd<B extends Pick<GenBuilding, 'footprint' | 'rect' | 'obb' | 'front'>>(b: B, end: FlatEnd): B {
  const [rx, rz] = endWay(b, end.side);
  const at = b.footprint.map(([x, z]) => x * rx + z * rz), most = Math.max(...at) - end.w;
  const footprint = b.footprint.map(([x, z], i): XZ => { const over = Math.max(0, at[i] - most); return [x - rx * over, z - rz * over]; });
  const c = Math.cos(b.obb.angle), s = Math.sin(b.obb.angle), us = footprint.map(([x, z]) => x * c + z * s), vs = footprint.map(([x, z]) => -x * s + z * c);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
  let area = 0;
  for (let i = 0, j = footprint.length - 1; i < footprint.length; j = i++) area += footprint[j][0] * footprint[i][1] - footprint[i][0] * footprint[j][1];
  return { ...b, footprint, flatEnd: undefined, rect: Math.abs(area) / 2 / ((u1 - u0) * (v1 - v0)), obb: { ...b.obb, cx: mu * c - mv * s, cz: mu * s + mv * c, len: u1 - u0, wid: v1 - v0 } };
}

/** Where world (x, z) is in a roof's own frame: along its ridge, and out from under it. */
export const inPart = (p: Pick<RoofPart, 'cx' | 'cz' | 'angle'>, x: number, z: number): XZ => {
  const c = Math.cos(p.angle), s = Math.sin(p.angle);
  return [(x - p.cx) * c + (z - p.cz) * s, -(x - p.cx) * s + (z - p.cz) * c];
};
/** How high over the walls' top the gable roofs `parts` are over world (x, z): 0 where none of them is. */
export function roofUp(parts: readonly RoofPart[], x: number, z: number): number {
  let up = 0;
  for (const p of parts) { const [u, v] = inPart(p, x, z); if (u > p.u0 && u < p.u1) up = Math.max(up, p.h * (1 - Math.abs(v) / p.W)); }
  return up;
}

const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

/** How far (m) a home's roof goes out over its walls, and a garage's or shed's; its slope goes on down there, so the gutter hangs under the walls' top. */
export const OVER_HOME = 0.4, OVER_SMALL = 0.22;

/**
 * The gable roofs over a building, the main one first; null when its outline is too odd for them.
 * All share the main roof's slope.
 */
export function roofParts(b: Pick<GenBuilding, 'footprint' | 'rect' | 'obb' | 'roof' | 'ridgeSeen'> & Partial<Pick<GenBuilding, 'heightSource' | 'rowBody' | 'flatEnd' | 'front'>>): RoofPart[] | null {
  const { cx, cz, angle, len, wid } = b.obb;
  const whole: RoofPart = { cx, cz, angle, u0: -len / 2, u1: len / 2, W: wid / 2, h: b.roof.height, open: [true, true] };
  if (!(b.roof.height > 0)) return null;
  if (flatEnds(b).length) return roofParts(flatEnds(b).reduce(withoutEnd, b));
  const c = Math.cos(angle), s = Math.sin(angle), body = b.rowBody;
  // a home cut out of a row (split-rows.ts): its main roof lies over the row's own body and goes on over the next home
  if (body) {
    const mid = (body.v0 + body.v1) / 2;
    Object.assign(whole, { cx: cx - mid * s, cz: cz + mid * c, W: (body.v1 - body.v0) / 2, open: [!body.on[0], !body.on[1]] });
  }
  if (b.rect >= 0.96) return [whole];
  const local = ([x, z]: XZ): XZ => [(x - cx) * c + (z - cz) * s, -(x - cx) * s + (z - cz) * c];
  const ring = b.footprint.map(local), main = b.roof.main && local(b.roof.main), square = cutRects(ring, body, main);
  if (!square && (b.rect >= 0.72 || body)) return [whole];
  // (a mansard roof goes round its house, however odd that is)
  const rects = square ?? (b.roof.shape === 'mansard' ? null : cutRects(ring, body, main, true));
  if (!rects || !square && !within(ring, rects)) return null;

  const slope = b.roof.height / (wid / 2);
  type Placed = { r: Rect; alongU: boolean; W: number; h: number };
  const placed: Placed[] = [];
  const out: RoofPart[] = [];
  const add = (r: Rect, alongU: boolean, h: number, open: [boolean, boolean], ext: [number, number], bare = false) => {
    const mu = (r.u0 + r.u1) / 2, mv = (r.v0 + r.v1) / 2;
    const half = alongU ? (r.u1 - r.u0) / 2 : (r.v1 - r.v0) / 2, W = alongU ? (r.v1 - r.v0) / 2 : (r.u1 - r.u0) / 2;
    placed.push({ r, alongU, W, h });
    out.push({
      cx: cx + mu * c - mv * s, cz: cz + mu * s + mv * c, angle: alongU ? angle : angle + Math.PI / 2,
      u0: -half - ext[0], u1: half + ext[1], W, h, open, ...(bare && { bare: [!open[0], !open[1]] as [boolean, boolean] }),
    });
  };
  const first = rects[0], lenU = first.u1 - first.u0, lenV = first.v1 - first.v0;
  // a ridge as seen (looks.ts) or measured runs along the obb's u, which was turned to it
  const known = b.ridgeSeen || b.heightSource === 'laser';
  const alongU = known ? true : lenU >= lenV, mainW = (alongU ? lenV : lenU) / 2;
  add(first, alongU, known ? b.roof.height : Math.min(b.roof.height, slope * mainW * 1.15), [true, true], [0, 0]);
  if (body) out[0] = whole;
  const k = out[0].h / out[0].W;
  // (a notch, or a home a little deeper than its row: the flat ceiling covers it)
  const waits = rects.slice(1).filter((r) => Math.min(r.u1 - r.u0, r.v1 - r.v0) >= (body ? 2 : 1.2));
  const late = new Set<Rect>();
  for (let put = 0; waits.length; put++) {
    const r = waits.shift()!;
    // the roof it stands against: the one it shares the longest wall with
    let best: { p: Placed; side: 'u0' | 'u1' | 'v0' | 'v1'; o: number } | null = null;
    for (const p of placed) {
      const near = (a: number, z: number) => Math.abs(a - z) < 1e-6;
      const ov = overlap(r.v0, r.v1, p.r.v0, p.r.v1), ou = overlap(r.u0, r.u1, p.r.u0, p.r.u1);
      const sides = [['u0', near(r.u0, p.r.u1), ov], ['u1', near(r.u1, p.r.u0), ov], ['v0', near(r.v0, p.r.v1), ou], ['v1', near(r.v1, p.r.v0), ou]] as const;
      for (const [side, on, o] of sides) if (on && o > 0.5 && (!best || o > best.o)) best = { p, side, o };
    }
    if (!best) {
      // a large part of a stepped house may hang on a smaller one: it waits until that has its roof
      if (put <= waits.length) { waits.push(r); late.add(r); continue; }
      if (body) return [whole];
      // (with only a notch, under the flat ceiling, between it and the rest: a roof of its own all the same)
      late.add(r);
    }
    put = -1;
    // (and is then no wing of it: a gable roof of its own, which the smaller one runs into)
    if (!best || late.has(r)) {
      const long = r.u1 - r.u0 >= r.v1 - r.v0;
      add(r, long, Math.min(k * (long ? r.v1 - r.v0 : r.u1 - r.u0) / 2, out[0].h), [true, true], [0, 0]);
      continue;
    }
    const alongU = best.side[0] === 'u', lowEnd = best.side[1] === '0';
    const W = (alongU ? r.v1 - r.v0 : r.u1 - r.u0) / 2, p = best.p;
    const h = Math.min(k * W, p.h * 0.94);
    // against a long side the ridge runs on until it meets the other roof's slope
    const ext = alongU === p.alongU ? 0.02 : (h / p.h) * p.W;
    const [r0, r1, q0, q1] = alongU ? [r.v0, r.v1, p.r.v0, p.r.v1] : [r.u0, r.u1, p.r.u0, p.r.u1];
    add(r, alongU, h, lowEnd ? [false, true] : [true, false], lowEnd ? [ext, 0] : [0, ext], alongU === p.alongU && (r0 < q0 - 0.1 || r1 > q1 + 0.1));
  }
  return out;
}
