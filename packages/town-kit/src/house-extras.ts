// What a line in looks.ts says stands on or by a house besides its walls, roof and door (tile-looks.ts): roof windows, a balcony
// at the upper floor, a carport at the house's end or in a wing. All in the house's own mesh; `solid` gets what one bumps into.
import { Color } from 'three';
import type { MeshBuilder, V3 } from './mesh-builder.ts';
import type { CarportWall, GenBuilding, SeenDormer, SeenSolar, XZ } from './types.ts';
import type { WallFacade } from './massing.ts';
import type { RoofPart } from './wings.ts';
import type { HouseLook } from './house-look.ts';
import type { HouseSite } from './house-details.ts';
import { bayWidth } from './facade.ts';
import { LocalFrame, Wall, frameBox } from './hand.ts';
import { chance } from './house-look.ts';
import { bayAt, wallsOf } from './block-details.ts';
import { boardWall } from './parts/board-wall.ts';
import { balcony, type BalconyOptions } from './parts/balcony.ts';
import { namedWalls, onWall, wallTopAt } from './seen-walls.ts';
import { roofWindow } from './parts/roof-window.ts';
import { onSlope } from './parts/slope.ts';
import { LYING, PANEL, solarPanels } from './parts/solar-panels.ts';
import { inRing } from '../../protocol/src/ring.ts';

const FELT = new Color('#3a3c3e'), PAVING = new Color('#9a9892'), SLAB = new Color('#b9b7b0');

/** The front as the door has it: the way it faces, in world x, z. */
export type Front = { nx: number; nz: number };

/** What stands in a roof already: its middle and half its width along the ridge, and in which slope. */
export type Busy = { u: number; hw: number; side: number };

/** Which slope of the roof was meant: the one towards the street (`back`: the other); where the gable stands there, the one to the right of it
 *  unless the left one was seen. */
export function slopeSide(fr: LocalFrame, front: Front, where?: 'left' | 'right' | 'back'): 1 | -1 {
  const [vx, , vz] = fr.N(0, 1, 0), out = vx * front.nx + vz * front.nz, right = vx * front.nz - vz * front.nx;
  return (where === 'left' || where === 'right') && Math.abs(right) > 0.7 ? (right > 0 === (where === 'right') ? 1 : -1)
    : Math.abs(out) > 0.7 ? (out > 0 === (where !== 'back') ? 1 : -1) : right > 0 ? 1 : -1;
}

/** The way the front looks as it was seen, also where the door is in a side wall. */
export function frontSeen(b: GenBuilding, door: Front): Front {
  if (b.front === undefined) return door;
  const t = (b.front * Math.PI) / 180;
  return { nx: Math.sin(t), nz: -Math.cos(t) };
}

/** Where along the ridge of `main` lies what was seen `at` metres from the front's left corner; where the gable stands towards the street, from that gable. */
export function ridgeAt(b: GenBuilding, main: RoofPart, { nx, nz }: Front, at: number): number {
  const c = Math.cos(main.angle), s = Math.sin(main.angle), across = Math.abs(c * nz - s * nx) > 0.7, [x, z] = across ? [nz, -nx] : [-nx, -nz];
  return (Math.min(...b.footprint.map((p) => p[0] * x + p[1] * z)) + at - main.cx * x - main.cz * z) * Math.sign(c * x + s * z);
}

/** The dormers that were seen, each in its slope: where along the ridge, no farther out than the roof has room for. */
export function dormersAt(b: GenBuilding, main: RoofPart, front: Front): (Busy & { side: 1 | -1; o: SeenDormer })[] {
  const fr = new LocalFrame(main.cx, main.cz, main.angle, 0), hip = b.roof.shape === 'hipped' ? main.W * 0.5 : 0;
  return (b.dormersSeen ?? []).map((o) => {
    const hw = Math.min(o.w / 2, (main.u1 - main.u0) / 2 - hip - 0.4), lo = main.u0 + hip + hw + 0.4, hi = main.u1 - hip - hw - 0.4;
    return { o, hw, side: slopeSide(fr, front, o.side), u: Math.max(lo, Math.min(hi, ridgeAt(b, main, front, o.at))) };
  }).filter((d) => d.hw > 0.5);
}

/** The ground the wings' roofs lie over, a little more. */
const wingRings = (parts: readonly RoofPart[]) => parts.slice(1).map((p) => { const c = Math.cos(p.angle), s = Math.sin(p.angle), at = (u: number, q: number): XZ => [p.cx + u * c - q * s, p.cz + u * s + q * c]; return [at(p.u0 - 0.6, -p.W - 0.6), at(p.u1 + 0.6, -p.W - 0.6), at(p.u1 + 0.6, p.W + 0.6), at(p.u0 - 0.6, p.W + 0.6)]; });

/** The fields of solar panels that were seen, each clear of those before it. Where they came to lie. */
export const addSolar = (m: MeshBuilder, b: GenBuilding, parts: readonly RoofPart[], front: Front, busy: readonly Busy[]): Busy[] =>
  (!b.solar ? [] : 'cols' in b.solar ? [b.solar] : b.solar).reduce<Busy[]>((lie, s) => { const f = solarField(m, b, s, parts, front, [...busy, ...lie]); return f ? [...lie, f] : lie; }, []);

/** Solar panels as they were seen (looks.ts `solar`): a field in one slope of the main roof, clear of its dormers, its chimney and the wings'
 *  roofs, with fewer panels where so many have no room. Where it came to lie. */
function solarField(m: MeshBuilder, b: GenBuilding, s: SeenSolar, parts: readonly RoofPart[], front: Front, busy: readonly Busy[]): Busy | null {
  const main = parts[0], size = s.lying ? LYING : PANEL;
  if (!main || main.h < 0.3 || b.roof.shape === 'gambrel') return null;
  const to = frontSeen(b, front), fr = new LocalFrame(main.cx, main.cz, main.angle, b.base), side = slopeSide(fr, to, s.side), up = size.h / Math.hypot(1, main.h / main.W);
  // from the eaves to the ridge, or to the chimney (house-details.ts), as seen from above
  const low = 0.25, high = b.chimneys === 0 || b.chimney === false ? main.W - 0.2 : main.W * 0.825 - 0.4, rows = Math.min(s.rows ?? 2, Math.floor((high - low) / up));
  if (rows < 1) return null;
  const d0 = low + (high - low - rows * up) / 2, d1 = d0 + rows * up, hip = b.roof.shape === 'hipped' ? Math.min(1, (main.u1 - main.u0) / 2 / main.W) * d1 : 0, wings = wingRings(parts);
  const free = (u: number) => !busy.some((o) => o.side === side && Math.abs(u - o.u) < o.hw + 0.25) && [d0, (d0 + d1) / 2, d1].every((d) => { const [x, , z] = fr.P(u, side * (main.W - d), 0); return !wings.some((r) => inRing(r, x, z)); });
  const mid = s.at === undefined ? (main.u0 + main.u1) / 2 : ridgeAt(b, main, to, s.at);
  const runs: [number, number][] = [];
  let from: number | null = null;
  for (let u = main.u0 + hip + 0.3; ; u += 0.1) {
    const on = u <= main.u1 - hip - 0.3 && free(u);
    if (on) from ??= u; else if (from !== null) { runs.push([from, u - 0.1]); from = null; }
    if (u > main.u1) break;
  }
  const run = (s.at !== undefined && runs.find(([a, e]) => mid >= a && mid <= e)) || runs.sort((p, q) => q[1] - q[0] - p[1] + p[0])[0], cols = run ? Math.min(s.cols, Math.floor((run[1] - run[0]) / size.w)) : 0;
  if (!run || cols < 1) return null;
  const hw = (cols * size.w) / 2, u = Math.max(run[0] + hw, Math.min(run[1] - hw, mid));
  solarPanels(m, fr, { W: main.W, h: main.h, eave: b.height }, u, side, d0, cols, rows, size);
  return { u, hw, side };
}

/** Roof windows in the slope that was seen: evenly along it, clear of what stands there and of the wings' roofs. */
export function addRoofWindows(m: MeshBuilder, b: GenBuilding, parts: RoofPart[], front: Front, busy: readonly Busy[]) {
  const n = b.roofWindows ?? 0, main = parts[0];
  if (!n || !main || main.h < 1 || b.roof.shape === 'gambrel') return;
  const fr = new LocalFrame(main.cx, main.cz, main.angle, b.base), side = slopeSide(fr, front, b.roofWindowSide);
  const hip = b.roof.shape === 'hipped' ? main.W : 0, up = Math.min(main.h * 0.42, Math.max(0.35, 3.4 - b.height)), v = side * main.W * (1 - up / main.h - 0.15);
  const wings = wingRings(parts), free: number[] = [];
  for (let u = main.u0 + hip + 1; u <= main.u1 - hip - 1; u += 0.25) {
    const [x, , z] = fr.P(u, v, 0);
    if (busy.some((o) => o.side === side && Math.abs(u - o.u) < o.hw + 0.8) || wings.some((r) => inRing(r, x, z))) continue;
    free.push(u);
  }
  let last = -Infinity;
  for (let i = 0; i < n; i++) {
    const u = free[Math.floor(((i + 0.5) / n) * free.length)];
    if (u === undefined || u - last < 1.1) continue;
    roofWindow(m, fr, { W: main.W, h: main.h, eave: b.height }, last = u, side, up, { frame: FELT, long: Math.min(1.2, (main.h - up) * 0.75 * Math.hypot(1, main.W / main.h)), seed: chance(b.id, `rw${i}`) });
  }
}

/** How many of the made-up homes have small vents on the roof: most low ones, few others. (Seen on two streets of low houses in May 2026 and not on one of
 *  older ones, where no ladder to a chimney and no snow guard was seen on any of the 24 homes either; the shares are a guess.) */
const VENTS = { low: 0.7, other: 0.15 }, PALE = new Color('#dcdcd8');

/** One or two small vents near the ridge of a home nobody has seen, white, or red on red tiles: clear of the chimney at `chimney`, the dormers and the
 *  wings' roofs. A row's homes have them alike. */
export function addVents(m: MeshBuilder, b: GenBuilding, look: HouseLook, parts: readonly RoofPart[], busy: readonly Busy[], chimneys: readonly number[]) {
  const main = parts[0], id = b.row ?? b.id;
  if (!main || main.h < 0.8 || b.roof.shape === 'gambrel' || b.openings || b.roofWindows || b.solar || chance(id, 'vents') >= VENTS[look.type === 'low' ? 'low' : 'other']) return;
  const fr = new LocalFrame(main.cx, main.cz, main.angle, b.base), wings = wingRings(parts), side = chance(id, 'vside') < 0.5 ? 1 : -1, d = main.W - 0.8, hip = b.roof.shape === 'hipped' ? main.W : 0;
  const { at } = onSlope(fr, { W: main.W, h: main.h, eave: b.height }, side), y = at(0, d, 0)[1] - b.base, red = look.roof.r > 2 * look.roof.b, r = 0.13;
  for (const k of chance(id, 'vtwo') < 0.5 ? [-0.27] : [-0.3, 0.22]) {
    const u = (main.u0 + main.u1) / 2 + (main.u1 - main.u0 - 2 * hip) * (k + 0.08 * chance(id, `vu${k}`)), [x, , z] = at(u, d, 0);
    if (chimneys.some((c) => Math.abs(c - u) < 1) || busy.some((o) => o.side === side && Math.abs(u - o.u) < o.hw + 0.4) || wings.some((w) => inRing(w, x, z))) continue;
    frameBox(m, fr, u - r, u + r, side * 0.8 - r, side * 0.8 + r, y - 0.15, y + 0.42, red ? look.roof : PALE);
  }
}

/** The glazed doors out to a balcony, half their width and their height (m): the largest that has room under the roof. */
const OUT = [[0.75, 2.05], [0.5, 2.05], [0.5, 1.85]] as const;

/** A balcony on a wall, `a` along it, its floor at y, `wide` metres wide, with the glazed door out to it at `d` (null: none of ours). */
function putBalcony(b: GenBuilding, look: HouseLook, w: Wall, a: number, y: number, door: readonly [number, number] | null, wide: number, o: Pick<BalconyOptions, 'rail' | 'depth' | 'bars' | 'gap'>, seed = 'bd', d = a) {
  if (door) {
    const [hw, h] = door;
    w.block(d - hw - 0.08, d + hw + 0.08, y, y + h + 0.08, 0, 0.04, look.trim);
    for (const s of [-1, 1]) w.pane(d + (s < 0 ? -hw : 0.03), d + (s < 0 ? -0.03 : hw), y + 0.12, y + h, 0.055, chance(b.id, `${seed}${s}`));
  }
  balcony(w, a, wide, y, { slab: SLAB, ...o });
}

/** The balconies that were seen (looks.ts `balconies`), each on its wall; none where the roof leaves no room to stand on it. */
export function addBalconies(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, look: HouseLook, parts: readonly RoofPart[] | null, f: WallFacade) {
  const named = b.balconies ? namedWalls(b, wallsOf(m, b)) : {};
  (b.balconies ?? []).forEach((o, i) => {
    const e = named[o.wall ?? 'front'];
    if (!e) return;
    const { a, wide } = onWall(e, o.at, o.w ?? 3);
    const y = o.y !== undefined ? o.y + (b.foot ?? 0) : look.type === 'two' ? f.levelHeight : Math.min(b.height, 2.75), depth = o.deep ?? 1.3, room = (hw: number) => Math.min(...[-hw, 0, hw].map((s) => wallTopAt(e, a + s, b, parts ?? []))) - y - 0.1;
    const door = b.openings?.[o.wall ?? 'front'] ? null : OUT.find(([hw, h]) => room(hw + 0.1) > h);
    if (door === undefined || room(0.3) < 1.85) return;
    // (under the eaves the wall has made-up windows: the door goes where one of them is)
    const bay = bayAt(e.L, a, bayWidth(f.style)), d = door && y + 1 < b.height && Math.abs(bay - a) < wide / 2 - door[0] ? bay : a;
    putBalcony(b, look, e.w, a, y, door, wide, { rail: new Color(o.colour), depth, bars: o.bars, gap: 0.24 }, `bd${i}`, d);
    if (o.posts) for (const t of new Set([m, solid])) for (const s of [-1, 1]) { const x = a + s * (wide / 2 - 0.08); e.w.block(x - 0.06, x + 0.06, (b.foot ?? (b.ground ?? b.base) - b.base) - 0.4, y - 0.16, depth - 0.16, depth - 0.04, look.trim, t); }
  });
}

/** The balcony at the upper floor: in the gable towards the street with a glazed door out to it, or on a two-storey house's front. */
export function addBalcony(m: MeshBuilder, b: GenBuilding, look: HouseLook, parts: RoofPart[] | null, f: WallFacade, front: Front) {
  if (!b.balconyColour || b.balconies) return;
  const put = (w: Wall, a: number, y: number, hw: number, h: number, wide: number) => putBalcony(b, look, w, a, y, [hw, h], wide, { rail: new Color(b.balconyColour), depth: 1.3 });
  for (const p of look.type === 'two' ? [] : parts ?? []) for (const [u, d, open] of [[p.u0, -1, p.open[0]], [p.u1, 1, p.open[1]]] as const) {
    const fr = new LocalFrame(p.cx, p.cz, p.angle, b.base), [x, , z] = fr.N(d, 0, 0);
    if (!open || x * front.nx + z * front.nz < 0.7) continue;
    const y = Math.min(b.height, 2.75), half = (yy: number) => p.W * (1 - Math.max(0, yy - b.height) / p.h);
    for (const [hw, h] of OUT) if (half(y + h + 0.1) > hw + 0.2) return put(Wall.between(m, fr, u, -p.W, u, p.W, d, 0), p.W, y, hw, h, Math.min(3.4, 2 * p.W - 1));
  }
  const door = look.type === 'two' ? wallsOf(m, b).find((e) => e.i === f.doorEdge) : undefined;
  if (door && b.height > f.levelHeight + 2) put(door.w, bayAt(door.L, door.L * (f.doorAt ?? 0.5), bayWidth(f.style)), f.levelHeight, 0.75, 2.05, Math.min(3.4, door.L - 0.6));
}

/** A carport's measures (m): its width, and how deep it is at most. */
const PORT = { w: 3.1, d: 5.6 };

/** Where the carport at the house's end stands, as seen from the street: a frame with a from the house's wall outwards and o towards
 *  the street from its back; undefined where there is no room or the ground is too far under the floor. */
export function carportAt(b: GenBuilding, front: Front, site: HouseSite = {}): { f: LocalFrame; w: number; d: number; ground: number; /** its floor at the back by the house, at the back's other end, and the same two in front */ floor: readonly [number, number, number, number]; /** its middle, world x and z */ mid: XZ } | undefined {
  if (b.carport !== 'left' && b.carport !== 'right') return undefined;
  const s = b.carport === 'right' ? 1 : -1, rx = front.nz * s, rz = -front.nx * s;
  // the end wall: of those facing that way the one farthest out, long enough for a car
  const side = wallsOf(NOWHERE, b).filter((e) => e.w.n[0] * rx + e.w.n[2] * rz > 0.9 && e.L > 3).sort((p, q) => q.w.n[0] * q.w.ou + q.w.n[2] * q.w.ov - p.w.n[0] * p.w.ou - p.w.n[2] * p.w.ov)[0];
  if (!side) return undefined;
  const ends = [side.w.at(0, 0), side.w.at(side.L, 0)].sort((p, q) => q[0] * front.nx + q[2] * front.nz - p[0] * front.nx - p[2] * front.nz), d = Math.min(PORT.d, side.L);
  // (its origin at the back by the wall: a runs along r, o along the front's normal)
  const x0 = ends[0]![0] - front.nx * d, z0 = ends[0]![2] - front.nz * d;
  for (const w of [PORT.w, 2.6]) {
    const spots = [0.4, w / 2, w - 0.05].flatMap((a) => [0.2, d / 2, d, d + 2].map((o): XZ => [x0 + rx * a + front.nx * o, z0 + rz * a + front.nz * o]));
    if (site.taken && spots.some(([x, z]) => site.taken!(x, z))) continue;
    const hs = spots.filter((_, i) => i % 4 < 3).map(([x, z]) => site.groundAt?.(x, z) ?? b.base), ground = Math.max(...hs) - b.base;
    if (ground < -1.2 || ground > 0.5 || ground - (Math.min(...hs) - b.base) > 1.2) continue;
    // the floor lies on the ground as it goes, flat between its corners, as high as it takes for no grass to stand up through it
    const h9 = hs.map((h) => h - b.base), corner = [h9[0]!, h9[6]!, h9[2]!, h9[8]!] as const, on = (i: number) => { const u = [0, 0.5, 1][Math.floor(i / 3)]!, v = [0, 0.5, 1][i % 3]!; return (corner[0] * (1 - u) + corner[1] * u) * (1 - v) + (corner[2] * (1 - u) + corner[3] * u) * v; };
    const up = Math.max(...h9.map((h, i) => h - on(i))) + 0.03, floor = [corner[0] + up, corner[1] + up, corner[2] + up, corner[3] + up] as const;
    return { f: new LocalFrame(x0, z0, Math.atan2(rz, rx), b.base), w, d, ground, floor, mid: [x0 + (rx * w + front.nx * d) / 2, z0 + (rz * w + front.nz * d) / 2] };
  }
  return undefined;
}

/** Which side a wall of a carport is on, and how high it goes: to the roof where nothing was said. */
export const carportWall = (w: CarportWall) => (typeof w === 'string' ? { side: w, h: Infinity } : w);

/** A flat-roofed carport on posts at the house's end, its floor paved. */
export function addCarport(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, look: HouseLook, front: Front, site: HouseSite) {
  const c = carportAt(b, front, site);
  if (!c) return;
  const { f, w, d, ground, floor } = c, y1 = Math.min(ground + 2.5, b.height - 0.38), y0 = y1 - 0.2;
  if (y0 - ground < 1.9) return;
  // (o runs along the frame's v or against it, by which end the carport is at)
  const sg = f.N(0, 1, 0)[0] * front.nx + f.N(0, 1, 0)[2] * front.nz > 0 ? 1 : -1;
  const box = (t: MeshBuilder, a0: number, a1: number, o0: number, o1: number, lo: number, hi: number, col: Color, top?: Color) => frameBox(t, f, a0, a1, Math.min(sg * o0, sg * o1), Math.max(sg * o0, sg * o1), lo, hi, col, top && { top });
  for (const t of new Set([m, solid])) {
    box(t, 0, w + 0.15, -0.1, d + 0.15, y0, y1, look.trim, FELT);
    for (const o of [0.06, d / 2, d - 0.06]) box(t, w - 0.1, w, o - 0.05, o + 0.05, ground - 1.4, y0, look.trim);
    const ring = [[0, 0, floor[0]], [w, 0, floor[1]], [w, sg * d, floor[3]], [0, sg * d, floor[2]]] as const, foot = Math.min(...floor) - 1.4;
    t.quad(...(ring.map(([a, o, y]) => f.P(a, o, y)) as [V3, V3, V3, V3]), PAVING, [0, 1, 0]);
    for (const [i, na, no] of [[0, 0, -sg], [1, 1, 0], [2, 0, sg]] as const) { const [a, o, y] = ring[i]!, [a1, o1, y1] = ring[i + 1]!; t.quad(f.P(a, o, foot), f.P(a1, o1, foot), f.P(a1, o1, y1), f.P(a, o, y), PAVING, f.N(na, no, 0)); }
    // (boards on the side away from the house, and at the back)
    for (const { side: s, h } of (b.carportWalls ?? []).map(carportWall)) if (s === b.carport || s === 'back') {
      const e = s === 'back' ? Wall.between(t, f, 0, 0, w, 0, 0, -sg) : Wall.between(t, f, w - 0.02, 0, w - 0.02, sg * d, 1, 0);
      boardWall(e, 0, e.len, Math.min(...floor) - 0.3, Math.min(y0, ground + h), b.walls === 'wood' ? look.wall : look.trim, chance(b.id, 'cw'));
    }
  }
}

/** Where a wall is open to what lies behind it, under the house's own roof: a carport (looks.ts `carport: 'wing'`, or an opening of the kind
 *  `open`), a recess with a door, a veranda. Which wall, and from where to where; how deep, and how high its floor lies at its corners
 *  (at a0 and a1 in front, at a0 and a1 at the back). */
export type OpenWing = { edge: number; a0: number; a1: number; y0: number; y1: number; deep?: number; floor?: readonly [number, number, number, number] };

/** What one sees in an open wing: its sides, back and ceiling, and its paved floor. */
export function addOpenWing(m: MeshBuilder, b: GenBuilding, wall: Color, o: OpenWing) {
  const e = wallsOf(m, b)[o.edge]!, w = e.w, at = w.at, deep = o.deep ?? Math.min(5.5, depthBehind(b, e.w, e.L / 2) - 0.3), shade = deep < 2.5 ? 0.8 : 0.52, inside = wall.clone().multiplyScalar(shade), far = wall.clone().multiplyScalar(shade * 0.8), up = Math.min(o.y1 + 0.15, b.height - 0.03), [f0, f1, b0, b1] = o.floor ?? [o.y0, o.y0, o.y0, o.y0];
  m.quad(at(o.a0, o.y0, -deep), at(o.a1, o.y0, -deep), at(o.a1, up, -deep), at(o.a0, up, -deep), far, w.n);
  for (const [a, s] of [[o.a0, 1], [o.a1, -1]] as const) m.quad(at(a, o.y0, 0), at(a, o.y0, -deep), at(a, up, -deep), at(a, up, 0), inside, w.f.N(s * w.tu, s * w.tv, 0));
  m.quad(at(o.a0, up, 0), at(o.a1, up, 0), at(o.a1, up, -deep), at(o.a0, up, -deep), far, [0, -1, 0]);
  m.quad(at(o.a0, f0, 0), at(o.a1, f1, 0), at(o.a1, b1, -deep), at(o.a0, b0, -deep), PAVING, [0, 1, 0]);
}

/** How far the house reaches behind a wall, `a` metres along it (m). */
export function depthBehind(b: GenBuilding, w: Wall, a: number): number {
  let d = 0.5;
  for (; d < 8; d += 0.25) { const [x, , z] = w.at(a, 0, -d); if (!inRing(b.footprint, x, z)) break; }
  return d;
}

/** (a builder for walls that are only measured, never drawn) */
const NOWHERE = null as unknown as MeshBuilder;
