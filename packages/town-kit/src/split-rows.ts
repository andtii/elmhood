// One outline on the map that in life is several homes (a row of terraced houses, a semi-detached
// one): cut across into its homes as a tile's data is loaded, before refineBuildings, which gives
// houses in a row one look, one roof line and a door each. By itself only where the outline shows it:
// steps or teeth along it that come back at an even distance, or where the map tells by what stands
// round it (homes-counted.ts, tools/scripts/countHomes.ts). Everywhere else a line in the tile's
// looks.ts says how many there are (`homes`; 1: it is one). Together the homes have the outline's own
// ground, so whatever reads the outline (walks, cars, the server) still fits. Pure, tested.
import { r2 } from '../../protocol/src/num.ts';
import { HOMES_COUNTED, ROW_SHEDS } from './homes-counted.ts';
import { applyLooks } from './tile-looks.ts';
import type { GenBuilding, XZ } from './types.ts';

/** How wide a home in a row is, wall to wall along it (m). */
const HOME = { min: 6, max: 17 };
/** A home's ground (m²): a row of larger or smaller parts is something else (an office, garages). */
const GROUND = { min: 50, max: 240 };
/** A row is at least this long (m), and this many times as long as deep: else it is a house with wings. */
const LONG = 28, SLIM = 2.4;
/** Walls higher than this (m) are a block of flats'. */
const HIGH = 7;
/** How much a home may differ from the usual one along the row, and from step to step. */
const UNEVEN = 0.4, STEPS_UNEVEN = 0.2;
/** Rows this near each other (m, middle to middle) are one group of houses. */
const GROUP = 120;
/** Homes have one roof while what they have in common is this much of a home's depth. */
const SHARED = 0.8;
/** What a row can be on the map; a shop, a school or a block of flats keeps its outline. */
const MAYBE = new Set(['yes', 'terrace', 'house', 'detached', 'semidetached_house', 'residential']);

/** A line across the row: its place along it, and the way it runs (a step's own wall, else straight across). */
type Cut = { p: XZ; d: XZ; u: number };
export type Axis = { ux: number; uz: number; from: number; len: number };

const area = (r: readonly XZ[]) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j]![0] * r[i]![1] - r[i]![0] * r[j]![1]; return a / 2; };

/** The way the row runs: along its walls (its oriented box lies askew when each home is a step past the last). */
export function axisOf(ring: readonly XZ[]): Axis {
  // the walls' common direction, a quarter turn being the same
  let c = 0, s = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!, dx = b[0] - a[0], dz = b[1] - a[1], t = 4 * Math.atan2(dz, dx), L = Math.hypot(dx, dz);
    c += Math.cos(t) * L; s += Math.sin(t) * L;
  });
  const along = (t: number): Axis => {
    const ux = Math.cos(t), uz = Math.sin(t), on = ring.map(([x, z]) => x * ux + z * uz), from = Math.min(...on);
    return { ux, uz, from, len: Math.max(...on) - from };
  };
  const t = Math.atan2(s, c) / 4, a = along(t), b = along(t + Math.PI / 2);
  return a.len >= b.len ? a : b;
}

const straight = (ax: Axis, u: number): Cut => ({ p: [ax.ux * (ax.from + u), ax.uz * (ax.from + u)], d: [-ax.uz, ax.ux], u });

type Step = Cut & { /** the way the outline goes there: out or in, seen from one end */ up: boolean; /** which long side it is in */ far: boolean };

/** The walls across the row that are steps in its long sides, from one end to the other. */
function stepsOf(ring: readonly XZ[], ax: Axis): Step[] {
  const turn = Math.sign(area(ring)), out: Step[] = [];
  const v = ([x, z]: XZ) => -x * ax.uz + z * ax.ux;
  ring.forEach((a, i) => {
    const n = ring.length, b = ring[(i + 1) % n]!, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), across = v(b) - v(a);
    if (Math.abs(across) < 0.6 || Math.abs(across) < 0.94 * L) return;
    const u = ((a[0] + b[0]) / 2) * ax.ux + ((a[1] + b[1]) / 2) * ax.uz - ax.from;
    if (u < HOME.min / 2 || u > ax.len - HOME.min / 2) return;
    // the long side it is in runs on past it the same way: one way along the one side, back along the other
    const next = ring[(i + 2) % n]!, on = (next[0] - b[0]) * ax.ux + (next[1] - b[1]) * ax.uz;
    out.push({ p: a, d: [dx / L, dz / L], u, up: across * turn > 0, far: on * turn < 0 });
  });
  return out.sort((p, q) => p.u - q.u);
}

/** The steps that may be the walls between homes: those the outline takes on both long sides at once, each home being a
 *  step past the last; else all that go one way (a tooth begins, or ends, at every home). */
function kindsOf(steps: Step[]): Cut[][] {
  const through = steps.filter((s) => !s.far && steps.some((o) => o.far && o.up !== s.up && Math.abs(o.u - s.u) < 1.6));
  return [through, steps.filter((s) => s.up), steps.filter((s) => !s.up)];
}

const median = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1]!;

/** The cuts between the homes where the steps show them, a home's width apart from end to end; null where they don't come evenly. */
function evenCuts(ring: readonly XZ[], ax: Axis): Cut[] | null {
  const all = stepsOf(ring, ax), sure = chain(kindsOf(all), ax);
  if (sure) return sure;
  // a tooth turned the other way here and there: only in a long row, where that many can't fall evenly by chance
  const any = chain([all], ax);
  return any && any.length >= 4 ? any : null;
}

/** The most even row of steps in one of `kinds`, from end to end. */
function chain(kinds: Cut[][], ax: Axis): Cut[] | null {
  let best: Cut[] | null = null, least = Infinity;
  for (const steps of kinds) for (const first of steps) for (const second of steps) {
    const pitch = second.u - first.u;
    if (pitch < HOME.min || pitch > HOME.max || Math.abs(first.u - pitch) > UNEVEN * pitch) continue;
    const row = [first, second];
    let off = Math.abs(first.u - pitch) / pitch / 2;
    for (;;) {
      const last = row[row.length - 1]!, left = ax.len - last.u;
      let next: Cut | null = null, miss = STEPS_UNEVEN * pitch;
      for (const c of steps) { const d = Math.abs(c.u - last.u - pitch); if (d <= miss) { miss = d; next = c; } }
      if (next) { row.push(next); off += miss / pitch; continue; }
      off += Math.abs(left - pitch) / pitch / 2;
      if (Math.abs(left - pitch) <= UNEVEN * pitch && off / row.length < least) { least = off / row.length; best = row; }
      break;
    }
  }
  return best;
}

/** `n` homes of one width, each cut moved to a step close by. */
function cutsFor(ring: readonly XZ[], ax: Axis, n: number): Cut[] {
  const w = ax.len / n, steps = stepsOf(ring, ax);
  return Array.from({ length: n - 1 }, (_, i) => {
    const u = w * (i + 1), near = steps.filter((c) => Math.abs(c.u - u) < 0.25 * w).sort((p, q) => Math.abs(p.u - u) - Math.abs(q.u - u))[0];
    return near ?? straight(ax, u);
  });
}

/** What of `ring` lies on one side of a cut (`side` 1: farther along the row). */
function half(ring: readonly XZ[], c: Cut, ax: Axis, side: 1 | -1): XZ[] {
  let nx = -c.d[1], nz = c.d[0];
  if ((nx * ax.ux + nz * ax.uz) * side < 0) { nx = -nx; nz = -nz; }
  const on = ring.map(([x, z]) => { const v = (x - c.p[0]) * nx + (z - c.p[1]) * nz; return Math.abs(v) < 1e-6 ? 0 : v; }), out: XZ[] = [];
  ring.forEach((a, i) => {
    const j = (i + 1) % ring.length, b = ring[j]!, p = on[i]!, q = on[j]!;
    if (p >= 0) out.push(a);
    if (p * q < 0) { const t = p / (p - q); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  });
  return tidy(out);
}

/** The outline has a point here and there in the middle of a wall, up to so far off it (m): no corner, and no end of a home's front. */
const ON_WALL = 0.01;

/** A ring without the points that make no corner: twice the same, along a wall, or out and back along the cut. */
function tidy(ring: XZ[]): XZ[] {
  const r = [...ring];
  for (let i = 0; i < r.length && r.length > 3;) {
    const a = r[(i + r.length - 1) % r.length]!, b = r[i]!, c = r[(i + 1) % r.length]!, L = Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < Math.max(1e-4 * Math.max(L, 1), ON_WALL * Math.hypot(c[0] - a[0], c[1] - a[1]))) { r.splice(i, 1); i = Math.max(0, i - 2); } else i++;
  }
  return r;
}

/** How often a line across meets the outline: twice where the row is whole there. */
const crossings = (ring: readonly XZ[], c: Cut, ax: Axis, by: number) => {
  const nx = -c.d[1], nz = c.d[0], s = Math.sign(nx * ax.ux + nz * ax.uz) * by;
  const on = ring.map(([x, z]) => (x - c.p[0]) * nx + (z - c.p[1]) * nz - s);
  return on.filter((v, i) => v > 0 !== on[(i + 1) % on.length]! > 0).length;
};

/** The outline's homes, from one end to the other; null when it isn't cut. */
export function homesOf(b: Pick<GenBuilding, 'footprint' | 'holes' | 'kind' | 'area' | 'homes' | 'levels' | 'height' | 'heightSource'>): XZ[][] | null {
  if (b.homes === 1 || b.holes?.length || b.homes === undefined && (!MAYBE.has(b.kind) || b.levels > 2 || b.heightSource !== 'default' && b.height > HIGH)) return null;
  const ring = b.footprint, ax = axisOf(ring);
  if (b.homes === undefined && (ax.len < LONG || ax.len * ax.len < SLIM * b.area)) return null;
  const steady = evenCuts(ring, ax), cuts = b.homes === undefined || steady?.length === b.homes - 1 ? steady : cutsFor(ring, ax, b.homes);
  if (!cuts || cuts.some((c) => crossings(ring, c, ax, 0.02) !== 2 || crossings(ring, c, ax, -0.02) !== 2)) return null;
  const out: XZ[][] = [];
  let rest: XZ[] = [...ring];
  for (const c of cuts) { out.push(half(rest, c, ax, -1)); rest = half(rest, c, ax, 1); }
  out.push(rest);
  const size = out.map((r) => Math.abs(area(r)));
  if (b.homes === undefined && size.some((s) => s < GROUND.min || s > GROUND.max)) return null;
  // (every bit of the outline in one home, and only one)
  return Math.abs(size.reduce((s, a) => s + a, 0) - Math.abs(area(ring))) < 0.01 * Math.abs(area(ring)) ? out : null;
}

/** How far across (v) a home is whole from its one end to the other: its body, without its teeth. */
function through(ring: readonly XZ[], ax: Axis): [number, number] {
  const f = ring.map(([x, z]): XZ => [x * ax.ux + z * ax.uz, -x * ax.uz + z * ax.ux]), us = f.map((p) => p[0]), u0 = Math.min(...us), u1 = Math.max(...us);
  const in_: number[] = [], out: number[] = [];
  for (let k = 0; k < 24; k++) {
    const u = u0 + ((k + 0.5) / 24) * (u1 - u0), v = f.flatMap((a, i) => { const b = f[(i + 1) % f.length]!; return a[0] > u !== b[0] > u ? [a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0])] : []; });
    in_.push(Math.min(...v)); out.push(Math.max(...v));
  }
  const a = Math.max(...in_), z = Math.min(...out);
  return z - a > 3 ? [a, z] : [Math.min(...f.map((p) => p[1])), Math.max(...f.map((p) => p[1]))];
}

/** The homes of `b` as buildings of their own. The first keeps the outline's id, the others are `<id>~2`, `<id>~3` … along the row. */
function asHomes(b: GenBuilding, rings: XZ[][]): GenBuilding[] {
  const ax = axisOf(b.footprint), angle = Math.atan2(ax.uz, ax.ux), { homes: _, each, ...rest } = b;
  const parts = rings.map((footprint, i): GenBuilding => {
    const us = footprint.map(([x, z]) => x * ax.ux + z * ax.uz), vs = footprint.map(([x, z]) => -x * ax.uz + z * ax.ux);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), u = (u0 + u1) / 2, v = (v0 + v1) / 2, A = Math.abs(area(footprint));
    const home: GenBuilding = {
      ...rest, id: i ? `${b.id}~${i + 1}` : b.id, kind: 'terrace', row: b.id, footprint, area: r2(A), rect: r2(A / ((u1 - u0) * (v1 - v0))),
      // the ridge runs along the row, whichever way the home itself is longer
      obb: { cx: u * ax.ux - v * ax.uz, cz: u * ax.uz + v * ax.ux, angle, len: u1 - u0, wid: v1 - v0 }, ridgeSeen: true,
    };
    if (i) { delete home.name; delete home.address; }
    return home;
  });
  // what of each home goes on along the row, end to end of it. Homes that share most of that share one roof over what they have
  // in common, a little deeper or not; one a real step past the last begins a roof of its own
  const own = parts.map((p) => through(p.footprint, ax)), deep = r2(median(own.map(([a, z]) => z - a)));
  for (let i = 0; i < parts.length;) {
    let [a, z] = own[i]!, n = i + 1;
    for (; n < parts.length; n++) {
      const a1 = Math.max(a, own[n]![0]), z1 = Math.min(z, own[n]![1]);
      if (z1 - a1 < SHARED * deep) break;
      a = a1; z = z1;
    }
    for (let k = i; k < n; k++) {
      const p = parts[k]!, v = p.obb.cz * ax.ux - p.obb.cx * ax.uz;
      p.rowBody = { v0: a - v, v1: z - v, on: [k > i, k + 1 < n], deep };
      if (p.roof.shape === 'hipped') p.roof = { ...p.roof, shape: 'gabled' };
    }
    i = n;
  }
  // nobody has measured it: the height and the flat roof were a guess for one big box
  if (b.heightSource === 'default') {
    for (const p of parts) { p.levels = 1; if (!b.roofSeen) p.roof = { shape: 'gabled', height: r2(Math.min(12, deep) * 0.24), ridge: angle }; }
  }
  if (!each) return parts;
  // (from the left as seen from the street: to the right of who looks at the front)
  const t = ((b.front ?? 0) * Math.PI) / 180, back = ax.ux * -Math.cos(t) - ax.uz * Math.sin(t) < 0, n = parts.length;
  return parts.map((p, i) => { const own = each[back ? n - 1 - i : i]; return own ? applyLooks([p], { [p.id]: own })[0]! : p; });
}

/** A tile's buildings with every outline that is several homes given as those homes. `whole`: never cut (hand-made, or with a shop or another place in it). */
export function splitRows(list: readonly GenBuilding[], whole: (id: string) => boolean = () => false): GenBuilding[] {
  const rows = new Map<GenBuilding, GenBuilding[]>();
  for (const b of list) {
    const rings = whole(b.id) ? null : homesOf(b) ?? (b.homes === undefined && HOMES_COUNTED[b.id] ? homesOf({ ...b, homes: HOMES_COUNTED[b.id] }) : null);
    if (rings) rows.set(b, asHomes(b, rings));
  }
  // rows side by side were built in one go: one nobody has measured (or seen) is as high as the nearest that was
  const measured = [...rows.keys()].filter((b) => b.heightSource === 'laser');
  for (const [b, homes] of rows) {
    if (b.heightSource !== 'default' || b.houseType || b.roofSeen) continue;
    const far = (o: GenBuilding) => Math.hypot(o.obb.cx - b.obb.cx, o.obb.cz - b.obb.cz), like = measured.filter((o) => far(o) < GROUP).sort((p, q) => far(p) - far(q))[0];
    if (like) for (const h of homes) { h.heightSource = 'laser'; h.height = like.height; h.roof = { ...h.roof, shape: like.roof.shape, height: like.roof.height }; }
  }
  return list.flatMap((b) => rows.get(b) ?? [ROW_SHEDS[b.id] ? { ...b, rowShed: ROW_SHEDS[b.id] } : b]);
}
