// What makes a generated house a home: a chimney, downpipes, dormers, and at the front door steps
// with a porch roof. All from the house's id. `solid` gets what you can walk into or stand on.
import { Color } from 'three';
import type { MeshBuilder } from './mesh-builder.ts';
import type { GenBuilding, XZ } from './types.ts';
import type { WallFacade } from './massing.ts';
import type { RoofPart } from './wings.ts';
import { FacadeStyle, bayWidth, type Taken } from './facade.ts';
import { LocalFrame, Wall, dormer, frameBox } from './hand.ts';
import { chance, houseLook, type HouseLook } from './house-look.ts';
import { addVents, addRoofWindows, addSolar, dormersAt, frontSeen, ridgeAt, slopeSide, type Busy } from './house-extras.ts';
import { sideSteps } from './parts/side-steps.ts';
import { boardTop } from './boards.ts';
import { bar } from './yard.ts';

const BRICK = new Color('#8f5f50'), PLASTER = new Color('#c9c4b8'), METAL = new Color('#303235');
/** What a seen chimney's `colour: 'metal'` is: black sheet metal. */
const CLAD = new Color('#26282b');
const STONE = new Color('#8f8c86'), CONCRETE = new Color('#a3a19b'), TIMBER = new Color('#8a7256'), TIMBER_SIDE = new Color('#75604a');

/** Box without the bottom. */
const box = frameBox;

/** A railing in the door's frame from (a0, o0) to (a1, o1), along the wall or out from it: a handrail whose top is `h` over the floor at `y`, balusters under it. */
function railing(m: MeshBuilder, d: LocalFrame, a0: number, o0: number, a1: number, o1: number, y: number, h: number, col: Color) {
  const L = Math.hypot(a1 - a0, o1 - o0), ua = (a1 - a0) / L, uo = (o1 - o0) / L, ta = Math.abs(uo) * 0.03, to = Math.abs(ua) * 0.03;
  box(m, d, Math.min(a0, a1) - ta, Math.max(a0, a1) + ta, Math.min(o0, o1) - to, Math.max(o0, o1) + to, y + h - 0.08, y + h, col);
  for (let q = 0.1; q < L - 0.07; q += 0.13) {
    const a = a0 + ua * q, o = o0 + uo * q;
    box(m, d, a - 0.02, a + 0.02, o - 0.02, o + 0.02, y, y + h - 0.08, col);
  }
}

/** A point by a front door: along the wall, out from it, and how high (m). */
type At = readonly [a: number, o: number, y: number];
/** A railing of iron tubes at a flight of steps (looks.ts `stepRail`): along each of `runs`, level at a landing and sloping down a flight, a handrail, a tube
 *  half way up and a post at each end. */
export function stepRails(m: MeshBuilder, solid: MeshBuilder, d: LocalFrame, runs: readonly (readonly [At, At])[], col: Color) {
  const H = 0.9, stood = new Set<string>();
  for (const [p, q] of runs) {
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.15) continue;
    for (const [h, r] of [[H, 0.022], [H / 2, 0.014]] as const) bar(m, d.P(p[0], p[1], p[2] + h), d.P(q[0], q[1], q[2] + h), r, col, 4);
    for (const e of [p, q]) {
      const k = e.map((v) => v.toFixed(2)).join();
      if (e[1] > 0.1 && !stood.has(k)) bar(m, d.P(e[0], e[1], e[2] - 0.05), d.P(e[0], e[1], e[2] + H), 0.02, col, 4);
      stood.add(k);
    }
    solid.quad(d.P(p[0], p[1], p[2]), d.P(q[0], q[1], q[2]), d.P(q[0], q[1], q[2] + H), d.P(p[0], p[1], p[2] + H), col);
  }
}

const PANE = new Color('#1d2629');

/** A glazed wall from (a0, o0) to (a1, o1) in the door's frame: boards to 0.85 m, panes over them to y1. */
function glazed(m: MeshBuilder, d: LocalFrame, a0: number, o0: number, a1: number, o1: number, y0: number, y1: number, look: HouseLook) {
  const L = Math.hypot(a1 - a0, o1 - o0);
  if (L < 0.3) return;
  const ua = (a1 - a0) / L, uo = (o1 - o0) / L, t = 0.04;
  const seg = (p: number, q: number, lo: number, hi: number, c: Color, th: number) => {
    const pa = a0 + ua * p, po = o0 + uo * p, qa = a0 + ua * q, qo = o0 + uo * q;
    box(m, d, Math.min(pa, qa) - th, Math.max(pa, qa) + th, Math.min(po, qo) - th, Math.max(po, qo) + th, lo, hi, c);
  };
  const sill = y0 + 0.85;
  seg(0, L, y0, sill, look.wall, t);
  seg(0, L, sill, y1, PANE, 0.015);
  seg(0, L, sill - 0.02, sill + 0.06, look.trim, t + 0.01);
  seg(0, L, y1 - 0.1, y1, look.trim, t + 0.01);
  const n = Math.max(1, Math.round(L / 0.7));
  for (let i = 0; i <= n; i++) { const p = (L * i) / n; seg(Math.max(0, p - 0.04), Math.min(L, p + 0.04), sill, y1, look.trim, t); }
}

/** A shed dormer (släpkupa): a wide box whose roof falls gently to the front, its front wall in from
 *  the eaves, on the main roof's `side`; `top` is the walls' top over the frame's base. */
function shedDormer(m: MeshBuilder, fr: LocalFrame, main: RoofPart, top: number, u: number, side: number, hw: number, look: HouseLook, seed: number, wseed: number, wall = look.wall) {
  const k = main.h / main.W, d0 = 0.55;
  const V = (d: number) => side * (main.W - d);
  const yb = top + d0 * k, yt = Math.min(top + main.h - 0.45, yb + 1.55);
  if (yt - yb < 1.0) return;
  const yr = yt + 0.25, dr = (yr - top) / k; // the roof's back edge, on the main roof
  const fw = side < 0 ? new Wall(m, fr, u + hw, V(d0), -1, 0, 0, -1, 2 * hw) : new Wall(m, fr, u - hw, V(d0), 1, 0, 0, 1, 2 * hw);
  fw.boards(0, 2 * hw, yb, yt, wall, seed);
  fw.window(hw, yb + 0.3, Math.min(2 * hw - 0.9, 2.6), yt - yb - 0.55, { casing: look.trim, sash: look.trim, transom: null, crown: false, seed: wseed });
  fw.done();
  const P = fr.P;
  for (const e of [-1, 1]) {
    const ue = u + e * hw, dt = (yt - top) / k;
    m.tri(P(ue, V(d0), yb), P(ue, V(d0), yt), P(ue, V(dt), yt), wall, fr.N(e, 0, 0));
    m.tri(P(ue, V(d0), yt), P(ue, V(d0), yb), P(ue, V(dt), yt), wall, fr.N(-e, 0, 0));
    m.quad(P(ue, V(d0), yt), P(ue, V(dr), yr), P(ue, V(dt), yr - 0.02), P(ue, V(dt), yt), wall, fr.N(e, 0, 0));
  }
  const o = 0.18, kk = (yr - yt) / (dr - d0);
  m.quad(P(u - hw - o, V(d0 - 0.3), yt - 0.3 * kk + 0.08), P(u + hw + o, V(d0 - 0.3), yt - 0.3 * kk + 0.08), P(u + hw + o, V(dr), yr + 0.08), P(u - hw - o, V(dr), yr + 0.08), look.roof, fr.N(0, side * kk, 1));
  frameBox(m, fr, u - hw - o, u + hw + o, Math.min(V(d0 - 0.32), V(d0 - 0.2)), Math.max(V(d0 - 0.32), V(d0 - 0.2)), yt - 0.3 * kk - 0.12, yt - 0.3 * kk + 0.08, look.trim);
}

/** The door the shader draws on the wall `edge`: how far along it (building-material.ts snaps it to the middle of a window bay). */
export function doorAlong(L: number, at: number, spacing = 3) {
  const bay = L / Math.max(1, Math.floor(L / spacing + 0.5));
  return (Math.floor((L * at) / bay) + 0.5) * bay;
}

/** The front door of a building: its threshold's middle, and the unit normal out of the wall. */
export function frontDoor(b: GenBuilding, f: WallFacade): { x: number; z: number; nx: number; nz: number; room: number; /** how far the wall goes on to each side, as seen with the back to it: left and right in the door's frame (sideSteps) */ along: [number, number] } | null {
  const i = f.doorEdge ?? -1;
  if (i < 0) return null;
  const ring = b.footprint, [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
  const L = Math.hypot(bx - ax, bz - az);
  // (a made-up one needs that much wall; one that was seen, in a veranda's side say, is where it is)
  if (L < 2.2 && f.doorM === undefined) return null;
  let area = 0;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) area += ring[j][0] * ring[k][1] - ring[k][0] * ring[j][1];
  const s = Math.sign(area), d = f.doorM ?? doorAlong(L, f.doorAt ?? 0.5, bayWidth(f.style)), ux = (bx - ax) / L, uz = (bz - az) / L;
  return { x: ax + ux * d, z: az + uz * d, nx: uz * s, nz: -ux * s, room: Math.min(d, L - d), along: s > 0 ? [L - d, d] : [d, L - d] };
}

export type HouseSite = {
  /** the ground's height */
  groundAt?: (x: number, z: number) => number;
  /** whether something else (another house, a street) stands there */
  taken?: Taken;
};

/** How many steps there are under the landing before a door that is `rise` over the ground (a tall flight has fewer, higher ones: triangles). */
const treads = (rise: number) => Math.max(0, Math.ceil(rise / (rise > 1.8 ? 0.25 : 0.19)) - 1);

/** How one gets up to a home's front door: straight out from it, or `beside` it along the wall (`side`; null: nothing fits, or none is needed). */
function wayUp(b: GenBuilding, f: WallFacade, site: HouseSite) {
  const door = frontDoor(b, f);
  if (!door || houseLook(b).type === 'two' && b.row && b.area < 45) return null;
  // (as addHouseDetails has it: under a balcony in the gable there is no other roof)
  const { x, z, nx, nz } = door, porch = f.recessed ? 'steps' : b.porch ?? (b.balconyColour ? 'steps' : undefined);
  // a: along the wall, o: out from it
  const d = new LocalFrame(x, z, Math.atan2(nz, nx) - Math.PI / 2, b.base);
  const at = (a: number, o: number): XZ => { const [px, , pz] = d.P(a, o, 0); return [px, pz]; };
  const clear = (w: number, o: number) => !site.taken || [-w, 0, w].every((a) => [0.5, o * 0.6, o].every((k) => !site.taken!(...at(a, k))));
  const SILL = f.doorY ?? 0.3; // the shader's door stands this high over the floor
  const room = door.room - 0.15;
  const ground = (a: number, o: number) => { const [px, pz] = at(a, o); return (site.groundAt?.(px, pz) ?? b.ground ?? b.base) - b.base; };
  // a porch as seen (looks.ts) picks the kind the chance would: gabled < 0.35 < flat on posts < 0.55 < hung < 0.72 < steps
  const kind = porch ? { gabled: 0.1, flat: 0.45, hung: 0.6, steps: 0.9, veranda: 0.1, glazed: 0.1, balcony: 0.45 }[porch] : chance(b.id, 'porch');
  // an open or glazed veranda (looks.ts): wider and deeper, its floor the porch's
  const veranda = porch === 'veranda' || porch === 'glazed';
  const hw = Math.min(room, veranda ? 2.1 : kind < 0.35 || porch === 'balcony' ? 1.35 : 0.95);
  const up = (deep: number) => SILL - ground(0, deep + 0.4);
  // (the whole flight has to have room, not the landing alone; one that was seen with a porch keeps it)
  const down = (deep: number) => b.front !== undefined && !!b.porch && b.porch !== 'steps' || clear(Math.min(hw, 0.75), deep + treads(up(deep)) * 0.3);
  const deep = veranda && clear(hw, 3.2) ? 2.2 : clear(hw, 2.2) && down(1.35) ? 1.35 : 0.8;
  const rise = up(deep);
  // no room for them straight out, or a tall flight: along the wall
  const never = hw < 0.6 || !clear(hw, 0.9) || rise > 3, tight = never || !down(deep);
  const side = tight ? sideSteps(SILL, (a, o) => !site.taken?.(...at(a, o)), ground, door.along) : null;
  return { d, at, ground, clear, kind, veranda, hw, deep, rise, SILL, beside: never || !!side, side };
}

/** Where one stands at the foot of the steps that go down along the wall from a home's front door, and how far that is from the
 *  door; null when they go straight out, or there are none. Its garden's path begins there. */
export function stepsFoot(b: GenBuilding, f: WallFacade, site: HouseSite): { at: XZ; far: number } | null {
  const w = wayUp(b, f, site);
  if (!w?.side?.way) return null;
  const { way, blocks } = w.side, far = Math.max(...blocks.map(([a0, a1]) => (way > 0 ? a1 : -a0))) + 0.6;
  return { at: w.at(way * far, 0.3), far };
}

/** How one walks out of a home's front door: from right before it over its landing to the foot of its steps, each point with its height
 *  over the floor; null: there is no door. With nothing under the door the last one lies on the ground (`y` null). */
export function outOfDoor(b: GenBuilding, f: WallFacade, site: HouseSite): { x: number; z: number; y: number | null }[] | null {
  const door = frontDoor(b, f);
  if (!door) return null;
  const w = wayUp(b, f, site), step = 0.35;
  if (!w) return [{ x: door.x + door.nx * step, z: door.z + door.nz * step, y: null }];
  const at = (a: number, o: number, y: number | null) => { const [x, z] = w.at(a, o); return { x, z, y }; };
  if (w.side) {
    const { way, hw, deep, blocks } = w.side;
    if (way) return [at(0, step, w.SILL), at(0, deep / 2, w.SILL), at(way * hw, deep / 2, w.SILL), at(way * (Math.max(...blocks.map(([a0, a1]) => (way > 0 ? a1 : -a0))) + 0.3), deep / 2, null)];
    return [at(0, step, w.SILL), at(0, deep, w.SILL), at(0, Math.max(...blocks.map((k) => k[5])) + 0.3, null)];
  }
  if (w.beside || w.rise < 0.08) return [at(0, step, null)];
  return [at(0, step, w.SILL), at(0, w.deep, w.SILL), at(0, w.deep + treads(w.rise) * 0.3 + 0.3, null)];
}

/** Whether (x, z) lies on a home's front steps, their landing or porch, or within `more` m of them; null: it has none. */
export function onFrontSteps(b: GenBuilding, f: WallFacade, site: HouseSite): ((x: number, z: number, more: number) => boolean) | null {
  const w = wayUp(b, f, site);
  if (!w) return null;
  const [x0, z0] = w.at(0, 0), [ax, az] = w.at(1, 0), [ox, oz] = w.at(0, 1), blocks = w.side?.blocks ?? [];
  const lo = Math.min(-w.hw, ...blocks.map((k) => k[0])), hi = Math.max(w.hw, ...blocks.map((k) => k[1])), far = blocks.length ? 1.5 : w.deep + Math.max(0, Math.ceil(w.rise / 0.19) - 1) * 0.3;
  return (x, z, more) => {
    const a = (x - x0) * (ax - x0) + (z - z0) * (az - z0), o = (x - x0) * (ox - x0) + (z - z0) * (oz - z0);
    return a > lo - more && a < hi + more && o > -more && o < far + more;
  };
}

export function addHouseDetails(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, look: HouseLook, parts: RoofPart[] | null, f: WallFacade, site: HouseSite = {}) {
  // (under a balcony in the gable there is no other roof, unless one was seen)
  if (b.balconyColour && !b.porch) b = { ...b, porch: 'steps' };
  const id = b.id, top = b.base + b.height;
  const main = parts?.[0];
  const fr = main && new LocalFrame(main.cx, main.cz, main.angle, b.base);
  const midU = main ? (main.u0 + main.u1) / 2 : 0, len = main ? main.u1 - main.u0 : 0;
  if (main && fr) {
    // the chimneys as they were seen (looks.ts), else one, or two towards the ends
    const stacks: number[] = [], stack = (u: number, v: number, hw: number, col: Color) => {
      const t = b.height + main.h + 0.75;
      stacks.push(u);
      box(m, fr, u - hw, u + hw, v - 0.28, v + 0.28, b.height + main.h * 0.55, t, col);
      box(m, fr, u - hw - 0.06, u + hw + 0.06, v - 0.34, v + 0.34, t, t + 0.07, METAL);
    };
    const chimneys = b.chimneys ?? (b.chimney ?? chance(id, 'chimney') < 0.88 ? 1 : 0), madeAt = (k: number) => (chimneys === 2 ? midU + (k ? 1 : -1) * len * (0.2 + 0.08 * chance(id, 'cu')) : midU + (chance(id, 'cu') - 0.5) * len * 0.5);
    const v = (chance(id, 'cv') - 0.5) * main.W * 0.35, seen = b.chimneysSeen && frontDoor(b, f);
    if (b.chimneysSeen && seen) b.chimneysSeen.forEach((c, k) => {
      const to = frontSeen(b, seen), hw = Math.min(1.5, c.w ?? 0.7) / 2, room = len / 2 - hw - 0.3;
      const u = c.at === undefined ? madeAt(k) : ridgeAt(b, main, to, c.at);
      stack(Math.max(midU - room, Math.min(midU + room, u)), c.side ? slopeSide(fr, to, c.side === 'front' ? undefined : c.side) * main.W * 0.175 : v, hw, !c.colour ? BRICK : c.colour === 'metal' ? CLAD : new Color(c.colour));
    });
    else for (let k = 0; k < chimneys; k++) stack(madeAt(k), v, chance(id, 'cw') < 0.3 ? 0.48 : 0.32, look.style === FacadeStyle.BrickHouse || chance(id, 'cc') < 0.5 ? BRICK : chance(id, 'cc') < 0.75 ? PLASTER : METAL);
    // downpipes, at two corners across from each other
    for (const s of chance(id, 'pipe') < 0.5 ? [-1, 1] : [1, -1]) {
      const u = s > 0 ? main.u1 - 0.18 : main.u0 + 0.18, v = s * (main.W + 0.07);
      const [x, , z] = fr.P(u, s * main.W, 0);
      if (!b.footprint.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.7)) continue;
      const foot = (b.ground ?? b.base) - b.base - 0.1;
      box(m, fr, u - 0.045, u + 0.045, v - 0.045, v + 0.045, foot, b.height - 0.32, look.trim);
      const a = s * (main.W + 0.45), lo = Math.min(v, a), hi = Math.max(v, a);
      box(m, fr, u - 0.045, u + 0.045, lo, hi, b.height - 0.36, b.height - 0.27, look.trim);
    }
    /** the dormers' places */
    const busy: Busy[] = [];
    // a dormer or two in a storey-and-a-half house's roof
    const dormers = b.dormers ?? (look.type === 'attic' && !b.row && chance(id, 'dormer') < 0.45 ? (len > 12 && chance(id, 'dtwo') < 0.5 ? 2 : 1) : 0);
    const roof = { u0: main.u0, u1: main.u1, W: main.W, eave: b.height, ridge: b.height + main.h, colour: look.roof, under: look.trim };
    /** One dormer: its middle along the ridge (from the ridge's own for its window's seed, `du`), its slope, half its width. */
    const put = (kind: 'gabled' | 'frontis' | 'shed', u: number, side: 1 | -1, hw: number, du: number, colour?: string, balcony = false) => {
      busy.push({ u, hw, side });
      const wall = colour ? new Color(colour) : undefined;
      if (kind === 'shed') return shedDormer(m, fr, main, b.height, u, side, hw, look, f.seed, chance(id, `dw${du}`), wall);
      // (a frontispiece rises from the wall itself)
      const frontis = kind === 'frontis', ridge = b.height + (frontis ? main.h * 0.82 : Math.min(main.h * 0.86, 2.75)), inset = frontis ? 0 : 0.35, eave = frontis ? ridge - hw * 0.55 : ridge - 0.75;
      const w = dormer(m, fr, roof, { u, side, halfWidth: hw, inset, eave, ridge, over: frontis ? 0.35 : 0.25, front: frontis ? 0.3 : 0.25, colour: look.roof, under: look.trim, wall: wall ?? look.wall, seed: f.seed });
      const yb = b.height + (inset * main.h) / main.W;
      // a door out onto the balcony, if there is one, else a window, over the house's own windows
      if (frontis) w.window(hw, b.height + (balcony ? 0.05 : 0.7), balcony ? 0.9 : Math.min(1.5, hw * 0.75), Math.min(eave - b.height - (balcony ? 0.35 : 1.0), balcony ? 2.0 : 1.3), { casing: look.trim, sash: look.trim, transom: null, crown: false, seed: chance(id, `dw${du}`) });
      else w.window(hw, yb + 0.25, Math.min(2 * hw - 0.9, 2.6), ridge - 0.75 - yb - 0.35, { casing: look.trim, sash: look.trim, transom: null, crown: false, seed: chance(id, `dw${du}`) });
      w.done();
    };
    // a broken roof's are always frontispieces
    const broken = b.roof.shape === 'gambrel' && b.roofSeen;
    if (dormers > 0 && main.h > 2.5 && len > 8) {
      // seen ones (looks.ts) sit on the side the front door faces
      const door0 = b.dormers !== undefined ? frontDoor(b, f) : null;
      const [ox, , oz] = fr.P(0, 0, 0), [vx, , vz] = fr.P(0, 1, 0);
      const side = door0 ? ((vx - ox) * door0.nx + (vz - oz) * door0.nz >= 0 ? 1 : -1) : chance(id, 'dside') < 0.5 ? -1 : 1, two = dormers === 2 && len > 10;
      const kind = broken ? 'frontis' : b.dormer ?? 'gabled', at = kind === 'shed' && !two && door0 ? b.dormerAt : undefined;
      const hw = kind === 'frontis' ? Math.min(len * 0.17, 2.3) : kind === 'gabled' ? 0.95 : at ? at.w / 2 : Math.min(two ? len * 0.17 : len * 0.3, 3.2);
      // a single frontispiece stands over the front door (the shader puts the door in a window bay)
      const atDoor = kind === 'frontis' && !two && door0 ? (door0.x - main.cx) * Math.cos(main.angle) + (door0.z - main.cz) * Math.sin(main.angle) - midU : 0;
      const off = Math.abs(atDoor) + hw < len / 2 - 0.5 ? atDoor : 0;
      for (const du of two ? [-len / 5, len / 5] : [off]) put(kind, at ? ridgeAt(b, main, door0!, at.at) : midU + du, side, hw, du, at?.colour, b.porch === 'balcony' && !two);
    }
    // or all of them where they were seen, in whichever slope
    const door1 = b.dormersSeen && main.h > 1.9 ? frontDoor(b, f) : null;
    if (door1) for (const d of dormersAt(b, main, frontSeen(b, door1))) put(broken ? 'frontis' : d.o.kind ?? b.dormer ?? 'gabled', d.u, d.side, d.hw, Math.round(d.u * 10), d.o.colour);
    const front = b.roofWindows || b.solar ? frontDoor(b, f) : null, solar = front && addSolar(m, b, parts!, front, busy);
    if (solar) busy.push(...solar);
    if (front) addRoofWindows(m, b, parts!, front, busy);
    addVents(m, b, look, parts!, busy, stacks);
  }

  // the front door: steps, and a roof over them
  const way = wayUp(b, f, site);
  if (!way) return;
  const { d, ground, clear, kind, veranda, hw, deep, rise, SILL } = way;
  const stone = look.style === FacadeStyle.BrickHouse || b.openings ? CONCRETE : chance(id, 'stone') < 0.6 ? STONE : TIMBER;
  // (of wood: boards along the wall, each step begins with another shade)
  let turn = 0;
  const step = (s: MeshBuilder, a0: number, a1: number, o0: number, o1: number, y0: number, y1: number) => {
    const boards = stone === TIMBER && s === m && s !== solid;
    box(s, d, a0, a1, o0, o1, y0, y1, boards ? TIMBER_SIDE : stone, { top: !boards });
    if (boards) boardTop(s, d, a0, a1, o0, o1, y1, stone, turn++ * 2);
  };
  if (way.beside) {
    for (const s of [m, solid]) { for (const [a0, a1, y0, y1, o0, o1] of way.side?.blocks ?? []) step(s, a0, a1, o0, o1, y0, y1); if (m === solid) break; }
    if (b.stepRail && way.side) {
      const { hw, deep, way: to, blocks } = way.side, o = deep - 0.05, last = blocks[blocks.length - 1]!, foot = last[3], end = to > 0 ? last[1] : last[0], rail = new Color(b.stepRail);
      // (along the wall: round the landing's front and its far end, and down the flight's outer side)
      if (to) stepRails(m, solid, d, [[[-to * (hw - 0.05), 0, SILL], [-to * (hw - 0.05), o, SILL]], [[-to * (hw - 0.05), o, SILL], [to * hw, o, SILL]], [[to * hw, o, SILL], [end, o, foot]]], rail);
      else stepRails(m, solid, d, [-1, 1].flatMap((s) => { const a = s * (hw - 0.05); return [[[a, 0, SILL], [a, deep, SILL]], [[a, deep, SILL], [a, last[5], foot]]] as [At, At][]; }), rail);
    }
    return;
  }
  const low = Math.min(ground(0, 0.3), ground(0, deep + 1.2)) - 0.4;
  for (const s of [m, solid]) {
    step(s, -hw, hw, 0, deep, low, SILL);
    const n = treads(rise);
    const sw = Math.min(hw, 0.75);
    for (let i = 1; i <= n; i++) step(s, -sw, sw, deep + (i - 1) * 0.3, deep + i * 0.3, low, SILL - (rise * i) / (n + 1));
    if (m === solid) break;
  }
  if (b.stepRail && rise > 0.35) {
    const n = Math.ceil(rise / (rise > 1.8 ? 0.25 : 0.19)) - 1, sw = Math.min(hw, 0.75) - 0.05, o = deep - 0.05, own = kind < 0.35 && deep >= 1 && b.height >= 2.9;
    // (a gabled porch or a veranda has its own round the landing)
    stepRails(m, solid, d, [-1, 1].flatMap((s): [At, At][] => [...(own ? [] : [[[s * (hw - 0.05), 0, SILL], [s * (hw - 0.05), o, SILL]], [[s * (hw - 0.05), o, SILL], [s * sw, o, SILL]]] as [At, At][]),
      [[s * sw, o, SILL], [s * sw, deep + n * 0.3, SILL - (rise * n) / (n + 1)]]]), new Color(b.stepRail));
  }
  if (deep < 1 || b.height < 2.9) return;
  const y0 = SILL + 2.32, yMax = b.height - 0.12; // over the door's casing, under the eaves
  if (kind < 0.35) {
    // a gabled porch on two posts
    const rh = Math.min(0.75, yMax + 0.6 - y0);
    for (const s of [-1, 1]) {
      box(m, d, s * hw - 0.06, s * hw + 0.06, deep - 0.14, deep - 0.02, SILL, y0, look.trim);
      const w = hw + 0.2, k = rh / w;
      m.quad(d.P(s * w, 0, y0), d.P(s * w, deep + 0.2, y0), d.P(0, deep + 0.2, y0 + rh), d.P(0, 0, y0 + rh), look.roof, d.N(s * k, 0, 1));
      m.quad(d.P(s * w, 0, y0 - 0.07), d.P(s * w, deep + 0.2, y0 - 0.07), d.P(0, deep + 0.2, y0 + rh - 0.07), d.P(0, 0, y0 + rh - 0.07), look.trim, d.N(-s * k, 0, -1));
      m.quad(d.P(s * w, deep + 0.22, y0 - 0.16), d.P(0, deep + 0.22, y0 + rh - 0.14), d.P(0, deep + 0.22, y0 + rh + 0.03), d.P(s * w, deep + 0.22, y0 + 0.03), look.trim, d.N(0, 1, 0));
      m.quad(d.P(s * w, 0, y0 - 0.12), d.P(s * w, deep + 0.22, y0 - 0.12), d.P(s * w, deep + 0.22, y0), d.P(s * w, 0, y0), look.trim, d.N(s, 0, 0));
      const rail = s * (hw - 0.03);
      if (b.porch === 'glazed') {
        // a glazed veranda: boards to the sill, panes over it in white frames, at the side and the front
        glazed(m, d, rail, 0, rail, deep - 0.02, SILL, y0, look);
        glazed(m, d, rail, deep - 0.02, s * 0.55, deep - 0.02, SILL, y0, look);
        solid.quad(d.P(rail, 0, SILL), d.P(rail, deep, SILL), d.P(rail, deep, y0), d.P(rail, 0, y0), look.trim);
        continue;
      }
      // railing along the side, and on a veranda across the front up to the steps
      railing(m, d, rail, 0, rail, deep - 0.08, SILL, 0.9, look.trim);
      solid.quad(d.P(rail, 0, SILL), d.P(rail, deep, SILL), d.P(rail, deep, SILL + 0.9), d.P(rail, 0, SILL + 0.9), look.trim);
      const near = s * 0.8, far = s * (hw - 0.06), front = deep - 0.08;
      if (veranda && hw > 1.1) {
        railing(m, d, near, front, far, front, SILL, 0.9, look.trim);
        solid.quad(d.P(near, front, SILL), d.P(far, front, SILL), d.P(far, front, SILL + 0.9), d.P(near, front, SILL + 0.9), look.trim);
      }
    }
    m.tri(d.P(-hw, deep + 0.12, y0), d.P(hw, deep + 0.12, y0), d.P(0, deep + 0.12, y0 + rh - 0.1), look.wall, d.N(0, 1, 0));
  } else if (kind < 0.72) {
    // a flat roof over the steps, on posts or hung from the wall
    // a balcony's floor is the upper storey's, just under the eaves
    const t = b.porch === 'balcony' ? yMax + 0.02 : Math.min(y0 + 0.12, yMax);
    box(m, d, -hw - 0.15, hw + 0.15, 0, deep + 0.1, t - 0.16, t, look.trim);
    if (kind < 0.55) for (const s of [-1, 1]) box(m, d, s * hw - 0.05, s * hw + 0.05, deep - 0.12, deep - 0.02, SILL, t - 0.16, look.trim);
    if (b.porch === 'balcony') {
      // a railing round the roof's three open sides, the front's over the corners
      const e = hw + 0.1, o1 = deep + 0.05;
      for (const s of [-1, 1]) railing(m, d, s * e, 0, s * e, o1, t, 0.95, look.trim);
      railing(m, d, -e - 0.03, o1, e + 0.03, o1, t, 0.95, look.trim);
    }
  }
}
