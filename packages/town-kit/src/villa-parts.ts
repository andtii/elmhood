// What a villa has on its walls besides door and windows, as its neighbourhood gives it (villa-areas.ts): a garage in a wing
// that looks the same way as the front door, and a bay window beside the door. A few boxes each, in the house's own mesh.
import { Color } from 'three';
import type { MeshBuilder } from './mesh-builder.ts';
import type { GenBuilding } from './types.ts';
import type { WallFacade } from './massing.ts';
import type { HouseLook } from './house-look.ts';
import type { HouseSite } from './house-details.ts';
import { bayWidth, isGarageWall } from './facade.ts';
import { bayAt, wallsOf } from './block-details.ts';
import type { Wall } from './hand.ts';
import { garageLeaf, leafKind } from './garage-leaf.ts';
import { chance } from './house-look.ts';

/** A garage door's width and height, and how far it reaches down past the floor (m). */
const GATE = { w: 2.5, h: 2.1, sill: 0.35 };
/** The doors there are, their widths (m): one, two side by side, or one as wide as two cars. */
export const GATES = { 1: [GATE.w], 2: [2.4, 2.4], wide: [4.8] } as const;
/** Between two doors side by side (m). */
export const PIER = 0.35;
export const across = (ws: readonly number[]) => ws.reduce((s, w) => s + w, 0) + PIER * (ws.length - 1);

/** Whether a wall's far end (a = its length) is its right one, as seen from outside. */
export function rightAtEnd(w: Wall): boolean {
  const [x0, , z0] = w.at(0, 0), [x1, , z1] = w.at(1, 0);
  // looking at the wall, against its normal, right is (nz, -nx)
  return (x1 - x0) * w.n[2] - (z1 - z0) * w.n[0] > 0;
}

/** Where in a wall a garage `wide` metres across lies at its left or right end, as seen from outside: a single door in the
 *  window bay nearest that end, a wider one close to the corner; undefined in a wall too short for it. */
function inFront(w: Wall, len: number, side: 'left' | 'right', sp: number, wide: number): number | undefined {
  if (len < Math.max(9, wide + 5)) return undefined;
  const atEnd = rightAtEnd(w) === (side === 'right');
  if (wide > GATE.w) return atEnd ? len - wide / 2 - 0.4 : wide / 2 + 0.4;
  return bayAt(len, atEnd ? len - 0.01 : 0, sp);
}

type Edge = ReturnType<typeof wallsOf>[number];
const freeAt = (site: HouseSite) => (e: Edge, a: number, out: number) => { const [x, , z] = e.w.at(a, 0, out); return !site.taken?.(x, z); };
const dropAt = (b: GenBuilding, site: HouseSite, e: Edge, a: number) => { const [x, , z] = e.w.at(a, 0, 1); return b.base - (site.groundAt?.(x, z) ?? b.base); };

/** The end of a wing that looks the way the front door's wall does and has a drive before it: where a garage, or a carport, lies. */
export function driveWing(b: GenBuilding, walls: readonly Edge[], door: Edge, site: HouseSite): Edge | undefined {
  const free = freeAt(site);
  return walls.filter((e) => e !== door && e.w.n[0] * door.w.n[0] + e.w.n[2] * door.w.n[2] > 0.9 && free(e, e.L / 2, 1) && free(e, e.L / 2, 3))
    .find((e) => isGarageWall(e.L, dropAt(b, site, e, e.L / 2)));
}

export type Garage = { wall: Edge; /** along the wall, the middle of its doors */ a: number; /** the doors' widths */ doors: readonly number[]; /** the house's floor over the drive (m) */ drop: number };

/** Where a house's garage is: in the front wall itself, at the end it was seen at, or else in a wing beside it. */
export function garageAt(m: MeshBuilder, b: GenBuilding, f: WallFacade, site: HouseSite = {}): Garage | undefined {
  if (!b.garageDoor) return undefined;
  const walls = wallsOf(m, b), door = walls.find((e) => e.i === f.doorEdge), sp = bayWidth(f.style), free = freeAt(site);
  if (!door) return undefined;
  const doorA = bayAt(door.L, door.L * (f.doorAt ?? 0.5), sp);
  // (as many as were seen, or the one there is room for)
  for (const doors of [GATES[b.garageDoors ?? 1], GATES[1]]) {
    const wide = across(doors);
    if (b.garageSide) {
      const a = inFront(door.w, door.L, b.garageSide, sp, wide);
      if (a && Math.abs(a - doorA) > wide / 2 + 0.8 && Math.abs(dropAt(b, site, door, a)) < 1.1 && free(door, a, 1) && free(door, a, 3)) return { wall: door, a, doors, drop: dropAt(b, site, door, a) };
      continue;
    }
    const wing = driveWing(b, walls, door, site);
    if (!wing || wide > GATE.w && wing.L < wide + 0.5) continue;
    const a = wide > GATE.w ? wing.L / 2 : bayAt(wing.L, wing.L / 2, sp);
    return { wall: wing, a, doors, drop: dropAt(b, site, wing, a) };
  }
  return undefined;
}

export function addVillaParts(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, look: HouseLook, f: WallFacade, site: HouseSite = {}) {
  if (!b.garageDoor && !b.bayWindow) return;
  const walls = wallsOf(m, b), door = walls.find((e) => e.i === f.doorEdge), sp = bayWidth(f.style);
  if (!door) return;
  const free = freeAt(site), doorA = bayAt(door.L, door.L * (f.doorAt ?? 0.5), sp);
  const garage = garageAt(m, b, f, site);
  if (garage) {
    const { wall: { w, L }, a, doors, drop } = garage, col = new Color(b.garageDoor), wide = across(doors);
    // the garage's floor is at its drive: where the house's lies higher, the door stands lower in the wall
    const down = Math.max(0, drop + 0.1 - GATE.sill), y = GATE.h - down;
    // the windows the facade has there go: the wall's own boards or bricks over them, as in a gable, which has none
    const from = a - wide / 2 - 0.1, to = a + wide / 2 + 0.1, bay = L / Math.max(1, Math.floor(L / sp + 0.5));
    const hidden = Array.from({ length: Math.round(L / bay) }, (_, i) => (i + 0.5) * bay).filter((c) => c + 0.95 > from && c - 0.95 < to && (garage.wall.i !== door.i || Math.abs(c - doorA) > 0.1));
    if (hidden.length) {
      const a0 = Math.max(0.15, Math.min(from, hidden[0]! - 0.95)), a1 = Math.min(L - 0.15, Math.max(to, hidden[hidden.length - 1]! + 0.95));
      w.rect(a0, a1, 0.8, GATE.h + 0.4, 0.03, look.wall, (q, v) => [q, v, -L, 0, f.style, f.levelHeight, f.wallTop, f.seed]);
    }
    let at = a - wide / 2;
    for (const wd of doors) {
      const hw = wd / 2, c = at + hw;
      w.block(c - hw - 0.1, c + hw + 0.1, -GATE.sill - down, y + 0.1, 0, 0.05, look.trim);
      garageLeaf(w, c - hw, c + hw, -GATE.sill - down, y, 0.068, col, leafKind(chance(b.id, 'leaf')), chance(b.id, 'leafs'));
      at += wd + PIER;
    }
  }
  if (b.bayWindow) {
    const at = doorA, bay = door.L / Math.max(1, Math.floor(door.L / sp + 0.5));
    const gate = garage?.wall.i === door.i ? garage!.a : -Infinity, gw = garage ? across(garage.doors) : 0;
    // the window next but one to the door, so that the porch is clear of it
    const a = [at + 2 * bay, at - 2 * bay].find((q) => q > 1.4 && q < door.L - 1.4 && Math.abs(q - gate) > gw / 2 + 1.4 && free(door, q, 1.2) && free(door, q - 1.2, 0.8) && free(door, q + 1.2, 0.8));
    if (a !== undefined) {
      const w = door.w, hw = 1.15, out = 0.55, top = Math.min(2.45, b.height - 0.35);
      for (const s of new Set([m, solid])) w.block(a - hw, a + hw, 0.45, top, 0, out, look.wall, s);
      w.block(a - hw - 0.08, a + hw + 0.08, top, top + 0.1, 0, out + 0.1, look.roof);
      w.block(a - hw - 0.02, a + hw + 0.02, 0.82, 0.9, 0, out + 0.05, look.trim);
      for (const k of [-1, 0, 1]) w.pane(a + k * 0.72 - 0.31, a + k * 0.72 + 0.31, 0.95, top - 0.15, out + 0.015, 0.3 + 0.2 * k);
    }
  }
}
