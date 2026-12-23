// What makes a made-up works more than a tall blind box: gates along its long side and now and then in another wall, steel doors with a
// lamp over them, a stripe under the roof, downpipes, and offices with ordinary windows at one end of the front. What it is all a guess
// at: a works in any small Swedish town. All from the building's id. Used by block-details.ts.
import { Color } from 'three';
import type { MeshBuilder } from './mesh-builder.ts';
import { numberPlate, plateWide } from './number-plate.ts';
import type { GenBuilding } from './types.ts';
import { LocalFrame, type Wall } from './hand.ts';
import { FacadeStyle, bayWidth } from './facade.ts';
import { chance } from './house-look.ts';
import { firmColour, ladder, plate } from './hall-roof.ts';
import type { LowerWall } from './large-buildings.ts';

const STEEL = new Color('#6f7477'), DARK = new Color('#2c2f31'), LIGHT = new Color('#c9cbca'), FRAME = new Color('#e4e4df'), LAMP = new Color('#d9d6c8');

export type WorksWall = { i: number; L: number; w: Wall };
/** A gate in wall `e`: its middle along it, half how wide its frame is, its foot over the floor, its height; `dock`: a lorry backs up to it. */
export type Gate = { e: WorksWall; a: number; hw: number; y: number; h: number; dock: boolean };
/** What the walls ask of the place: is (a, out) before wall `e` free, and how high the ground there lies over the floor. */
export type Around = { free: (e: WorksWall, a: number, out: number) => boolean; rise: (e: WorksWall, a: number) => number };

/** Half how wide a gate is, frame and all, a wide one in a large hall, and half an ordinary door (m). */
const GATE = 1.75, WIDE = 2.4, DOOR = 0.5;
/** A store so large (m²) has its docks in a row, so far from middle to middle, along so much of the wall and at most so many. */
const STORE = 2500, PITCH = 4.6, ROW = 0.45, MOST = 10;

/** The gates of a works besides the one the shader draws in wall `door`. */
export function worksGates(b: GenBuilding, walls: readonly WorksWall[], door: WorksWall | undefined, { free, rise }: Around): Gate[] {
  const out: Gate[] = [], id = b.id, top = b.height;
  const wide = b.area > 1500 && top > 5.6 ? WIDE : GATE;
  const long = walls.filter((e) => e !== door && e.L > 14 && free(e, e.L / 2, 3)).sort((p, q) => q.L - p.L)[0];
  if (long && b.area > 400 && chance(id, 'dock') < 0.8) {
    const dock = top > 4.6 && chance(id, 'dockh') < (b.area > STORE ? 0.75 : 0.5), row = dock && b.area > STORE ? Math.min(MOST, Math.floor((long.L * ROW) / PITCH)) : 0;
    const n = row || Math.min(6, Math.max(2, Math.round(long.L / 14))), from = 0.08 + (0.84 - ROW) * chance(id, 'dockrow');
    for (let i = 0; i < n; i++) {
      const a = row ? long.L * from + PITCH * (i + 0.5) : long.L * (0.15 + (0.7 * (i + 0.5)) / n), y = Math.min(0, rise(long, a)) + (dock ? 1.1 : 0.05), hw = dock ? GATE : wide;
      if (free(long, a, 2)) out.push({ e: long, a, hw, y, h: Math.min(dock ? 3 : hw === WIDE ? 4.4 : 3.4, top - y - 0.6), dock });
    }
    // (and one down on the ground beside such a row)
    if (row) {
      const a = [long.L * from + PITCH * row + WIDE + 1.5, long.L * from - WIDE - 1.5].find((q) => q > WIDE + 1 && q < long.L - WIDE - 1 && free(long, q, 2)), g = a === undefined ? 1 : rise(long, a);
      if (a !== undefined && g > -0.6 && g < 0.4) out.push({ e: long, a, hw: wide, y: Math.min(0, g) + 0.05, h: Math.min(4.4, top - 0.9), dock: false });
    }
  }
  // one in the gables and the other walls, now and then
  for (const e of walls) {
    if (e === door || e === long || e.L < 9 || b.area < 250 || chance(id, `gate${e.i}`) > 0.45) continue;
    const a = e.L * (0.3 + 0.4 * chance(id, `gatea${e.i}`)), g = rise(e, a);
    if (g < -0.6 || g > 0.4 || !free(e, a, 2) || !free(e, a, 6)) continue;
    out.push({ e, a, hw: e.L > 12 ? wide : GATE, y: Math.min(0, g) + 0.05, h: Math.min(wide === WIDE ? 4.4 : 3.8, top - 0.9), dock: false });
  }
  // (none so low that nothing goes through)
  return out.filter((g) => g.h > 2);
}

/** Its steel doors: one in a short wall, one about every 40 m in a long one, clear of the gates and the offices. */
export function worksDoors(b: GenBuilding, walls: readonly WorksWall[], door: WorksWall | undefined, mid: number, around: Around): { e: WorksWall; a: number }[] {
  if (b.area < 120 || b.height < 3) return [];
  const { free, rise } = around, gates = worksGates(b, walls, door, around), offices = door ? officesOf(b, door, mid) : null, r = DOOR + 0.4;
  return walls.flatMap((e) => (e.L < 8 ? [] : Array.from({ length: Math.max(1, Math.round(e.L / 40)) }, (_, i, n = Math.max(1, Math.round(e.L / 40))) => {
    const met = (a: number) => gates.some((g) => g.e === e && Math.abs(g.a - a) < g.hw + r) || e === door && (Math.abs(mid - a) < 2 + r || offices !== null && a > offices[0] - r && a < offices[1] + r);
    const a = [0.12, 0.5, 0.86, 0.3, 0.7].map((k) => (e.L * (i + k)) / n).find((q) => q > 1 && q < e.L - 1 && !met(q) && free(e, q, 1.6)), g = a === undefined ? 0 : rise(e, a);
    return a === undefined || g < -1.4 || g > 0.25 ? [] : [{ e, a }];
  }).flat()));
}

/** The gate the shader draws in wall `door` at `mid`, as the others: it gets the same leaf over it. */
const ownGate = (b: GenBuilding, door: WorksWall | undefined, mid: number): Gate[] => (door && door.L > 4.2 ? [{ e: door, a: mid, hw: 2.05, y: 0.03, h: Math.min(4.2, b.height - 0.6) - 0.03, dock: false }] : []);
/** A gate's number is so many times as large as a house's. */
const BIG = 3.2;
/** Where a gate's lamp hangs: under its little roof, over a dock's seal; how high its foot is and how far out from the wall. */
const lampOf = (g: Gate) => ({ y: g.y + g.h + (g.dock ? 0.4 : 0.29), out: g.dock ? 0.14 : 0.55 });
/** Which of the lamps over its gates and steel doors are on in the dark, and where each shines from (along its wall, over the floor, out from it): a guess, by the building's id.
 *  In a row of docks every other one. */
export function worksLamps(b: GenBuilding, walls: readonly WorksWall[], door: WorksWall | undefined, mid: number, around: Around): { e: WorksWall; a: number; y: number; out: number }[] {
  const docks = new Map<WorksWall, number>(), on = (k: string) => chance(b.id, k) < 0.8;
  const gates = [...ownGate(b, door, mid), ...worksGates(b, walls, door, around)].filter((g, i) => { if (!g.dock) return on(`gate lamp ${i}`); const n = docks.get(g.e) ?? 0; docks.set(g.e, n + 1); return n % 2 === 0; });
  return [...gates.map((g) => { const at = lampOf(g); return { e: g.e, a: g.a, y: at.y - 0.05, out: at.out + 0.1 }; }), ...worksDoors(b, walls, door, mid, around).flatMap(({ e, a }, i) => (on(`steel lamp ${i}`) ? [{ e, a, y: 2.38, out: 0.22 }] : []))];
}

/** Draws them all. `mid`: where along `door` the shader's own gate stands; `up`: steps up to a door. */
export function worksDetails(m: MeshBuilder, b: GenBuilding, walls: readonly WorksWall[], door: WorksWall | undefined, mid: number, around: Around, up: (e: WorksWall, a: number, hw: number) => void, solid: MeshBuilder = m) {
  const id = b.id, top = b.height, { free, rise } = around, gates = worksGates(b, walls, door, around), col = chance(id, 'dockc') < 0.5 ? LIGHT : new Color('#56789a');
  const all = [...ownGate(b, door, mid), ...gates];
  all.forEach((g, i) => {
    gate(g, col, chance(id, 'gatek'));
    const at = lampOf(g);
    g.e.w.block(g.a - 0.22, g.a + 0.22, at.y, at.y + 0.1, at.out - 0.12, at.out + 0.12, LAMP);
    // posts that keep the lorries off its frame, yellow with a black band, where the ground there is free
    if (!g.dock) for (const s of [-1, 1]) {
      const a = g.a + s * (g.hw + 0.28), y = rise(g.e, a);
      if (a < 0.2 || a > g.e.L - 0.2 || Math.abs(y - g.y) > 0.6 || !free(g.e, a, 0.6)) continue;
      for (const q of new Set([m, solid])) g.e.w.block(a - 0.07, a + 0.07, y - 0.15, y + 0.95, 0.38, 0.52, MARK, q);
      g.e.w.block(a - 0.075, a + 0.075, y + 0.5, y + 0.68, 0.375, 0.525, DARK);
    }
    // its number, where there are several: beside it, else over it
    const text = `${i + 1}`, wide = plateWide(text, BIG) / 2, off = g.hw + 0.3 + wide, high = g.y + Math.min(2.6, g.h - 0.4);
    if (all.length < 2) return;
    const a = [g.a - off, g.a + off].find((q) => q > wide + 0.1 && q < g.e.L - wide - 0.1 && !all.some((o) => o !== g && o.e === g.e && Math.abs(o.a - q) < o.hw + wide + 0.1));
    if (a === undefined) return;
    const [x, , z] = g.e.w.at(a, 0, 0.03);   // (over a lower wall of brick)
    numberPlate(m, new LocalFrame(x, z, Math.atan2(g.e.w.n[2], g.e.w.n[0]) - Math.PI / 2, b.base), 0, high, text, BIG);
  });
  if (b.lower) lowerWalls(b, b.lower, walls, door, mid);
  if (b.area < 120 || top < 3) return;
  // a stripe under the roof's edge, in the firm's colour or a plain one
  const stripe = chance(id, 'stripe') < 0.6 && top > 4 ? firmColour(id) : null;
  if (stripe) for (const { w, L } of walls) if (L > 0.5) w.rect(-0.03, L + 0.03, top - 0.75, top - 0.2, 0.03, stripe);
  const offices = door ? officesOf(b, door, mid) : null, doors = worksDoors(b, walls, door, mid, around);
  for (const e of walls) {
    const { w, L } = e;
    if (L < 8) continue;
    /** Something of ours, or the shader's gate, stands within `r` m of `a`. */
    const met = (a: number, r: number) => gates.some((g) => g.e === e && Math.abs(g.a - a) < g.hw + r) || (e === door && Math.abs(mid - a) < 2 + r) || (e === door && offices !== null && a > offices[0] - r && a < offices[1] + r);
    for (const d of doors) if (d.e === e) { steelDoor(w, d.a, col); if (rise(e, d.a) < -0.15) up(e, d.a, 0.7); }
    // downpipes, from the edge of the roof to the ground, between the shader's windows
    const bays = Math.max(1, Math.floor(L / bayWidth(FacadeStyle.Industrial) + 0.5));
    for (let i = 3; i < bays && i < 24; i += 3) {
      const a = (L * i) / bays;
      if (!met(a, 0.3) && !doors.some((d) => d.e === e && Math.abs(d.a - a) < 0.9)) w.block(a - 0.06, a + 0.06, Math.min(0, rise(e, a)) - 0.1, top - 0.2, 0, 0.12, STEEL);
    }
  }
  // a ladder up to the roof, at an end of a wall where nothing else is
  if (b.area > 300) for (const e of walls) {
    if (e === door || e.L < 9 || top < 3.6) continue;
    const a = [0.9, e.L - 0.9].find((q) => !gates.some((g) => g.e === e && Math.abs(g.a - q) < g.hw + 0.6) && !doors.some((d) => d.e === e && Math.abs(d.a - q) < 1.1) && free(e, q, 1));
    if (a === undefined) continue;
    ladder(e.w, a, Math.min(0, rise(e, a)), top);
    break;
  }
  if (!door || !offices) return;
  const { w } = door, [a0, a1] = offices, n = Math.max(2, Math.round((a1 - a0) / 2.3)), bay = (a1 - a0) / n, two = top > 7.4, wall = chance(id, 'officew') < 0.5 ? new Color('#d8d6cf') : new Color('#8a4a3a');
  const high = Math.min(two ? 6.2 : 3.1, top - 2.05);
  if (high < 2.7) return;
  w.block(a0, a1, -0.1, high, 0, 0.05, wall);
  // the way in, of glass, in the middle of them, where one can get to it
  const at = Math.floor(n / 2), way = a0 + bay * (at + 0.5), g = rise(door, way), entry = g > -1.4 && g < 0.25 && free(door, way, 2);
  if (entry) {
    const over = Math.min(2.9, high - 0.12);
    w.block(way - 1.1, way + 1.1, -0.1, over, 0, 0.09, DARK);
    for (const [x0, x1] of [[-1.03, -0.03], [0.03, 1.03]] as const) { w.pane(way + x0, way + x1, 0.05, 2.15, 0.1, 0.35); w.pane(way + x0, way + x1, 2.22, over - 0.07, 0.1, 0.35); }
    w.block(way - 1.7, way + 1.7, over + 0.02, over + 0.2, 0, 1.6, chance(id, 'canopy') < 0.5 ? DARK : FRAME);
    if (g < -0.15) up(door, way, 1.3);
    if (over + 0.9 < (two && high > 5.8 ? 4 : top)) plate(w, id, way, 1.4, over + 0.2, 1.58);
  }
  for (const y of two && high > 5.8 ? [0.95, 4.1] : [0.95]) for (let i = 0; i < n; i++) {
    if (entry && i === at && y < 2) continue;
    const a = a0 + bay * (i + 0.5);
    w.block(a - 0.78, a + 0.78, y - 0.06, y + 1.36, 0, 0.09, FRAME);
    w.pane(a - 0.7, a - 0.03, y, y + 1.3, 0.1, chance(id, `ow${i}${y}`));
    w.pane(a + 0.03, a + 0.7, y, y + 1.3, 0.1, chance(id, `ow${i}${y}`));
  }
}

/** A steel door with its lamp. */
export function steelDoor(w: Wall, a: number, col: Color) {
  w.block(a - DOOR - 0.07, a + DOOR + 0.07, -0.1, 2.17, 0, 0.05, DARK);
  w.block(a - DOOR, a + DOOR, 0.03, 2.1, 0, 0.08, col);
  w.block(a - 0.14, a + 0.14, 2.42, 2.54, 0, 0.2, LAMP);
}

const RUBBER = new Color('#1b1c1d'), MARK = new Color('#d9b430');
/** A gate: a dock's in its rubber seal over two bumpers, one on the ground under a little roof; its leaf folds, or goes up in sections, with panes in it or none (`kind`, 0..1: a firm's are all alike). */
export function gate({ e: { w }, a, hw, y, h, dock }: Gate, col: Color, kind: number) {
  const l = hw - 0.15, top = y + h;
  w.block(a - hw, a + hw, y - 0.1, top + 0.15, 0, 0.08, DARK);
  w.rect(a - l, a + l, y, top, 0.1, col);
  const fold = !dock && kind < 0.35, panes = kind < 0.7;
  if (fold) for (let k = 1; k < 4; k++) w.rect(a - l + (l * k) / 2 - 0.02, a - l + (l * k) / 2 + 0.02, y, top, 0.11, DARK);
  else for (let k = 1; k < 5; k++) w.rect(a - l, a + l, y + (h * k) / 5 - 0.015, y + (h * k) / 5 + 0.015, 0.11, DARK);
  if (panes) for (let k = 0, n = fold ? 4 : 3, y0 = y + h * (fold ? 0.5 : 0.42), y1 = y0 + Math.min(0.55, h * 0.16); k < n; k++) { const c = a - l + (2 * l * (k + 0.5)) / n, r = fold ? l / 4 - 0.12 : l / 3 - 0.15; w.pane(c - r, c + r, y0, y1, 0.115, 0.4); }
  if (!dock) return w.block(a - hw - 0.25, a + hw + 0.25, top + 0.4, top + 0.5, 0, 1.2, STEEL);
  for (const s of [-1, 1]) {
    w.block(a + s * (l + 0.1) - 0.25, a + s * (l + 0.1) + 0.25, y, top + 0.2, 0, 0.5, RUBBER);
    w.rect(a + s * (l + 0.1) - 0.04, a + s * (l + 0.1) + 0.04, y + 0.3, top - 0.3, 0.51, MARK);
    w.block(a + s * 1.2 - 0.15, a + s * 1.2 + 0.15, y - 0.6, y - 0.12, 0, 0.3, RUBBER);
  }
  w.block(a - l + 0.15, a + l - 0.15, top - 0.35, top + 0.2, 0, 0.5, RUBBER);
  w.block(a - l + 0.15, a + l - 0.15, y - 0.12, y, 0, 0.35, STEEL);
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

/** The offices of a works along its front `door`, whose gate is at `mid`: every large one has them. Null where there are none. */
export const officesOf = (b: GenBuilding, door: WorksWall, mid: number) => (b.height > 4.75 && (b.area > 1500 || b.area > 300 && chance(b.id, 'office') < 0.65) ? officesAt(b.id, door.L, mid) : null);

/** Where along the front the offices are, off its own gate at `mid`; null where there is no room. */
function officesAt(id: string, L: number, mid: number): [number, number] | null {
  const left = mid - 2.6, right = L - mid - 2.6, first = chance(id, 'officeside') < 0.5 ? left : right, room = Math.max(first, 0) > 6 ? first : Math.max(left, right), long = Math.min(16, room - 0.6, Math.max(6, L * 0.35));
  return long < 5 ? null : room === left ? [0.4, 0.4 + long] : [L - 0.4 - long, L - 0.4];
}
