// What lies and hangs at a home's front door besides its lamp: a mat or a grate on the landing, and its number on the wall where the map knows its
// address; none is made up. At a stairwell door of flats a grate and an entry phone. Which mat follows from the house's id. In the buildings' own mesh, a few triangles each.
import { Color } from 'three';
import { outOfStairs } from './block-details.ts';
import { byDoor, byStairs, lampSide } from './door-lamps.ts';
import { FacadeStyle } from './facade.ts';
import { frameBox, type LocalFrame } from './hand.ts';
import { outOfDoor, type HouseSite } from './house-details.ts';
import { chance } from './house-look.ts';
import { buildingFacade, type BuildingOptions, type WallFacade } from './massing.ts';
import type { MeshBuilder } from './mesh-builder.ts';
import { PLATE, numberPlate, plateWide } from './number-plate.ts';
import { plainStyle } from './seen-facade.ts';
import type { GenBuilding } from './types.ts';

const COIR = new Color('#8a6a44'), EDGE = new Color('#2f2c2a'), RUBBER = new Color('#3a3b3c'), ZINC = new Color('#a3a8aa'), GAP = new Color('#4a4e50');
/** Of the landings, so many have a mat of coir, so many a rubber one, so many a grate; the rest nothing. */
const KINDS = [0.4, 0.62, 0.88];
/** The number's middle over the threshold, and how far from the door's frame its plate begins (m). */
const UP = 1.62, BESIDE = 0.16;

/** The number in an address, "Eriksgatan 25B" 25B; null when it has none, or several, or a letter there is no figure for. */
export const numberIn = (address: string | undefined) => { const n = / (\d{1,3}) ?([A-Da-d]?)$/.exec(address ?? ''); return n && !/[,-]/.test(address!) ? n[1]! + n[2]!.toUpperCase() : null; };

/** A mat before a door in its frame `d`, on a landing `on` over the floor: 0 of coir, 1 of rubber, 2 a grate; `w`: half its width. */
function mat(m: MeshBuilder, d: LocalFrame, on: number, kind: number, w: number) {
  const o0 = 0.12, o1 = kind === 2 ? 0.58 : 0.54, y = on + 0.012;   // (thin: the door opens over it)
  frameBox(m, d, -w, w, o0, o1, on - 0.01, y, kind === 0 ? EDGE : kind === 1 ? RUBBER : ZINC, { under: false });
  const strip = (a0: number, a1: number, p0: number, p1: number, c: Color) => m.quad(d.P(a0, p0, y + 0.004), d.P(a1, p0, y + 0.004), d.P(a1, p1, y + 0.004), d.P(a0, p1, y + 0.004), c, d.N(0, 0, 1));
  if (kind === 0) return strip(-w + 0.035, w - 0.035, o0 + 0.035, o1 - 0.035, COIR);
  // (a grate's bars, a rubber mat's grooves)
  for (let i = 0, n = Math.round(w / 0.065); i < n; i++) { const a = -w + ((i + 0.5) * 2 * w) / n; strip(a - 0.035, a + 0.035, o0 + 0.04, o1 - 0.04, kind === 1 ? EDGE : GAP); }
}

/** An entry phone on the wall: a steel plate with what one speaks to and its rows of buttons. */
function phone(m: MeshBuilder, d: LocalFrame, a: number, y: number) {
  frameBox(m, d, a - 0.065, a + 0.065, 0, 0.02, y - 0.14, y + 0.14, ZINC);
  const on = (x0: number, x1: number, y0: number, y1: number, c: Color) => m.quad(d.P(a + x0, 0.024, y + y0), d.P(a + x1, 0.024, y + y0), d.P(a + x1, 0.024, y + y1), d.P(a + x0, 0.024, y + y1), c, d.N(0, 1, 0));
  on(-0.04, 0.04, 0.055, 0.11, GAP);
  for (const k of [0, 1, 2]) on(-0.04, 0.04, -0.11 + k * 0.05, -0.08 + k * 0.05, PLATE);
}
/** How high over the threshold it hangs, and its middle from the door's frame (m). */
const PHONE = 1.35, OFF = 0.3;

/** Those of a block of flats. Its number only where it has one door and one number: which of several is whose the map doesn't say. */
function atStairs(m: MeshBuilder, b: GenBuilding, f: WallFacade, site: HouseSite, bare?: (x: number, z: number) => boolean) {
  const doors = byStairs(b, f, site), number = doors.length === 1 ? numberIn(b.address) : null;
  for (const h of doors) {
    if (bare?.(h.x, h.z)) continue;
    const rise = (site.groundAt?.(h.x + h.nx * 0.8, h.z + h.nz * 0.8) ?? b.base) - b.base, on = outOfStairs(h, rise)[0]!.y;
    if (on !== null) mat(m, h.d, on, 2, 0.6);
    const s = chance(b.id, 'phone side') < 0.5 ? 1 : -1, a = [s, -s].map((q) => q * (h.half + OFF)).find((q) => h.free(q, PHONE));
    if (a !== undefined) phone(m, h.d, a, h.sill + PHONE);
    if (number) sign(m, h, number, a === undefined ? 1 : -Math.sign(a), a);
  }
}
/** The number on the wall by a door, on side `side` if it can, else on the other; there over or under what hangs at `other`. */
function sign(m: MeshBuilder, h: NonNullable<ReturnType<typeof byDoor>>, text: string, side: number, other: number | undefined, shift = 0.34) {
  const off = h.half + BESIDE + plateWide(text) / 2, a = [side * off, -side * off].find((q) => h.free(q, UP));
  if (a !== undefined) numberPlate(m, h.d, a, h.sill + (other !== undefined && Math.sign(a) === Math.sign(other) ? UP + shift : UP), text);
}

/** Draws what is at the front door of `b` in `m`, or at its stairwells' doors. `bare`: where a shop has a front of its own. */
export function doorStep(m: MeshBuilder, b: GenBuilding, opts: BuildingOptions, site: HouseSite, bare?: (x: number, z: number) => boolean) {
  const f = buildingFacade(b, opts);
  if (f && plainStyle(f.style) === FacadeStyle.Apartments) return atStairs(m, b, f, site, bare);
  const h = f && byDoor(b, f);
  if (!f || !h || bare?.(h.x, h.z)) return;
  const on = outOfDoor(b, f, site)?.[0]?.y, kind = KINDS.findIndex((k) => chance(b.id, 'door mat') < k), number = numberIn(b.address), lamp = lampSide(b, h);
  if (on != null && kind >= 0) mat(m, h.d, on, kind, kind === 2 ? 0.42 : 0.36);
  // (on the side the lamp isn't, else under the lamp)
  if (number) sign(m, h, number, lamp === undefined ? 1 : -Math.sign(lamp), lamp, -0.14);
}
