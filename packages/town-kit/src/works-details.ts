// What makes a made-up works more than a tall blind box: gates along its long side and now and then in another wall, steel doors with a
// lamp over them, a stripe under the roof, downpipes, and offices with ordinary windows at one end of the front. What it is all a guess
// at: a works in any small Swedish town. All from the building's id. Used by block-details.ts.
import { Color } from 'three';
import type { MeshBuilder } from './mesh-builder.ts';
import type { GenBuilding } from './types.ts';
import type { Wall } from './hand.ts';
import { FacadeStyle, bayWidth } from './facade.ts';
import { chance, weighted } from './house-look.ts';
import type { LowerWall } from './large-buildings.ts';

const STEEL = new Color('#6f7477'), DARK = new Color('#2c2f31'), LIGHT = new Color('#c9cbca'), FRAME = new Color('#e4e4df'), LAMP = new Color('#d9d6c8');

export type WorksWall = { i: number; L: number; w: Wall };
/** A gate in wall `e`: its middle along it, its foot over the floor, its height; `dock`: a lorry backs up to it. */
export type Gate = { e: WorksWall; a: number; y: number; h: number; dock: boolean };
/** What the walls ask of the place: is (a, out) before wall `e` free, and how high the ground there lies over the floor. */
export type Around = { free: (e: WorksWall, a: number, out: number) => boolean; rise: (e: WorksWall, a: number) => number };

/** Half how wide a gate is, frame and all, and half an ordinary door (m). */
export const GATE = 1.75;
const DOOR = 0.5;

/** The gates of a works besides the one the shader draws in wall `door`. */
export function worksGates(b: GenBuilding, walls: readonly WorksWall[], door: WorksWall | undefined, { free, rise }: Around): Gate[] {
  const out: Gate[] = [], id = b.id, top = b.height;
  const long = walls.filter((e) => e !== door && e.L > 14 && free(e, e.L / 2, 3)).sort((p, q) => q.L - p.L)[0];
  if (long && b.area > 400 && chance(id, 'dock') < 0.8) {
    const n = Math.min(6, Math.max(2, Math.round(long.L / 14))), dock = chance(id, 'dockh') < 0.5;
    for (let i = 0; i < n; i++) {
      const a = long.L * (0.15 + (0.7 * (i + 0.5)) / n), y = Math.min(0, rise(long, a)) + (dock ? 1.1 : 0.05);
      if (free(long, a, 2)) out.push({ e: long, a, y, h: Math.min(3.4, top - y - 0.6), dock });
    }
  }
  // one in the gables and the other walls, now and then
  for (const e of walls) {
    if (e === door || e === long || e.L < 9 || b.area < 250 || chance(id, `gate${e.i}`) > 0.45) continue;
    const a = e.L * (0.3 + 0.4 * chance(id, `gatea${e.i}`)), g = rise(e, a);
    if (g < -0.6 || g > 0.4 || !free(e, a, 2) || !free(e, a, 6)) continue;
    out.push({ e, a, y: Math.min(0, g) + 0.05, h: Math.min(3.8, top - 0.9), dock: false });
  }
  return out;
}

/** Draws them all. `mid`: where along `door` the shader's own gate stands; `up`: steps up to a door. */
export function worksDetails(m: MeshBuilder, b: GenBuilding, walls: readonly WorksWall[], door: WorksWall | undefined, mid: number, around: Around, up: (e: WorksWall, a: number, hw: number) => void) {
  const id = b.id, top = b.height, { free, rise } = around, gates = worksGates(b, walls, door, around), col = chance(id, 'dockc') < 0.5 ? LIGHT : new Color('#56789a');
  for (const { e: { w }, a, y, h, dock } of gates) {
    w.block(a - GATE, a + GATE, y - 0.1, y + h + 0.15, 0, 0.08, DARK);
    w.block(a - 1.6, a + 1.6, y, y + h, 0, 0.12, col);
    for (let k = 1; k < 5; k++) w.block(a - 1.6, a + 1.6, y + (h * k) / 5, y + (h * k) / 5 + 0.03, 0, 0.13, DARK);
    if (dock) { for (const s of [-1, 1]) w.block(a + s * 1.4 - 0.15, a + s * 1.4 + 0.15, y - 0.6, y - 0.15, 0, 0.25, DARK); }
    else w.block(a - 2, a + 2, y + h + 0.4, y + h + 0.5, 0, 1.2, STEEL);
  }
  if (b.lower) lowerWalls(b, b.lower, walls, door, mid);
  if (b.area < 120 || top < 3) return;
  // a stripe under the roof's edge, in the firm's colour or a plain one
  const stripe = chance(id, 'stripe') < 0.6 && top > 4 ? new Color(weighted([['#2c2f31', 3], ['#23456b', 3], ['#8c2f27', 2], ['#2f5a3f', 1], ['#d9d9d4', 2]], chance(id, 'stripec'))) : null;
  if (stripe) for (const { w, L } of walls) if (L > 0.5) w.rect(-0.03, L + 0.03, top - 0.75, top - 0.2, 0.03, stripe);
  const offices = door && chance(id, 'office') < 0.65 && b.area > 300 ? officesAt(id, door.L, mid) : null, doors: { e: WorksWall; a: number }[] = [];
  for (const e of walls) {
    const { w, L } = e;
    if (L < 8) continue;
    /** Something of ours, or the shader's gate, stands within `r` m of `a`. */
    const met = (a: number, r: number) => gates.some((g) => g.e === e && Math.abs(g.a - a) < GATE + r) || (e === door && Math.abs(mid - a) < 2 + r) || (e === door && offices !== null && a > offices[0] - r && a < offices[1] + r);
    // steel doors: one in a short wall, one about every 40 m in a long one
    for (let i = 0, n = Math.max(1, Math.round(L / 40)); i < n; i++) {
      const a = [0.12, 0.5, 0.86, 0.3, 0.7].map((k) => (L * (i + k)) / n).find((q) => q > 1 && q < L - 1 && !met(q, DOOR + 0.4) && free(e, q, 1.6)), g = a === undefined ? 0 : rise(e, a);
      if (a === undefined || g < -1.4 || g > 0.25) continue;
      w.block(a - DOOR - 0.07, a + DOOR + 0.07, -0.1, 2.17, 0, 0.05, DARK);
      w.block(a - DOOR, a + DOOR, 0.03, 2.1, 0, 0.08, col);
      w.block(a - 0.14, a + 0.14, 2.42, 2.54, 0, 0.2, LAMP);
      if (g < -0.15) up(e, a, 0.7);
      doors.push({ e, a });
    }
    // downpipes, from the edge of the roof to the ground, between the shader's windows
    const bays = Math.max(1, Math.floor(L / bayWidth(FacadeStyle.Industrial) + 0.5));
    for (let i = 3; i < bays && i < 24; i += 3) {
      const a = (L * i) / bays;
      if (!met(a, 0.3) && !doors.some((d) => d.e === e && Math.abs(d.a - a) < 0.9)) w.block(a - 0.06, a + 0.06, Math.min(0, rise(e, a)) - 0.1, top - 0.2, 0, 0.12, STEEL);
    }
  }
  if (!door || !offices) return;
  const { w } = door, [a0, a1] = offices, n = Math.max(2, Math.round((a1 - a0) / 2.3)), bay = (a1 - a0) / n, two = top > 7.4, wall = chance(id, 'officew') < 0.5 ? new Color('#d8d6cf') : new Color('#8a4a3a');
  const high = Math.min(two ? 6.2 : 3.1, top - 2.05);
  if (high < 2.7) return;
  w.block(a0, a1, -0.1, high, 0, 0.05, wall);
  for (const y of two && high > 5.8 ? [0.95, 4.1] : [0.95]) for (let i = 0; i < n; i++) {
    const a = a0 + bay * (i + 0.5);
    w.block(a - 0.78, a + 0.78, y - 0.06, y + 1.36, 0, 0.09, FRAME);
    w.pane(a - 0.7, a - 0.03, y, y + 1.3, 0.1, chance(id, `ow${i}${y}`));
    w.pane(a + 0.03, a + 0.7, y, y + 1.3, 0.1, chance(id, `ow${i}${y}`));
  }
}

/** The lower part of the walls of brick or of concrete elements, a hand's breadth out, round the gate the shader draws in `door` at `mid` (the others stand out over it). */
function lowerWalls(b: GenBuilding, { of, colour, h }: LowerWall, walls: readonly WorksWall[], door: WorksWall | undefined, mid: number) {
  const col = new Color(colour), foot = (b.ground ?? b.base) - b.base - 0.4, seed = chance(b.id, 'lowers');
  for (const e of walls) for (const [a0, a1] of e === door ? [[0, mid - 1.95], [mid + 1.95, e.L]] as const : [[0, e.L]] as const) {
    if (a1 - a0 < 0.1) continue;
    // (elements some six metres long and one and a half high, as whole ones as the wall takes, their joints from the ground's floor up)
    const n = Math.max(1, Math.round((a1 - a0) / 6)), pw = (a1 - a0) / n, ph = h / Math.max(1, Math.round(h / 1.5)), sunk = Math.ceil(-foot / ph) * ph;
    e.w.rect(a0, a1, foot, h, 0.025, col, of === 'brick' ? (a, y) => [a, y, e.L, -1, FacadeStyle.Brick, 3, h, seed] : (a, y) => [a - a0, y + sunk, pw, ph, FacadeStyle.Panels, 3, h + sunk, seed]);
    // (its upper edge)
    e.w.m.quad(e.w.at(a0, h, 0), e.w.at(a1, h, 0), e.w.at(a1, h, 0.025), e.w.at(a0, h, 0.025), col, [0, 1, 0]);
  }
}

/** Where along the front the offices are, off its own gate at `mid`; null where there is no room. */
function officesAt(id: string, L: number, mid: number): [number, number] | null {
  const left = mid - 2.6, right = L - mid - 2.6, first = chance(id, 'officeside') < 0.5 ? left : right, room = Math.max(first, 0) > 6 ? first : Math.max(left, right), long = Math.min(16, room - 0.6, Math.max(6, L * 0.35));
  return long < 5 ? null : room === left ? [0.4, 0.4 + long] : [L - 0.4 - long, L - 0.4];
}
