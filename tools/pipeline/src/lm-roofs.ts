// How high a building's walls are, and its roof's shape, height and ridge, from the points of Lantmäteriet's laser
// data over it (build-lm-roofs.ts reads them). A roof is found by trying: over the outline's largest rectangle (or another that
// fits clearly better: an L can be cut two ways) a flat, a
// gabled or a hipped roof of every slope, along or across, and the one that lies nearest the points is taken, if it lies
// near enough. Pure, tested. In the repository goes only what is made here: a few numbers a building.
import { cutRects, mainRects, roofParts, roofUp } from '../../../packages/town-kit/src/wings.ts';
import { inRing } from '../../../packages/protocol/src/ring.ts';
import { edgeDist } from '../../../packages/protocol/src/segment.ts';
import type { GenBuilding } from './buildings.ts';
import type { XZ } from './osm.ts';

/** A point of the laser's: world x and z, height above the sea, whether it hit the ground. */
export type Hit = { x: number; z: number; y: number; ground: boolean };
/** A building's roof as measured: the walls' top above the sea, the roof's height over it, its shape, whether the ridge runs
 *  across the outline's long side, and the middle of the part it lies over, where that isn't the outline's largest
 *  rectangle. `about`: no roof lies near most of the points, this is the likeliest (likeliestRoof). */
export type Roof = { id: string; top: number; roof: number; shape: 'flat' | 'gabled' | 'hipped'; across?: true; main?: XZ; about?: true };

const median = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]!;
/** Points lower than this over the ground are hedges and cars. */
const LOW = 1.7;
/** Points within so much of each other in height lie on the same roof (tiles, ridge caps and the laser's own spread). */
const NEAR = 0.45;
/** How far a pitched roof reaches past its walls, and how thick it is over them. */
const EAVES = 0.35, TILES = 0.1;
/** Nothing in town but the towers is higher, and those are made by hand. */
const HIGH = 32;

/** So many points say it all: every nth of more. */
const ENOUGH = 300;
const some = <T>(v: T[]): T[] => { const n = Math.ceil(v.length / ENOUGH); return n > 1 ? v.filter((_, i) => i % n === 0) : v; };

const over = (b: GenBuilding, hits: readonly Hit[]) => {
  const R = Math.hypot(b.obb.len, b.obb.wid) / 2 + 6, near = hits.filter((h) => Math.hypot(h.x - b.obb.cx, h.z - b.obb.cz) < R);
  const low = some(near.filter((h) => h.ground)).filter((h) => !inRing(b.footprint, h.x, h.z) && edgeDist(b.footprint, h.x, h.z) < 6).map((h) => h.y);
  if (low.length < 5) return null;
  const g = median(low);
  return { g, up: near.filter((h) => !h.ground && h.y > g + LOW && h.y < g + HIGH) };
};

/**
 * How far off the outline is drawn: OpenStreetMap's come from pictures taken at a slant, and lie metres
 * beside the roofs. The step (half metres, at most `most`) with the most of the points in it and the fewest just outside.
 */
export function shiftOf(b: GenBuilding, hits: readonly Hit[], around: XZ = [0, 0], most = 4): XZ | null {
  const o = over(b, hits);
  if (!o || o.up.length < 30) return null;
  const up = some(o.up);
  let best = -Infinity, at: XZ = around;
  const look = (dx: number, dz: number) => {
    const sx = around[0] + dx, sz = around[1] + dz;
    let n = -0.004 * up.length * Math.hypot(dx, dz);
    for (const h of up) {
      const x = h.x - sx, z = h.z - sz;
      if (inRing(b.footprint, x, z)) n++;
      else if (edgeDist(b.footprint, x, z) < 1.5) n -= 0.7;
    }
    if (n > best) { best = n; at = [sx, sz]; }
  };
  // every metre, then the half metres round the best
  for (let dx = -Math.floor(most); dx <= most; dx++) for (let dz = -Math.floor(most); dz <= most; dz++) look(dx, dz);
  const [mx, mz] = [at[0] - around[0], at[1] - around[1]];
  for (const dx of [-0.5, 0, 0.5]) for (const dz of [-0.5, 0, 0.5]) if (dx || dz) look(mx + dx, mz + dz);
  return at;
}

const SLOPES = [5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35, 38, 41, 44, 47, 50, 53, 56], OFF = [-1.2, -0.6, 0, 0.6, 1.2];
const slope = (deg: number) => Math.tan((deg * Math.PI) / 180);

type Rect = { u0: number; u1: number; v0: number; v1: number };
/** An L can be cut two ways. Its other parts are asked only when at least so large beside the largest; one is taken for the main one
 *  when so many more of a hundred of its points lie on its roof (within TIGHT), and a tenth more of them in all: a small part alone always fits well.
 *  And as many more of all the house's on its roofs as they are then drawn: a low wing may fit well, and the house be wrong for it.
 *  Nor may more than ABOVE of them lie half a metre over its ridge: the main roof is the highest, a low wing never. */
const OTHER = 0.6, CLEARLY = 0.1, TIGHT = 0.15, ABOVE = 0.05;
/** So many of the points must lie on a roof (0..1): the rest are wings, chimneys and branches. */
const MOST = 0.5;

/** The roof over `b`, whose points lie `shift` beside its outline; null when they don't say. `onlyLargest`: over the outline's largest part whatever they say. */
export function measureRoof(b: GenBuilding, hits: readonly Hit[], shift: XZ = [0, 0], onlyLargest = false): Roof | null {
  const o = over(b, hits);
  if (!o) return null;
  const { cx, cz, angle, len, wid } = b.obb, c = Math.cos(angle), s = Math.sin(angle);
  const ring = b.footprint.map(([x, z]) => [(x - cx) * c + (z - cz) * s, -(x - cx) * s + (z - cz) * c] as XZ);
  const largest = cutRects(ring)?.[0], first = roofOver(b, o, shift, largest ?? { u0: -len / 2, u1: len / 2, v0: -wid / 2, v1: wid / 2 });
  if (!largest || onlyLargest || first?.roof.shape === 'flat') return first?.roof ?? null;
  const area = (r: Rect) => (r.u1 - r.u0) * (r.v1 - r.v0), same = (r: Rect) => (['u0', 'u1', 'v0', 'v1'] as const).every((k) => r[k] === largest[k]);
  let best = first;
  // (with nothing over the largest part, another has to be better than the house as it was drawn unmeasured, and good as well: most of the points of
  // the whole house on its roofs, as is asked of any measured one's over its main part)
  const before = asDrawn(b, o.up, shift, first ? withRoof(b, first.roof) : b).on;
  for (const r of mainRects(ring)) {
    if (same(r) || area(r) < OTHER * area(largest)) continue;
    const q = roofOver(b, o, shift, r);
    if (!q || q.roof.shape === 'flat' || first && (q.on / q.of < first.on / first.of + CLEARLY || q.on < first.on * 1.1) || best && best !== first && q.on <= best.on) continue;
    const mu = (r.u0 + r.u1) / 2, mv = (r.v0 + r.v1) / 2, r1 = (v: number) => Math.round(v * 10) / 10;
    const roof: Roof = { ...q.roof, main: [r1(cx + mu * c - mv * s), r1(cz + mu * s + mv * c)] };
    const now = asDrawn(b, o.up, shift, withRoof(b, roof));
    if (now.above <= ABOVE && now.on >= before + CLEARLY && (first || now.near >= MOST)) best = { ...q, roof };
  }
  return best?.roof ?? null;
}

/** Points farther off a roof than this (m) say no more of it: chimneys, branches, a part it doesn't have. */
const FAR = 1.5;
/** The likeliest roof has to lie so much (m) nearer the points than the house as it is drawn without; so near them; with so many of them on it (within half of NEAR of it on
 *  either side); and with no more than so many half a metre over its ridge, which is a tree. */
const NEARER = 0.15, ENOUGH_NEAR = 0.75, ON = 0.3, TREE = 0.12;
/** And its ridge stands no more than so much (m) over the highest of them but one in a hundred. */
const OVER = 0.5;

/**
 * Where no roof lies near most of the points (measureRoof says null: a house of many parts, large dormers, a branch over it): the one of all those the game
 * can draw, wings and all, that lies nearest them on the whole. Its height is then right within some decimetres, its shape a likeness. Null when
 * the points are few, when a tree stands over the house, or when what is drawn without lies as near.
 */
export function likeliestRoof(b: GenBuilding, hits: readonly Hit[], [dx, dz]: XZ = [0, 0]): Roof | null {
  const o = over(b, hits);
  if (!o) return null;
  const all = o.up.map((h) => ({ x: h.x - dx, z: h.z - dz, y: h.y })).filter((h) => inRing(b.footprint, h.x, h.z) && edgeDist(b.footprint, h.x, h.z) > 0.4);
  if (all.length < 40 || all.length < 0.45 * b.area) return null;
  const n = Math.ceil(all.length / 500), pts = all.filter((_, i) => i % n === 0), q = new Float64Array(pts.length);
  /** Where a roof of parts lies nearest the points: its walls' top, how far off they lie, the share on it and that over it. */
  const lay = (d: GenBuilding, top?: number) => {
    const parts = roofParts(d) ?? [], ups = pts.map((p) => roofUp(parts, p.x, p.z));
    if (top === undefined) {
      pts.forEach((p, i) => { q[i] = p.y - ups[i]!; });
      q.sort();
      let most = 0, from = 0;
      for (let i = 0, j = 0; j < q.length; j++) { while (q[j]! - q[i]! > NEAR) i++; if (j - i + 1 > most) { most = j - i + 1; from = i; } }
      top = q[from + (most >> 1)]!;
    }
    let off = 0, on = 0, above = 0;
    pts.forEach((p, i) => { const e = Math.abs(p.y - top! - ups[i]!); off += Math.min(e, FAR); if (e < NEAR / 2) on++; if (p.y > top! + d.roof.height + 0.5) above++; });
    return { top, off: off / pts.length, on: on / pts.length, above: above / pts.length };
  };
  const r1 = (v: number) => Math.round(v * 10) / 10, now = lay(b, b.base + b.height);
  const { cx, cz, angle } = b.obb, c = Math.cos(angle), s = Math.sin(angle);
  const ring = b.footprint.map(([x, z]) => [(x - cx) * c + (z - cz) * s, -(x - cx) * s + (z - cz) * c] as XZ), rects = b.rect < 0.96 ? mainRects(ring) : [];
  const area = (r: Rect) => (r.u1 - r.u0) * (r.v1 - r.v0), mains = rects.filter((r) => area(r) >= OTHER * area(rects[0]!));
  type Try = { roof: Roof; off: number; on: number; above: number };
  const flat = lay({ ...b, roof: { shape: 'flat', height: 0 } });
  let best: Try = { ...flat, roof: { id: b.id, top: r1(flat.top), roof: 0, shape: 'flat' } };
  for (const m of mains.length ? mains : [null]) for (const across of [false, true]) {
    const main: XZ | undefined = m && m !== mains[0] ? [r1(cx + ((m.u0 + m.u1) / 2) * c - ((m.v0 + m.v1) / 2) * s), r1(cz + ((m.u0 + m.u1) / 2) * s + ((m.v0 + m.v1) / 2) * c)] : undefined;
    const as = (h: number): GenBuilding => withRoof({ ...b, heightSource: 'default' }, { id: b.id, top: b.base + 3, roof: h, shape: 'gabled', ...(across && { across: true as const }), ...(main && { main }) });
    const W = roofParts(as(1))?.[0]?.W;
    if (!W) continue;
    for (const d of SLOPES) {
      const k = slope(d);
      if (k * W > 9) break;
      const f = lay(as(k * W));
      // (a roof has to say more than a flat one does)
      if (f.off < best.off - (best.roof.shape === 'flat' ? 0.05 : 0)) best = { ...f, roof: { id: b.id, top: r1(f.top + k * EAVES - TILES), roof: r1(k * (W - EAVES)), shape: 'gabled', ...(across && { across: true as const }), ...(main && { main }) } };
    }
  }
  if (best.off > now.off - NEARER || best.off > ENOUGH_NEAR || best.on < ON || best.above > TREE || best.roof.top - o.g < 1.7) return null;
  const high = pts.map((p) => p.y).sort((p, r) => p - r)[Math.floor(pts.length * 0.99)]!;
  if (best.roof.top + best.roof.roof > high + OVER) return null;
  return { ...best.roof, about: true };
}

/** Of the points over the whole house: how many lie on its roofs as `d` has them drawn (within TIGHT, and as near as a measured roof's), and how many over its ridge (0..1). */
function asDrawn(b: GenBuilding, up: readonly Hit[], [dx, dz]: XZ, d: GenBuilding): { on: number; near: number; above: number } {
  const parts = roofParts(d) ?? [], top = d.base + d.height;
  const mine = up.map((h) => [h.x - dx, h.z - dz, h.y] as const).filter(([x, z]) => inRing(b.footprint, x, z) && edgeDist(b.footprint, x, z) > 0.3);
  const share = (of: (q: readonly [number, number, number]) => boolean) => mine.filter(of).length / (mine.length || 1);
  const within = (m: number) => share(([x, z, y]) => Math.abs(y - top - roofUp(parts, x, z)) < m);
  return { on: within(TIGHT), near: within(NEAR / 2), above: share(([, , y]) => y > top + d.roof.height + 0.5) };
}

/** The roof the points over one rectangle of `b` make, and how many `of` them lie `on` it (within TIGHT). */
function roofOver(b: GenBuilding, o: NonNullable<ReturnType<typeof over>>, shift: XZ, main: Rect): { roof: Roof; on: number; of: number } | null {
  const { cx, cz, angle } = b.obb, c = Math.cos(angle), s = Math.sin(angle);
  const mu = (main.u0 + main.u1) / 2, mv = (main.v0 + main.v1) / 2, U = (main.u1 - main.u0) / 2, V = (main.v1 - main.v0) / 2;
  const on: { u: number; v: number; y: number }[] = [];
  for (const h of o.up) {
    const x = h.x - shift[0] - cx, z = h.z - shift[1] - cz, u = x * c + z * s - mu, v = -x * s + z * c - mv;
    if (Math.abs(u) < U - 0.3 && Math.abs(v) < V - 0.3 && inRing(b.footprint, h.x - shift[0], h.z - shift[1])) on.push({ u, v, y: h.y });
  }
  // a black roof gives few points back, and those are of what stands beside it: there have to be some all over
  const spread = on.length / (4 * U * V), nu = Math.max(1, Math.round(U)), nv = Math.max(1, Math.round(V));
  const cells = new Set(on.map((p) => Math.floor(((p.u + U) / (2 * U)) * nu) * 1000 + Math.floor(((p.v + V) / (2 * V)) * nv)));
  if (on.length < 20 || spread < 0.45 || cells.size < 0.6 * nu * nv) return null;
  const pts = some(on), q = new Float64Array(pts.length);
  type Fit = { share: number; ridge: number; k: number; across: boolean; shape: Roof['shape']; off?: number };
  // the ridge height at which most of the points lie on the roof, and how many of them do
  const fit = (below: (u: number, v: number) => number): { share: number; ridge: number } => {
    pts.forEach((p, i) => { q[i] = p.y + below(p.u, p.v); });
    q.sort();
    let most = 0, from = 0;
    for (let i = 0, j = 0; j < q.length; j++) { while (q[j]! - q[i]! > NEAR) i++; if (j - i + 1 > most) { most = j - i + 1; from = i; } }
    // of two that hold as many, the one they lie closer to
    const ridge = q[from + (most >> 1)]!;
    let off = 0;
    for (let i = from; i < from + most; i++) off += Math.abs(q[i]! - ridge);
    return { share: most / q.length - (0.5 * off) / most, ridge };
  };
  let best: Fit = { ...fit(() => 0), k: 0, across: false, shape: 'flat' };
  /** A more complicated roof has to say so much more. */
  const MORE = 0.05;
  const gabled = (k: number, across: boolean) => {
    if (k * (across ? U : V) > 9) return null;
    let g: Fit | null = null;
    for (const off of OFF) {
      const f = fit((u, v) => k * Math.abs((across ? u : v) - off));
      if (!g || f.share > g.share) g = { ...f, k, across, shape: 'gabled', off };
    }
    return g;
  };
  let g: Fit | null = null;
  for (const across of [false, true]) for (const d of SLOPES) { const f = gabled(slope(d), across); if (f && (!g || f.share > g.share)) g = f; }
  if (g) {
    const d = (Math.atan(g.k) * 180) / Math.PI, side = g.across;
    for (const e of [-2, -1, 1, 2]) { const f = d + e > 3 ? gabled(slope(d + e), side) : null; if (f && f.share > g.share) g = f; }
    if (g.share > best.share + MORE) best = g;
    const W = side ? U : V, L = side ? V : U;
    if (L >= W) for (const e of [-4, -2, 0, 2, 4]) {
      const k = slope(Math.max(4, d + e)), f = fit((u, v) => k * Math.max(Math.abs(side ? u : v), Math.abs(side ? v : u) - (L - W)));
      if (f.share > best.share + MORE) best = { ...f, k, across: side, shape: 'hipped' };
    }
  }
  if (best.share < MOST || best.shape === 'flat' && spread < 0.9) return null;
  // an outline seen from above is the roof's: the walls stand in under its eaves
  const W = (best.across ? U : V) - EAVES, r1 = (v: number) => Math.round(v * 10) / 10;
  const roof = best.shape === 'flat' ? 0 : r1(best.k * W), top = r1(best.ridge - best.k * W - (best.shape === 'flat' ? 0 : TILES));
  if (top - o.g < 1.7) return null; // eaves by the ground: something else grows over it
  const down = (p: { u: number; v: number }) => {
    const [a, l] = best.across ? [p.u, p.v] : [p.v, p.u], [w, long] = best.across ? [U, V] : [V, U], side = Math.abs(a - (best.off ?? 0));
    return best.k * (best.shape === 'hipped' ? Math.max(side, Math.abs(l) - (long - w)) : side);
  };
  return {
    roof: { id: b.id, top, roof, shape: best.shape, ...(best.across && best.shape !== 'flat' ? { across: true as const } : {}) },
    on: on.filter((p) => Math.abs(p.y + down(p) - best.ridge) < TIGHT).length, of: on.length,
  };
}

const r2 = (v: number) => Math.round(v * 100) / 100;
/** A storey, floor to floor, by what the building is. */
const storey = (kind: string) => (/industrial|warehouse|retail|supermarket|sports_hall|church/.test(kind) ? 4 : 3);

/** The building with its measured roof on (what a map tag says of its height stays; so do its storeys). */
export function withRoof(b: GenBuilding, r: Roof | undefined): GenBuilding {
  if (!r || b.heightSource === 'osm' || b.heightSource === 'laser') return b;
  // the floor stays at the highest ground by the walls: lower, and the ground shows over it (pnpm audit:town, 'sunk')
  const least = b.area >= 70 ? 2.6 : 2.2, height = r2(Math.max(least, r.top - b.base)), o = b.obb;
  const obb = r.across ? { ...o, angle: Math.round(((o.angle + Math.PI / 2) % Math.PI) * 1e4) / 1e4, len: o.wid, wid: o.len } : o;
  return {
    ...b, height, heightSource: 'laser', obb,
    levels: b.heightSource === 'levels' ? b.levels : Math.max(1, Math.round((height - 0.4) / storey(b.kind))),
    roof: r.shape === 'flat' ? { shape: 'flat', height: 0 } : { shape: r.shape, height: r.roof, ridge: obb.angle, ...(r.main && { main: r.main }) },
  };
}

/** A building as it was before its roof `r` was put on, to be measured anew: its box turned back, its storeys the map's where they aren't the height's. */
export function withoutRoof(b: GenBuilding, r: Roof): GenBuilding {
  const o = b.obb, guess = Math.max(1, Math.round((b.height - 0.4) / storey(b.kind)));
  const obb = r.across ? { ...o, angle: Math.round(((o.angle + Math.PI / 2) % Math.PI) * 1e4) / 1e4, len: o.wid, wid: o.len } : o;
  return { ...b, obb, heightSource: b.levels === guess ? 'default' : 'levels' };
}
