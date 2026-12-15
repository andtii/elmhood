// What makes a generated house a home: a chimney, downpipes, dormers, and at the front door steps
// with a porch roof. All from the house's id. `solid` gets what you can walk into or stand on.
import { Color } from 'three';
import type { MeshBuilder } from './mesh-builder.ts';
import type { GenBuilding, XZ } from './types.ts';
import type { WallFacade } from './massing.ts';
import type { RoofPart } from './wings.ts';
import { FacadeStyle } from './facade.ts';
import { LocalFrame, dormer, frameBox } from './hand.ts';
import { chance, type HouseLook } from './house-look.ts';

const BRICK = new Color('#8f5f50'), PLASTER = new Color('#c9c4b8'), METAL = new Color('#303235');
const STONE = new Color('#8f8c86'), CONCRETE = new Color('#a3a19b'), TIMBER = new Color('#8a7256');

/** Box without the bottom. */
const box = frameBox;

/** The door the shader draws on the wall `edge`: how far along it (building-material.ts snaps it to the middle of a window bay). */
export function doorAlong(L: number, at: number, spacing = 3) {
  const bay = L / Math.max(1, Math.floor(L / spacing + 0.5));
  return (Math.floor((L * at) / bay) + 0.5) * bay;
}

/** The front door of a house: its threshold's middle, and the unit normal out of the wall. */
export function frontDoor(b: GenBuilding, f: WallFacade): { x: number; z: number; nx: number; nz: number; room: number } | null {
  const i = f.doorEdge ?? -1;
  if (i < 0) return null;
  const ring = b.footprint, [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
  const L = Math.hypot(bx - ax, bz - az);
  if (L < 2.2) return null;
  let area = 0;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) area += ring[j][0] * ring[k][1] - ring[k][0] * ring[j][1];
  const s = Math.sign(area), d = doorAlong(L, f.doorAt ?? 0.5), ux = (bx - ax) / L, uz = (bz - az) / L;
  return { x: ax + ux * d, z: az + uz * d, nx: uz * s, nz: -ux * s, room: Math.min(d, L - d) };
}

export type HouseSite = {
  /** the ground's height */
  groundAt?: (x: number, z: number) => number;
  /** whether something else (another house, a street) stands there */
  taken?: (x: number, z: number) => boolean;
};

export function addHouseDetails(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, look: HouseLook, parts: RoofPart[] | null, f: WallFacade, site: HouseSite = {}) {
  const id = b.id, top = b.base + b.height;
  const main = parts?.[0];
  const fr = main && new LocalFrame(main.cx, main.cz, main.angle, b.base);
  const midU = main ? (main.u0 + main.u1) / 2 : 0, len = main ? main.u1 - main.u0 : 0;
  if (main && fr) {
    // chimney
    if (b.chimney ?? chance(id, 'chimney') < 0.88) {
      const u = midU + (chance(id, 'cu') - 0.5) * len * 0.5, v = (chance(id, 'cv') - 0.5) * main.W * 0.35;
      const col = look.style === FacadeStyle.BrickHouse || chance(id, 'cc') < 0.5 ? BRICK : chance(id, 'cc') < 0.75 ? PLASTER : METAL;
      const hw = chance(id, 'cw') < 0.3 ? 0.48 : 0.32, t = b.height + main.h + 0.75;
      box(m, fr, u - hw, u + hw, v - 0.28, v + 0.28, b.height + main.h * 0.55, t, col);
      box(m, fr, u - hw - 0.06, u + hw + 0.06, v - 0.34, v + 0.34, t, t + 0.07, METAL);
    }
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
    // a dormer or two in a storey-and-a-half house's roof
    const dormers = b.dormers ?? (look.type === 'attic' && !b.row && chance(id, 'dormer') < 0.45 ? (len > 12 && chance(id, 'dtwo') < 0.5 ? 2 : 1) : 0);
    if (dormers > 0 && main.h > 2.5 && len > 8) {
      const roof = { u0: main.u0, u1: main.u1, W: main.W, eave: b.height, ridge: b.height + main.h, colour: look.roof, under: look.trim };
      // seen ones (looks.ts) sit on the side the front door faces
      const door0 = b.dormers !== undefined ? frontDoor(b, f) : null;
      const [ox, , oz] = fr.P(0, 0, 0), [vx, , vz] = fr.P(0, 1, 0);
      const side = door0 ? ((vx - ox) * door0.nx + (vz - oz) * door0.nz >= 0 ? 1 : -1) : chance(id, 'dside') < 0.5 ? -1 : 1, two = dormers === 2 && len > 10;
      const ridge = b.height + Math.min(main.h * 0.86, 2.75), hw = 0.95;
      for (const du of two ? [-len / 5, len / 5] : [0]) {
        const w = dormer(m, fr, roof, { u: midU + du, side, halfWidth: hw, inset: 0.35, eave: ridge - 0.75, ridge, over: 0.25, front: 0.25, colour: look.roof, under: look.trim, wall: look.wall, seed: f.seed });
        const yb = b.height + (0.35 * main.h) / main.W;
        w.window(hw, yb + 0.25, 1.0, ridge - 0.75 - yb - 0.35, { casing: look.trim, sash: look.trim, transom: null, crown: false, seed: chance(id, `dw${du}`) });
        w.done();
      }
    }
  }

  // the front door: steps, and a roof over them
  const door = frontDoor(b, f);
  if (!door || look.type === 'two' && b.row && b.area < 45) return;
  const { x, z, nx, nz } = door;
  // a: along the wall, o: out from it
  const d = new LocalFrame(x, z, Math.atan2(nz, nx) - Math.PI / 2, b.base);
  const at = (a: number, o: number): XZ => { const [px, , pz] = d.P(a, o, 0); return [px, pz]; };
  const clear = (w: number, o: number) => !site.taken || [-w, 0, w].every((a) => [0.5, o * 0.6, o].every((k) => !site.taken!(...at(a, k))));
  const SILL = 0.3; // the shader's door stands this high over the floor
  const room = door.room - 0.15;
  const ground = (o: number) => { const [px, pz] = at(0, o); return (site.groundAt?.(px, pz) ?? b.ground ?? b.base) - b.base; };
  // a porch as seen (looks.ts) picks the kind the chance would: gabled < 0.35 < flat on posts < 0.55 < hung < 0.72 < steps
  const kind = b.porch ? { gabled: 0.1, flat: 0.45, hung: 0.6, steps: 0.9 }[b.porch] : chance(id, 'porch');
  const hw = Math.min(room, kind < 0.35 ? 1.35 : 0.95);
  if (hw < 0.6 || !clear(hw, 0.9)) return;
  const deep = clear(hw, 2.2) ? 1.35 : 0.8;
  const rise = SILL - ground(deep + 0.4);
  if (rise > 2.2) return; // a hillside: the door is somewhere else
  const low = Math.min(ground(0.3), ground(deep + 1.2)) - 0.4;
  const stone = look.style === FacadeStyle.BrickHouse ? CONCRETE : chance(id, 'stone') < 0.6 ? STONE : TIMBER;
  for (const s of [m, solid]) {
    box(s, d, -hw, hw, 0, deep, low, SILL, stone);
    const n = Math.ceil(rise / 0.19) - 1;
    const sw = Math.min(hw, 0.75);
    for (let i = 1; i <= n; i++) box(s, d, -sw, sw, deep + (i - 1) * 0.3, deep + i * 0.3, low, SILL - (rise * i) / (n + 1), stone);
    if (m === solid) break;
  }
  if (deep < 1 || b.height < 2.9) return;
  const y0 = 2.62, yMax = b.height - 0.12; // over the door's casing, under the eaves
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
      // railing along the side
      const rail = s * (hw - 0.03);
      box(m, d, rail - 0.03, rail + 0.03, 0, deep - 0.08, SILL + 0.82, SILL + 0.9, look.trim);
      for (let o = 0.1; o < deep - 0.15; o += 0.13) box(m, d, rail - 0.02, rail + 0.02, o - 0.02, o + 0.02, SILL, SILL + 0.82, look.trim);
      solid.quad(d.P(rail, 0, SILL), d.P(rail, deep, SILL), d.P(rail, deep, SILL + 0.9), d.P(rail, 0, SILL + 0.9), look.trim);
    }
    m.tri(d.P(-hw, deep + 0.12, y0), d.P(hw, deep + 0.12, y0), d.P(0, deep + 0.12, y0 + rh - 0.1), look.wall, d.N(0, 1, 0));
  } else if (kind < 0.72) {
    // a flat roof over the steps, on posts or hung from the wall
    const t = Math.min(y0 + 0.12, yMax);
    box(m, d, -hw - 0.15, hw + 0.15, 0, deep + 0.1, t - 0.16, t, look.trim);
    if (kind < 0.55) for (const s of [-1, 1]) box(m, d, s * hw - 0.05, s * hw + 0.05, deep - 0.12, deep - 0.02, SILL, t - 0.16, look.trim);
  }
}
