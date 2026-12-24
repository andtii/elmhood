// What makes a generated block more than a box: balconies and stairwell doors on flats, loading
// doors on industry, an entrance canopy on schools, offices and shops, and on every flat roof an
// edge with vents and plant on it. All from the building's id. `solid` gets what you can bump into.
import { Color } from 'three';
import { MeshBuilder, type V3 } from './mesh-builder.ts';
import type { GenBuilding, XZ } from './types.ts';
import type { WallFacade } from './massing.ts';
import type { HouseSite } from './house-details.ts';
import { balconyLook, blockBalcony } from './block-balcony.ts';
import { FacadeStyle, bayWidth } from './facade.ts';
import { LocalFrame, Wall, frameBox } from './hand.ts';
import { chance, weighted } from './house-look.ts';
import { sideSteps } from './parts/side-steps.ts';
import { plainStyle } from './seen-facade.ts';
import { steps } from './parts/steps.ts';
import { downpipe } from './parts/downpipe.ts';
import type { RoofPart } from './wings.ts';
import { addBlockOpenings, mainDoor, namedWalls, onWall, placeOpenings, type DoorFace } from './seen-walls.ts';
import { officesOf, worksDetails, worksDoors, worksGates, worksLamps, type Gate } from './works-details.ts';
import { plate, raisedOf } from './hall-roof.ts';
import { backDoors } from './back-doors.ts';
import { barnGate, barnGates } from './barn-details.ts';
import { inRing } from '../../protocol/src/ring.ts';

const STEEL = new Color('#6f7477'), DARK = new Color('#2c2f31'), LIGHT = new Color('#c9cbca'), CONCRETE = new Color('#a09e98');

const WALLS: Partial<Record<number, readonly (readonly [string, number])[]>> = {
  [FacadeStyle.Apartments]: [['#e4cf9f', 3], ['#dcd8cc', 3], ['#d8b98a', 2], ['#b8b5ab', 2], ['#a8b09c', 1], ['#8f4a38', 3], ['#b98658', 2]],
  [FacadeStyle.Industrial]: [['#cfd1d0', 4], ['#9aa0a3', 3], ['#e2dfd6', 3], ['#6b7f92', 2], ['#b3aea0', 2], ['#7d3a32', 1], ['#545b60', 2], ['#7f927f', 1]],
  [FacadeStyle.Office]: [['#8f4a38', 3], ['#b98658', 3], ['#e0dccf', 3], ['#c8b9a0', 2], ['#a9adad', 2]],
  [FacadeStyle.Shop]: [['#e0dccf', 3], ['#c8b9a0', 2], ['#a65a44', 2], ['#d8d2c4', 2], ['#8d9499', 2]],
};

/** The walls' colour of a block nobody has tagged: by what it is. */
export function blockColour(b: Pick<GenBuilding, 'id'>, style: number): Color | null {
  const l = WALLS[style];
  return l ? new Color(weighted(l, chance(b.id, 'wall'))) : null;
}

type Edge = { i: number; L: number; w: Wall };

/** The footprint's walls, seen from outside: a runs left to right, y up from the floor. */
export function wallsOf(m: MeshBuilder, b: GenBuilding): Edge[] {
  const ring = b.footprint, f = new LocalFrame(0, 0, 0, b.base);
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  const s = Math.sign(area);
  return ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const tu = (q[0] - p[0]) / L, tv = (q[1] - p[1]) / L;
    return { i, L, w: new Wall(m, f, p[0], p[1], tu, tv, tv * s, -tu * s, L) };
  });
}

/** The sheet metal of a flat roof's edge. */
export const roofMetal = (id: string) => (chance(id, 'cop') < 0.5 ? DARK : STEEL);

/** The edge round a flat roof: a metal coping standing a little over it. */
export function coping(walls: Edge[], top: number | ((e: Edge, a: number) => number), h: number, col: Color) {
  for (const e of walls) {
    const { w, L } = e;
    if (L < 0.3) continue;
    if (typeof top !== 'number') {
      // (up a roof that slopes: the wall's edge alone)
      const [y0, y1] = [top(e, 0), top(e, L)];
      w.m.quad(w.at(0, y0 - 0.12, 0.06), w.at(L, y1 - 0.12, 0.06), w.at(L, y1 + h, 0.06), w.at(0, y0 + h, 0.06), col, w.n);
      w.m.quad(w.at(0, y0 + h, 0.06), w.at(L, y1 + h, 0.06), w.at(L, y1, -0.1), w.at(0, y0, -0.1), col, [0, 1, 0]);
      continue;
    }
    w.rect(-0.05, L + 0.05, top - 0.12, top + h, 0.06, col);
    w.m.quad(w.at(-0.05, top + h, 0.06), w.at(L + 0.05, top + h, 0.06), w.at(L, top + h, -0.28), w.at(0, top + h, -0.28), col, [0, 1, 0]);
    w.m.quad(w.at(0, top, -0.28), w.at(L, top, -0.28), w.at(L, top + h, -0.28), w.at(0, top + h, -0.28), col, [-w.n[0], 0, -w.n[2]]);
  }
}

/** Vents, plant and skylights, somewhere on a flat roof. */
function roofThings(m: MeshBuilder, b: GenBuilding, style: number, wall: Color) {
  const high = raisedOf(b), under = (u: number, v: number, hu: number, hv: number) => high && u + hu > high.u[0] && u - hu < high.u[1] && v + hv > high.v[0] && v - hv < high.v[1];
  const { cx, cz, angle, len, wid } = b.obb, f = new LocalFrame(cx, cz, angle, b.base), top = b.height;
  const onRoof = (u: number, v: number, hu: number, hv: number) => !under(u, v, hu, hv) && [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([s, t]) => {
    const [x, , z] = f.P(u + s * hu, v + t * hv, 0);
    return inRing(b.footprint, x, z) && !b.holes?.some((o) => inRing(o, x, z));
  });
  const n = Math.min(style === FacadeStyle.Industrial ? 9 : 6, 1 + Math.floor(b.area / 260));
  for (let i = 0; i < n; i++) {
    const u = (chance(b.id, `ru${i}`) - 0.5) * (len - 4), v = (chance(b.id, `rv${i}`) - 0.5) * (wid - 4), r = chance(b.id, `rk${i}`);
    const big = r > 0.8 && b.area > 400, hu = big ? 2.2 : 0.35 + 0.5 * r, hv = big ? 1.5 : 0.35 + 0.3 * r, h = big ? 1.9 : 0.5 + 0.6 * r;
    if (!onRoof(u, v, hu + 0.6, hv + 0.6)) continue;
    frameBox(m, f, u - hu, u + hu, v - hv, v + hv, top - 0.1, top + h, big ? wall.clone().multiplyScalar(0.8) : r < 0.4 ? LIGHT : STEEL);
  }
  if (style === FacadeStyle.Industrial && len > 24 && b.rect > 0.8) for (const v of wid > 30 ? [-wid / 5, wid / 5] : [0]) {
    // rows of domed skylights
    const k = Math.min(10, Math.floor(len / 9));
    for (let i = 0; i < k; i++) {
      const u = -len / 2 + (len * (i + 0.5)) / k;
      if (onRoof(u, v, 1.8, 1.1)) frameBox(m, f, u - 1.4, u + 1.4, v - 0.7, v + 0.7, top - 0.1, top + 0.35, LIGHT);
    }
  }
}

/** The middle of the window bay nearest to `a` along a wall (building-material.ts draws bays `sp` wide). */
export const bayAt = (L: number, a: number, sp: number) => { const bay = L / Math.max(1, Math.floor(L / sp + 0.5)); return (Math.floor(a / bay) + 0.5) * bay; };

/** A door higher than this over the ground (m) has no steps: no wall has the ground nearer (facade.ts doorEdge). */
const HIGHEST = 3;

/** A gate has a ramp up to so high over the ground (m), steps over that. */
const RAMP = 1.5;

/** A concrete ramp from the ground (`g` under the floor) up to a gate at `a`, `out` long: 1 in 6 if nobody says. */
export function ramp(w: Wall, a: number, hw: number, g: number, solid: MeshBuilder, out = 0.4 - 6 * g) {
  const foot = g - 0.4, lo = g + 0.02, side = (s: number) => w.f.N(s * w.tu, s * w.tv, 0);
  for (const m of new Set([w.m, solid])) {
    const p = (s: number, y: number, o: number) => w.at(a + s * hw, y, o);
    m.quad(p(-1, 0.02, 0), p(1, 0.02, 0), p(1, lo, out), p(-1, lo, out), CONCRETE, [0, 1, 0]);
    m.quad(p(-1, foot, out), p(1, foot, out), p(1, lo, out), p(-1, lo, out), CONCRETE, w.n);
    for (const s of [-1, 1]) m.quad(p(s, foot, 0), p(s, 0.02, 0), p(s, lo, out), p(s, foot, out), CONCRETE, side(s));
  }
}

/** What a wall of `b` is asked of the place (works-details.ts). */
const aroundOf = (b: GenBuilding, site: HouseSite) => ({
  free: (e: Edge, a: number, out: number) => { const [x, , z] = e.w.at(a, 0, out); return !site.taken?.(x, z); },
  rise: (e: Edge, a: number) => { const [x, , z] = e.w.at(a, 0, 1); return (site.groundAt?.(x, z) ?? b.base) - b.base; },
});

/** A place by a made-up works nothing may stand before: where it is, the way out of it, how far out that goes and how wide to each side (m). */
export type WayOut = { x: number; z: number; nx: number; nz: number; deep: number; wide: number; /** lorries back up to it */ dock?: boolean };
/** So far before a gate a lorry stands (m). */
const LORRY = 14;
/** All of those: its gates, the one the shader draws first, its offices, every few metres, and its steel doors. */
export function gatesOf(b: GenBuilding, f: WallFacade, site: HouseSite): WayOut[] {
  const walls = wallsOf(new MeshBuilder(), b), door = walls.find((e) => e.i === f.doorEdge), own = door && { e: door, a: bayAt(door.L, door.L * (f.doorAt ?? 0.5), bayWidth(plainStyle(f.style))) }, around = aroundOf(b, site);
  const offices = own && officesOf(b, own.e, own.a), before = offices ? Array.from({ length: Math.ceil((offices[1] - offices[0]) / 3) }, (_, i) => ({ e: own.e, a: Math.min(offices[1], offices[0] + 1.5 + 3 * i) })) : [];
  const out = (deep: number, wide: number) => ({ e, a, dock }: Pick<Gate, 'e' | 'a'> & { dock?: boolean }): WayOut => { const [x, , z] = e.w.at(a, 0, 0); return { x, z, nx: e.w.n[0], nz: e.w.n[2], deep, wide, ...(dock && { dock }) }; };
  return [...[...(own ? [own] : []), ...worksGates(b, walls, door, around)].map(out(LORRY, 3)), ...before.map(out(6, 2)), ...worksDoors(b, walls, door, own?.a ?? 0, around).map(out(2.6, 1.2))];
}

/** Where the lamps over a works' gates and steel doors shine from, those that are on (world). */
export function gateLamps(b: GenBuilding, f: WallFacade, site: HouseSite): V3[] {
  const walls = wallsOf(new MeshBuilder(), b), door = walls.find((e) => e.i === f.doorEdge), mid = door ? bayAt(door.L, door.L * (f.doorAt ?? 0.5), bayWidth(plainStyle(f.style))) : 0;
  return worksLamps(b, walls, door, mid, aroundOf(b, site)).map(({ e, a, y, out }) => e.w.at(a, y, out) as V3);
}

/** Where the stairwell doors of a block of flats stand along wall `door`, the shader's own (`main`) among them. */
function stairsAt(door: Edge, f: WallFacade): { at: number[]; main: number } {
  const at: number[] = [], main = bayAt(door.L, door.L * (f.doorAt ?? 0.5), 2.7), n = Math.max(1, Math.round(door.L / 18));
  for (let i = 0; i < n; i++) at.push(bayAt(door.L, (door.L * (i + 0.5)) / n, 2.7));
  const near = at.findIndex((a) => Math.abs(a - main) < 9);
  if (near < 0) at.push(main); else at[near] = main;
  return { at, main };
}

/** One of a block's entrances: where on its wall, half how wide its steps are, its sill and its top over the floor; `made`: which there is
 *  a door to draw for (the shader draws the first of the made-up ones), `roof`: whether it has one. */
type Entrance = { e: Edge; a: number; hw: number; sill: number; top: number; main: boolean; seen: boolean; roof: boolean };
/** The entrances of a block of flats: the doors that were seen (looks.ts `openings`), or on a wall nobody has said anything of the made-up stairwells'. */
function entrancesOf(b: GenBuilding, f: WallFacade, walls: readonly Edge[]): Entrance[] {
  const placed = placeOpenings(walls[0]!.w.m, b), first = mainDoor(b, placed), seen = placed.filter((p) => p.o.kind === 'door');
  if (seen.length) return seen.map((p) => ({ e: walls.find((e) => e.i === p.wall.i)!, a: p.a, hw: Math.max(0.75, p.o.w / 2 + 0.15), sill: p.y, top: p.y + p.o.h + 0.05, main: p === first, seen: true, roof: b.porch !== 'steps' && !!p.o.panes }));
  const e = walls.find((q) => q.i === f.doorEdge);
  if (!e || f.blind?.has(e.i)) return [];
  const { at, main } = stairsAt(e, f);
  return at.map((a) => ({ e, a, hw: 1.2, sill: 0.02, top: 2.55, main: a === main, seen: false, roof: a >= 1.6 && a <= e.L - 1.6 }));
}

/** The doors of a block of flats that one can get out of: where each is and the way out of it, its sill (`y`), the wall it is in and where along it, whether the shader draws it, the opening that was seen, and how high its roof is over the floor. */
export function stairDoors(b: GenBuilding, f: WallFacade, site: HouseSite): { x: number; z: number; nx: number; nz: number; y: number; edge: number; a: number; main: boolean; seen: boolean; roof?: number }[] {
  const { free } = aroundOf(b, site);
  return entrancesOf(b, f, wallsOf(new MeshBuilder(), b)).filter((d) => free(d.e, d.a, 1.4) && (d.main || d.seen || d.roof)).map(({ e, a, sill, top, main, roof, seen }) => { const [x, , z] = e.w.at(a, 0, 0); return { x, z, nx: e.w.n[0], nz: e.w.n[2], y: sill, edge: e.i, a, main, seen, ...(roof || !seen ? { roof: top } : {}) }; });
}

/** How one walks out of stairwell door `d`, the ground before it `rise` over the floor: over its landing and down its steps, as `outOfDoor` has a home's. */
export function outOfStairs(d: { x: number; z: number; nx: number; nz: number; y: number }, rise: number): { x: number; z: number; y: number | null }[] {
  const at = (o: number, y: number | null) => ({ x: d.x + d.nx * o, z: d.z + d.nz * o, y }), up = d.y - rise;
  return up < 0.17 ? [at(0.35, null)] : [at(0.35, d.y), at(0.8, d.y), at(0.8 + (Math.ceil(up / 0.18 - 1e-6)) * 0.3, null)];
}

type Around = ReturnType<typeof aroundOf>;
type Stack = { e: Edge; i: number; a: number; /** half its width */ hw: number };
/** Where a block of flats has its balconies, one over the other: on the long walls but the entrances', or between the doors (`at`) of that. */
function stacksOf(b: GenBuilding, f: WallFacade, walls: readonly Edge[], at: readonly number[], free: Around['free']): Stack[] {
  const door = walls.find((e) => e.i === f.doorEdge);
  if (Math.round(b.height / f.levelHeight) < 2 || chance(b.id, 'balc') >= 0.85) return [];
  return walls.flatMap((e) => {
    if (e.L < 11 || f.blind?.has(e.i) || e === door && walls.some((o) => o !== door && o.L > 11 && o.L >= e.L * 0.8)) return [];
    const n = Math.max(1, Math.round(e.L / 9));
    return Array.from({ length: n }, (_, i): Stack => ({ e, i, a: bayAt(e.L, (e.L * (i + 0.5)) / n, 2.7), hw: 1.55 }))
      .filter(({ a }) => a >= 2 && a <= e.L - 2 && free(e, a, 1.5) && free(e, a - 1.5, 1.2) && free(e, a + 1.5, 1.2) && !(e === door && at.some((q) => Math.abs(q - a) < 3.2)));
  });
}
/** The balconies that were seen (looks.ts `balconies`), where they are. */
const seenStacks = (b: GenBuilding, walls: readonly Edge[]) => {
  const named = namedWalls(b, walls);
  return (b.balconies ?? []).flatMap((o, i) => { const e = named[o.wall ?? 'front']; if (!e) return []; const { a, wide } = onWall(e, o.at, o.w ?? 3.1); return [{ e, i, a, hw: wide / 2, o }]; });
};

/** A block with more balconies than this (a hotel) has them simpler. */
const MANY = 40;
/** A balcony: its wall, middle along it and half width, its floor over the house's, how deep it is, its colour where that was seen, whether it is its stack's highest, and a key of its own. */
export type Balcony = { e: Edge; a: number; hw: number; y: number; deep: number; colour?: string; top: boolean; key: string };
/** Those of `stacks`. As they were seen: each at the storey nearest its height, or one at every storey over the ground's. */
function balconiesIn(b: GenBuilding, f: WallFacade, stacks: readonly (Stack & { o?: NonNullable<GenBuilding['balconies']>[number] })[], rise: Around['rise']): Balcony[] {
  const lh = f.levelHeight, levels = Math.round(b.height / lh), all = Array.from({ length: Math.max(0, levels - 1) }, (_, k) => k + 1);
  return stacks.flatMap(({ e, i, a, hw, o }) => (o?.y === undefined ? all : [Math.min(levels - 1, Math.max(0, Math.round((o.y + rise(e, a)) / lh)))]).map((k): Balcony => ({
    // (in a wall whose openings were seen it is just as high as it was seen, as they are)
    e, a, hw, y: o?.y !== undefined && f.blind?.has(e.i) ? o.y + (b.foot ?? 0) : k * lh + 0.08, deep: o?.deep ?? 1.35, colour: o?.colour, top: k === levels - 1, key: o ? `bd${i}:${k}` : `bd${e.i}:${i}:${k}`,
  })));
}
/** The balconies of a block of flats nobody has made by hand, on its walls as `m` has them. */
export function balconiesOf(m: MeshBuilder, b: GenBuilding, f: WallFacade, site: HouseSite): Balcony[] {
  const walls = wallsOf(m, b), door = walls.find((e) => e.i === f.doorEdge), { free, rise } = aroundOf(b, site);
  return balconiesIn(b, f, b.balconies ? seenStacks(b, walls) : stacksOf(b, f, walls, entrancesOf(b, f, walls).filter((d) => d.e === door).map((d) => d.a), free), rise);
}

/** So far out a patio under them goes (m). */
const PATIO = 1.8;
/** The stacks with a patio under them, where one walks out on the ground: all of a block's, or none (none where its balconies were seen). */
const patiosAt = (b: GenBuilding, stacks: readonly Stack[], rise: Around['rise']) => (!b.balconies && chance(b.id, 'patio') < 0.7 ? stacks.filter(({ e, a }) => Math.abs(rise(e, a)) < 0.3) : []);

/** The patios of a made-up block of flats: the middle of each at the wall, the way out, half how wide it is and how far out it goes. */
export function patios(b: GenBuilding, f: WallFacade, site: HouseSite): { x: number; z: number; nx: number; nz: number; hw: number; out: number }[] {
  const walls = wallsOf(new MeshBuilder(), b), door = walls.find((e) => e.i === f.doorEdge), { free, rise } = aroundOf(b, site);
  return patiosAt(b, stacksOf(b, f, walls, entrancesOf(b, f, walls).filter((d) => d.e === door).map((d) => d.a), free), rise).map(({ e, a, hw }) => { const [x, , z] = e.w.at(a, 0, 0); return { x, z, nx: e.w.n[0], nz: e.w.n[2], hw, out: PATIO }; });
}

const BRICK = new Color('#7d4334');
/** What stands along the ridge of a block's pitched roof, `parts` its roofs: a chimney or an outlet for each stairwell or so, and vents between them. */
export function addBlockRoof(m: MeshBuilder, b: GenBuilding, parts: readonly RoofPart[]) {
  const main = parts[0];
  if (!main || main.u1 - main.u0 < 9) return;
  const fr = new LocalFrame(main.cx, main.cz, main.angle, b.base), y = b.height + main.h, L = main.u1 - main.u0, n = Math.max(1, Math.round(L / 18)), brick = chance(b.id, 'stack') < 0.5;
  for (let i = 0; i < n; i++) {
    const u = main.u0 + (L * (i + 0.35 + 0.3 * chance(b.id, 'stackat'))) / n, hu = brick ? 0.55 : 0.4, side = chance(b.id, 'stackside') < 0.5 ? 0.45 : -0.45;
    frameBox(m, fr, u - hu, u + hu, side - 0.32, side + 0.32, y - 0.6, y + 0.65, brick ? BRICK : STEEL);
    frameBox(m, fr, u - hu - 0.05, u + hu + 0.05, side - 0.37, side + 0.37, y + 0.65, y + 0.72, DARK);
    if (u + L / n / 2 < main.u1 - 1) frameBox(m, fr, u + L / n / 2 - 0.12, u + L / n / 2 + 0.12, -side - 0.12, -side + 0.12, y - 0.4, y + 0.4, STEEL);
  }
}

/** The two leaves of a made-up stairwell door (heights over the floor), in their frame. */
export const STAIR_GLASS: readonly DoorFace[] = [{ x0: -0.85, x1: -0.04, glass: 0.3 }, { x0: 0.04, x1: 0.85, glass: 0.35 }].map((f) => ({ ...f, y0: 0.1, y1: 2.35, out: 0.07, c: new Color(0, 0, 0) }));
export const STAIR_FRAME = DARK;

export function addBlockDetails(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, f: WallFacade, wall: Color, site: HouseSite = {}, bare = false, shop: (x: number, z: number) => boolean = () => false) {
  const style = plainStyle(f.style), id = b.id, walls = wallsOf(m, b), top = b.height, flat = b.roof.shape === 'flat' || b.roof.height === 0;
  if (flat && b.area > 60) { coping(walls, top, style === FacadeStyle.Industrial ? 0.25 : 0.18, roofMetal(id)); roofThings(m, b, style, wall); }
  const { free, rise } = aroundOf(b, site);
  const door = walls.find((e) => e.i === f.doorEdge);

  /** Steps from the ground up to a door at `a`: a landing, with a rail at its sides when it is high, and a flight out from it. */
  const up = (e: Edge, a: number, hw = 1.2, sill = 0.02) => {
    const g = Math.min(0, rise(e, a));
    if (g < -HIGHEST) return;
    for (const s of new Set([m, solid])) {
      e.w.block(a - hw, a + hw, g - 0.4, sill, 0, 0.8, CONCRETE, s);
      steps(e.w, a - hw, a + hw, g, sill, CONCRETE, 0.3, 0.18, 0.8, 0.4, s);
      if (sill - g > 0.62) for (const x of [a - hw + 0.05, a + hw - 0.05]) {
        e.w.block(x - 0.025, x + 0.025, sill + 0.88, sill + 0.94, 0, 1.08, STEEL, s);
        for (const o of [0.1, 1.03]) e.w.block(x - 0.025, x + 0.025, sill, sill + 0.88, o - 0.025, o + 0.025, STEEL, s);
      }
    }
  };
  /** The same where a street or a wall is too near for them: along the wall. */
  const beside = (e: Edge, a: number, sill = 0.02) => {
    if (rise(e, a) < -HIGHEST) return;
    const way = sideSteps(sill, (u, o) => free(e, a + u, o), (u, o) => { const [x, , z] = e.w.at(a + u, 0, o); return (site.groundAt?.(x, z) ?? b.base) - b.base; }, [a, e.L - a], [1.2, 0.9, 0.6]);
    for (const s of new Set([m, solid])) for (const [a0, a1, y0, y1, o0, o1] of way?.blocks ?? []) e.w.block(a + a0, a + a1, y0, y1, o0, o1, CONCRETE, s);
  };
  // the door the shader draws, where it stands over the ground (the flats' are below, all alike)
  if (door && !bare && style !== FacadeStyle.Apartments) {
    const a = bayAt(door.L, door.L * (f.doorAt ?? 0.5), bayWidth(style)), g = style === FacadeStyle.Garage || style === FacadeStyle.Shed ? 0 : rise(door, a);
    if (g < -0.15 && !free(door, a, 1.4)) beside(door, a);
    // (a gate higher up than a ramp goes: a loading dock, its steps in front)
    else if (g < -0.15) { if (style === FacadeStyle.Industrial && g > -RAMP) ramp(door.w, a, 2.1, g, solid); else up(door, a, style === FacadeStyle.Industrial ? 2.1 : undefined); }
  }

  if (style === FacadeStyle.Apartments) {
    const levels = Math.round(top / f.levelHeight);
    // the openings that were seen, and the stairwell doors, each under a canopy
    if (b.openings) addBlockOpenings(m, b, b.trimColour ? new Color(b.trimColour) : LIGHT);
    const doors = bare ? [] : entrancesOf(b, f, walls), at = doors.filter((d) => d.e === door).map((d) => d.a);
    for (const { e, a, hw, sill, top: over, main, seen, roof } of doors) {
      const w = e.w, room = Math.min(hw, a - 0.05, e.L - a - 0.05), low = rise(e, a) < sill - 0.17;
      if (!free(e, a, 1.4)) { if (main || seen) beside(e, a, sill); continue; }
      // (one by the wall's end has no room for a canopy, but gets down all the same)
      if (!seen && !roof) { if (main && low) up(e, a, room); continue; }
      if (!main && !seen) { // (the shader draws that one's door)
        w.block(a - 1, a + 1, -0.6, 2.5, 0, 0.06, DARK);
        for (const f of STAIR_GLASS) w.pane(a + f.x0, a + f.x1, f.y0, f.y1, f.out, f.glass!);
      }
      if (roof) w.block(a - hw - 0.2, a + hw + 0.2, over + 0.07, over + 0.23, 0, 1.3, chance(id, 'canopy') < 0.5 ? DARK : CONCRETE);
      if (seen ? low : rise(e, a) < 0.1) up(e, a, seen ? room : hw, sill);
    }
    const look = balconyLook(id, !!b.balconies);
    /** One with its door, towards one end. */
    const balcony = ({ e, a, hw, y, deep, key }: Balcony, rail: Color, roof?: number) => {
      const d = Math.min(1.11, hw - 0.44);
      blockBalcony(e.w, a, hw, y, deep, rail, look, roof, stacks.length * (levels - 1) > MANY);
      e.w.rect(a + d - 0.39, a + d + 0.39, y, y + 2.15, 0.02, LIGHT);
      e.w.pane(a + d - 0.31, a + d + 0.31, y + 0.1, y + 2.07, 0.03, chance(id, key));
    };
    // balconies, in stacks, on the other long sides (or over the entrances' wall, between the doors)
    const rail = new Color(weighted([['#e9e7e0', 3], ['#8f9ba0', 2], ['#a65a44', 1], ['#6f8a6a', 1], ['#c9a25a', 1], ['#4b5156', 2]], chance(id, 'rail')));
    const seen = b.balconies && seenStacks(b, walls), stacks = seen ?? stacksOf(b, f, walls, at, free), low = patiosAt(b, stacks, rise);
    // the top one has a little roof, on its posts
    const roof = !seen && chance(id, 'broof') < 0.5 ? top - 0.25 : undefined;
    for (const q of balconiesIn(b, f, stacks, rise)) balcony(q, new Color(q.colour ?? rail), q.top ? roof : undefined);
    if (roof !== undefined) for (const { e, a, hw } of stacks) {
        e.w.block(a - hw - 0.05, a + hw + 0.05, top - 0.25, top - 0.17, 0, 1.4, STEEL);
    }
    // on the ground floor a door out to a patio of slabs
    for (const { e, i, a, hw } of low) {
      const g = rise(e, a);
      for (const s of new Set([m, solid])) e.w.block(a - hw, a + hw, g - 0.5, g + 0.06, 0, PATIO, CONCRETE, s);
      e.w.rect(a + 0.72, a + 1.5, 0, 2.15, 0.02, LIGHT);
      e.w.pane(a + 0.8, a + 1.42, 0.1, 2.07, 0.03, chance(id, `bd${e.i}:${i}:0`));
    }
    // downpipes: one at each corner, and between the windows of a long wall
    const pipe = chance(id, 'pipe') < 0.5 ? LIGHT : STEEL;
    for (const e of walls) {
      if (e.L < 5) continue;
      const said = f.blind?.has(e.i);
      const bays = Math.max(1, Math.floor(e.L / 2.7 + 0.5)), bay = e.L / bays;
      for (const a of [0.22, ...Array.from({ length: said ? 0 : Math.ceil(bays / 7) - 1 }, (_, k) => bay * Math.round((bays * (k + 1)) / Math.ceil(bays / 7)))])
        if (free(e, a, 0.3) && !stacks.some((q) => q.e === e && Math.abs(q.a - a) < q.hw + 0.15) && !(e === door && at.some((q) => Math.abs(q - a) < 1.5))) downpipe(e.w, a, Math.min(0, rise(e, a)) - 0.1, top - 0.05, pipe);
    }
  } else if (style === FacadeStyle.Industrial) {
    worksDetails(m, b, walls, door, door ? bayAt(door.L, door.L * (f.doorAt ?? 0.5), bayWidth(style)) : 0, { free, rise }, up, solid);
  } else if (b.kind === 'barn' && !b.openings && !b.garageDoor) {
    for (const g of barnGates(b, walls, door, door ? bayAt(door.L, door.L * (f.doorAt ?? 0.5), bayWidth(style)) : 0, { free, rise })) {
      const low = rise(g.e, g.a);
      barnGate(g, low, wall);
      if (low < -0.15) ramp(g.e.w, g.a, g.hw + 0.2, low, solid);
    }
  } else if (style === FacadeStyle.Office || style === FacadeStyle.Shop) {
    backDoors(b, style, walls, door, wall, { free, rise }, up, shop);
    if (!door || bare) return;
    // a canopy over the entrance, on posts
    const a = bayAt(door.L, door.L * (f.doorAt ?? 0.5), bayWidth(style)), hw = Math.min(2.6, a - 0.2, door.L - a - 0.2);
    if (hw > 1.2 && top > 3.2 && free(door, a, 2.4) && free(door, a - hw, 2.2) && free(door, a + hw, 2.2)) {
      const y = Math.min(2.95, top - 0.4);
      door.w.block(a - hw, a + hw, y, y + 0.24, 0, 2.2, chance(id, 'canopy') < 0.5 ? DARK : LIGHT);
      if (style === FacadeStyle.Shop && b.area >= 200 && y + 0.8 < top + 0.4) plate(door.w, id, a, Math.min(1.7, hw), y + 0.24, 2.18);
      if (hw > 1.8) for (const s of new Set([m, solid]))
        for (const d of [-1, 1]) door.w.block(a + d * (hw - 0.3) - 0.06, a + d * (hw - 0.3) + 0.06, -1.2, y, 1.9, 2.02, STEEL, s);
    }
  }
}
